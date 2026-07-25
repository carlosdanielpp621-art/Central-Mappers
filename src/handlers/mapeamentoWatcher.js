const { Events, EmbedBuilder } = require("discord.js");
const { CANAL_MAPEAMENTOS } = require("../config/mapeamento");
const { buscarPorCanal, registrarMapeamento } = require("../database/db");

/**
 * Extrai os 4 campos do formulário — tolera texto extra antes/depois.
 */
function parseFormulario(content) {
  if (!content) return null;
  const c = String(content);
  const LABELS = [
    "Responsável da casa",
    "ID da casa|Id da casa",
    "Qual alteração foi feita",
    "Data e horário|Data e horario",
  ];

  const pick = (labelRe) => {
    const re = new RegExp(
      "(?:" + labelRe + ")\\s*:\\s*([\\s\\S]*?)(?=\\n\\s*(?:" +
        LABELS.join("|") + "|Envie os prints|Print do|Imagens)\\b|$)",
      "i"
    );
    const m = c.match(re);
    return m ? m[1].trim() : "";
  };

  return {
    responsavel: pick("Responsável da casa|Responsavel da casa"),
    idCasa: pick("ID da casa|Id da casa"),
    alteracao: pick("Qual alteração foi feita|Qual alteracao foi feita"),
    dataHora: pick("Data e horário|Data e horario"),
  };
}

const IMG_EXT_RE = /\.(png|jpe?g|gif|webp)(\?|$)/i;
const VIDEO_EXT_RE = /\.(mp4|mov|webm|mkv|m4v)(\?|$)/i;

function classificarAnexos(attachments) {
  const imagens = [];
  const videos = [];
  for (const a of attachments) {
    const nome = a.name || a.url || "";
    const ct = a.contentType || "";
    if (ct.startsWith("image/") || IMG_EXT_RE.test(nome)) imagens.push(a);
    else if (ct.startsWith("video/") || VIDEO_EXT_RE.test(nome)) videos.push(a);
  }
  return { imagens, videos };
}

const INSTRUCAO_CORRETA_TXT =
  "📝 **Formato correto do formulário:**\n" +
  "```\n" +
  "🏠 Informações do Mapeamento\n\n" +
  "Responsável da casa: (nome do responsável)\n" +
  "ID da casa: (id numérico)\n" +
  "Qual alteração foi feita: (o que você mapeou)\n" +
  "Data e horário: (dd/mm hh:mm)\n" +
  "```\n" +
  "📎 Anexe **4 imagens** obrigatórias:\n" +
  "• Print do **Mapeamento**\n" +
  "• Print do **Painel da família**\n" +
  "• Print do **Infocasa**\n" +
  "• Print do **Ticket**\n\n" +
  "ℹ️ Você pode substituir **até 2** imagens por vídeos de no mínimo 1 minuto. Imagens cortadas são aceitas desde que os 4 prints estejam presentes.";

/**
 * Notifica o usuário PRIVADAMENTE (DM) com o erro exato + instrução de correção,
 * marca ❌ na mensagem original e apaga a mensagem + anexos.
 */
async function rejeitar(message, tituloErro) {
  try { await message.react("❌").catch(() => {}); } catch {}

  // DM ao usuário
  try {
    const dm = await message.author.createDM();
    const emb = new EmbedBuilder()
      .setColor(0xE74C3C)
      .setTitle("❌ Formulário de Mapeamento rejeitado")
      .setDescription(
        `Olá <@${message.author.id}>, o formulário que você enviou no seu cartão **não foi aceito**.\n\n` +
        `**Motivo:** ${tituloErro}\n\n` +
        `Por favor, envie novamente o formulário completo no seu cartão seguindo o formato abaixo.\n\n` +
        INSTRUCAO_CORRETA_TXT,
      )
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" });
    await dm.send({ embeds: [emb] });
  } catch { /* DM fechada */ }

  // Aviso ephemeral rápido no canal (auto-apaga em 8s) — só para sinalizar
  try {
    const aviso = await message.channel.send({
      content: `<@${message.author.id}> ❌ formulário rejeitado — verifique sua DM com a instrução de correção.`,
      allowedMentions: { users: [message.author.id] },
    });
    setTimeout(() => aviso.delete().catch(() => {}), 8_000);
  } catch {}

  // Remove mensagem original + anexos (Discord apaga anexos junto com a mensagem)
  setTimeout(() => message.delete().catch(() => {}), 1500);
}

