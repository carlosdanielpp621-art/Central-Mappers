const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require("discord.js");
const { listarMapeamentosPorCasa, listarMapeamentosPorNick, listarMapeamentosPorServidor } = require("../database/db");

const COR = 0x1E90FF;

const SERVIDOR_CHOICES = [
  { name: "Servidor 1", value: "Servidor 1" },
  { name: "Servidor 2", value: "Servidor 2" },
  { name: "Servidor 3", value: "Servidor 3" },
  { name: "Servidor 4", value: "Servidor 4" },
  { name: "Servidor 5", value: "Servidor 5" },
];

function embedsDoMapeamento(m) {
  const imagens = Array.isArray(m.imagens_urls) && m.imagens_urls.length
    ? m.imagens_urls
    : (m.primeira_imagem_url ? [m.primeira_imagem_url] : []);

  // Separa imagens de vídeos (heurística por extensão)
  const isVideo = (u) => /\.(mp4|mov|webm|mkv|m4v)(\?|$)/i.test(u);
  const somenteImagens = imagens.filter(u => !isVideo(u));
  const videos = imagens.filter(isVideo);

  const AGRUPADOR = `https://horizonte.rp/map/${m.id}`;
  const principal = new EmbedBuilder()
    .setColor(COR)
    .setURL(AGRUPADOR)
    .setTitle("🏠 Informações do Mapeamento")
    .addFields(
      { name: "🎮 Servidor", value: m.servidor || "-", inline: false },
      { name: "Responsável da casa", value: m.responsavel_casa || "-", inline: false },
      { name: "Id da casa", value: m.casa_id || "-", inline: false },
      { name: "Qual alteração foi feita", value: m.alteracao || "-", inline: false },
      { name: "Data e horário", value: m.data_horario || (m.created_at ? new Date(m.created_at).toLocaleString("pt-BR") : "-"), inline: false },
      { name: "Mapper responsável", value: `${m.nick || "-"} • <@${m.discord_id}>`, inline: false },
    )
    .setFooter({ text: `Horizonte Roleplay • Central Mappers • ${m.created_at ? new Date(m.created_at).toLocaleDateString("pt-BR") : ""}` });

  if (somenteImagens[0]) principal.setImage(somenteImagens[0]);
  const embeds = [principal];
  // Discord agrupa múltiplos embeds com a MESMA URL em uma galeria — até 6 imagens
  for (let i = 1; i < Math.min(somenteImagens.length, 6); i++) {
    embeds.push(new EmbedBuilder().setURL(AGRUPADOR).setImage(somenteImagens[i]));
  }
  return { embeds, videos };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("mapeamento")
    .setDescription("Consulta mapeamentos registrados na Central Mappers.")
    .addStringOption(o => o.setName("id").setDescription("ID da casa"))
    .addStringOption(o => o.setName("nick").setDescription("Nick do jogador (Mapper)"))
    .addStringOption(o => o
      .setName("servidor")
      .setDescription("Servidor")
      .addChoices(...SERVIDOR_CHOICES)),

  async execute(interaction) {
    const idCasa   = interaction.options.getString("id");
    const nick     = interaction.options.getString("nick");
    const servidor = interaction.options.getString("servidor");

    if (!idCasa && !nick && !servidor) {
      return interaction.reply({
        content: "⚠️ Informe pelo menos uma opção: **id** (da casa), **nick** (do jogador) ou **servidor**.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    let registros = [];
    try {
      if (idCasa && nick) {
        const [a, b] = await Promise.all([
          listarMapeamentosPorCasa(idCasa, servidor),
          listarMapeamentosPorNick(nick, servidor),
        ]);
        const setIds = new Set(a.map(x => x.id));
        registros = [...a, ...b.filter(x => !setIds.has(x.id))];
      } else if (idCasa) {
        registros = await listarMapeamentosPorCasa(idCasa, servidor);
      } else if (nick) {
        registros = await listarMapeamentosPorNick(nick, servidor);
      } else {
        registros = await listarMapeamentosPorServidor(servidor);
      }
    } catch (err) {
      return interaction.editReply({ content: `❌ Erro ao consultar: \`${err.message}\`` });
    }

    if (!registros.length) {
      return interaction.editReply({ content: "📭 Nenhum mapeamento encontrado com esses parâmetros." });
    }

    const paraEnviar = registros.slice(0, 5);
    const cabecalho = `📚 **${registros.length}** mapeamento(s) encontrado(s)${servidor ? ` em **${servidor}**` : ""}${registros.length > paraEnviar.length ? ` — mostrando os ${paraEnviar.length} mais recentes.` : "."}`;

    const primeiro = embedsDoMapeamento(paraEnviar[0]);
    await interaction.editReply({ content: cabecalho, embeds: primeiro.embeds });
    if (primeiro.videos.length) {
      await interaction.followUp({ content: `🎥 Vídeos:\n${primeiro.videos.join("\n")}`, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    for (let i = 1; i < paraEnviar.length; i++) {
      const r = embedsDoMapeamento(paraEnviar[i]);
      await interaction.followUp({ embeds: r.embeds, flags: MessageFlags.Ephemeral }).catch(() => {});
      if (r.videos.length) {
        await interaction.followUp({ content: `🎥 Vídeos:\n${r.videos.join("\n")}`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