module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    try {
      if (!message.guild || message.author.bot) return;

      const cadastro = await buscarPorCanal(message.channel.id).catch(() => null);
      if (!cadastro) return;

      // O bot MONITORA o canal do cartão: só o dono do cartão pode postar.
      // Qualquer outro usuário tem sua mensagem apagada silenciosamente.
      if (cadastro.discordId !== message.author.id) {
        await message.delete().catch(() => {});
        return;
      }

      const parece =
        /Informações do Mapeamento/i.test(message.content || "") ||
        /Responsável da casa/i.test(message.content || "") ||
        /ID da casa|Id da casa/i.test(message.content || "");
      if (!parece) return; // usuário falando algo aleatório — ignora (não apaga)

      const dados = parseFormulario(message.content) || {};
      const anexos = [...message.attachments.values()];
      const { imagens, videos } = classificarAnexos(anexos);

      const faltando = [];
      if (!dados.responsavel) faltando.push("Responsável da casa");
      if (!dados.idCasa)      faltando.push("ID da casa");
      if (!dados.alteracao)   faltando.push("Qual alteração foi feita");
      if (!dados.dataHora)    faltando.push("Data e horário");
      if (faltando.length) return rejeitar(message, `faltou preencher: **${faltando.join(", ")}**.`);

      const totalMidias = imagens.length + videos.length;
      if (videos.length > 2) return rejeitar(message, `você enviou **${videos.length} vídeos** — o máximo permitido é 2.`);
      if (totalMidias < 4)  return rejeitar(message, `você enviou apenas **${totalMidias}** mídias — são necessárias **4 imagens** (ou até 2 vídeos no lugar).`);
      if (totalMidias > 6)  return rejeitar(message, `você enviou **${totalMidias}** mídias — o máximo é 6.`);

      for (const v of videos) {
        const dur = v.duration || v.duration_secs || null;
        if (dur != null && Number(dur) < 60) {
          return rejeitar(message, `o vídeo **${v.name || "anexo"}** tem menos de 1 minuto (mínimo exigido).`);
        }
      }

      const midiasFinais = [...imagens, ...videos].slice(0, 6);
      const imagensUrls = midiasFinais.map(a => a.url);
      const primeiraImagem = imagens[0]?.url || imagensUrls[0];

      await registrarMapeamento({
        cadastroId: cadastro.id,
        cadastroCodigo: cadastro.codigo,
        discordId: cadastro.discordId,
        discordTag: cadastro.discordTag,
        servidor: cadastro.servidor,
        nick: cadastro.nick,
        rg: cadastro.rg,
        casaId: dados.idCasa,
        responsavelCasa: dados.responsavel,
        alteracao: dados.alteracao,
        dataHorario: dados.dataHora,
        mapperResponsavel: cadastro.nick,
        primeiraImagemUrl: primeiraImagem,
        imagensUrls,
        mensagemId: message.id,
        canalId: message.channel.id,
      }).catch(err => console.error("[BOT HZ] Erro salvando mapeamento:", err));

      const canalDestino = await message.guild.channels.fetch(CANAL_MAPEAMENTOS).catch(() => null);
      if (!canalDestino) {
        console.warn("[BOT HZ] CANAL_MAPEAMENTOS não encontrado:", CANAL_MAPEAMENTOS);
        await message.react("✅").catch(() => {});
        return;
      }

      const embed = new EmbedBuilder()
        .setColor(0x1E90FF)
        .setTitle("🏠 Informações do Mapeamento")
        .addFields(
          { name: "🎮 Servidor",         value: cadastro.servidor || "-",                       inline: false },
          { name: "Responsável da casa", value: dados.responsavel || "-",                       inline: false },
          { name: "ID da casa",          value: dados.idCasa || "-",                            inline: false },
          { name: "Mapper responsável",  value: `${cadastro.nick} • <@${cadastro.discordId}>`,  inline: false },
        )
        .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
        .setTimestamp(new Date());
      if (primeiraImagem) embed.setImage(primeiraImagem);

      await canalDestino.send({ embeds: [embed] });

      if (videos.length) {
        await canalDestino.send({
          content: `🎥 Vídeos do mapeamento:\n${videos.map(v => v.url).join("\n")}`,
        }).catch(() => {});
      }

      await message.react("✅").catch(() => {});
    } catch (err) {
      console.error("[BOT HZ] mapeamentoWatcher error:", err);
    }
  },
};
