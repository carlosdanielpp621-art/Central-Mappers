const {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder,
  ChannelType,
} = require("discord.js");

/**
 * /mshz — Comunicação PRO (Horizonte).
 * Fluxo:
 *   1) /mshz canal:<canal> [imagens 1-10] [arquivos 1-10]
 *   2) Abre MODAL apenas com DESCRIÇÃO em 2 partes (até 8000 caracteres)
 *   3) Publica painel embed SEM TÍTULO e SEM IMAGEM DO BOT/THUMBNAIL.
 *      Os ARQUIVOS são enviados em uma mensagem SEPARADA, DEPOIS do painel.
 *   4) NÃO possui mais botão "Confirmar leitura".
 */

const NOME_IMG = i => `imagem${i}`;
const NOME_ARQ = i => `arquivo${i}`;

const pendentes = new Map();
function limparAntigos() {
  const agora = Date.now();
  for (const [k, v] of pendentes.entries()) {
    if (agora - v.ts > 10 * 60_000) pendentes.delete(k);
  }
}

function construirDados() {
  const b = new SlashCommandBuilder()
    .setName("mshz")
    .setDescription("Comunicação PRO: descrição longa, até 10 imagens e 10 arquivos.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addChannelOption(o => o
      .setName("canal")
      .setDescription("Canal onde a comunicação será publicada")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(true))
    .addStringOption(o => o.setName("cor").setDescription("Cor HEX do embed (ex: #1E90FF)").setMaxLength(9))
    .addStringOption(o => o.setName("rodape").setDescription("Texto do rodapé (opcional)").setMaxLength(200));
  for (let i = 1; i <= 10; i++) b.addAttachmentOption(o => o.setName(NOME_IMG(i)).setDescription(`Imagem ${i} (opcional)`));
  for (let i = 1; i <= 10; i++) b.addAttachmentOption(o => o.setName(NOME_ARQ(i)).setDescription(`Arquivo ${i} (opcional)`));
  return b;
}

function parseCor(str) {
  if (!str) return 0x1E90FF;
  const n = parseInt(String(str).replace("#", "").trim(), 16);
  return Number.isFinite(n) ? n : 0x1E90FF;
}

function juntarDescricao(p1, p2) {
  const a = (p1 || "").trim();
  const b = (p2 || "").trim();
  if (a && b) return `${a}\n\n${b}`;
  return a || b;
}

module.exports = {
  data: construirDados(),
  pendentes,

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: "❌ Sem permissão.", flags: MessageFlags.Ephemeral });
    }
    limparAntigos();

    const canal  = interaction.options.getChannel("canal", true);
    const cor    = parseCor(interaction.options.getString("cor"));
    const rodape = (interaction.options.getString("rodape") || "Horizonte Roleplay • Central Mappers").trim();

    const imagens = [];
    const arquivos = [];
    for (let i = 1; i <= 10; i++) {
      const img = interaction.options.getAttachment(NOME_IMG(i));
      if (img) imagens.push({ url: img.url, name: img.name });
      const arq = interaction.options.getAttachment(NOME_ARQ(i));
      if (arq) arquivos.push({ url: arq.url, name: arq.name });
    }

    pendentes.set(interaction.id, {
      ts: Date.now(),
      canalId: canal.id,
      cor,
      rodape,
      imagens,
      arquivos,
      autorId: interaction.user.id,
    });

    const modal = new ModalBuilder()
      .setCustomId(`mshz:modal:${interaction.id}`)
      .setTitle("📣 Comunicação PRO — Horizonte");

    const titulo = new TextInputBuilder()
      .setCustomId("titulo")
      .setLabel("Título (opcional)")
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(4000)
      .setRequired(false)
      .setPlaceholder("Título da comunicação (opcional, até 4000 caracteres).");

    const desc1 = new TextInputBuilder()
      .setCustomId("descricao")
      .setLabel("Descrição (parte 1)")
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(4000)
      .setRequired(false)
      .setPlaceholder("Mensagem principal (até 4000 caracteres).");

    const desc2 = new TextInputBuilder()
      .setCustomId("descricao2")
      .setLabel("Descrição (parte 2 — opcional)")
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(2000)
      .setRequired(false)
      .setPlaceholder("Continuação (opcional, até +2000 caracteres — total 6000).");

    modal.addComponents(
      new ActionRowBuilder().addComponents(titulo),
      new ActionRowBuilder().addComponents(desc1),
      new ActionRowBuilder().addComponents(desc2),
    );

    await interaction.showModal(modal);
  },

  async submitModal(interaction) {
    const chave = interaction.customId.split(":").slice(2).join(":");
    const ctx = pendentes.get(chave);
    if (!ctx) {
      return interaction.reply({ content: "⌛ Sessão expirada. Rode `/mshz` novamente.", flags: MessageFlags.Ephemeral });
    }
    pendentes.delete(chave);

    const titulo = (interaction.fields.getTextInputValue("titulo") || "").trim();
    const p1 = (interaction.fields.getTextInputValue("descricao") || "").trim();
    let p2 = "";
    try { p2 = (interaction.fields.getTextInputValue("descricao2") || "").trim(); } catch {}
    const descricao = juntarDescricao(p1, p2);

    // Regra: pelo menos 2 dos 3 conteúdos (descrição, imagem, arquivo)
    const temDesc = !!descricao;
    const temImg  = ctx.imagens.length > 0;
    const temArq  = ctx.arquivos.length > 0;
    const contagem = [temDesc, temImg, temArq].filter(Boolean).length;
    if (contagem < 2) {
      return interaction.reply({
        content: "⚠️ Envie **pelo menos 2** entre: **descrição**, **imagem** ou **arquivo**.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const { EmbedBuilder, AttachmentBuilder } = require("discord.js");

    const canal = await interaction.guild.channels.fetch(ctx.canalId).catch(() => null);
    if (!canal) return interaction.editReply("❌ Canal de destino não encontrado.");

    // Título 4000 chars não cabe em setTitle (limite 256 do Discord). Vai como negrito
    // no início da descrição, no mesmo embed principal.
    const conteudo = titulo
      ? (descricao ? `**${titulo}**\n\n${descricao}` : `**${titulo}**`)
      : descricao;

    // Quebra o conteúdo em múltiplas embeds se ultrapassar 4000 chars
    const LIM = 4000;
    const partesDesc = [];
    let restante = conteudo;
    while (restante && restante.length > LIM) {
      let corte = restante.lastIndexOf("\n", LIM);
      if (corte < LIM * 0.5) corte = LIM;
      partesDesc.push(restante.slice(0, corte));
      restante = restante.slice(corte).trimStart();
    }
    if (restante) partesDesc.push(restante);
    if (!partesDesc.length) partesDesc.push("");

    // Embed principal SEM TÍTULO e SEM THUMBNAIL/imagem do bot
    const principal = new EmbedBuilder()
      .setColor(ctx.cor)
      .setFooter({ text: ctx.rodape })
      .setTimestamp(new Date());
    if (partesDesc[0]) principal.setDescription(partesDesc[0]);

    const embeds = [principal];
    // Continuações da descrição
    for (let i = 1; i < partesDesc.length; i++) {
      embeds.push(new EmbedBuilder().setColor(ctx.cor).setDescription(partesDesc[i]));
    }
    // Galeria de imagens no MESMO painel
    if (ctx.imagens[0]) principal.setImage(ctx.imagens[0].url);
    if (ctx.imagens.length > 1) {
      const AGRUPADOR = `https://horizonte.rp/mshz/${interaction.id}`;
      principal.setURL(AGRUPADOR);
      for (let i = 1; i < ctx.imagens.length; i++) {
        embeds.push(new EmbedBuilder().setURL(AGRUPADOR).setImage(ctx.imagens[i].url));
      }
    }

    try {
      // 1) publica o PAINEL primeiro (sem arquivos, sem botões)
      for (let i = 0; i < embeds.length; i += 10) {
        await canal.send({ embeds: embeds.slice(i, i + 10) });
      }
      // 2) DEPOIS envia os arquivos em uma mensagem separada
      if (ctx.arquivos.length) {
        const files = ctx.arquivos.map(a => new AttachmentBuilder(a.url, { name: a.name || undefined }));
        // Discord permite até 10 anexos por mensagem
        for (let i = 0; i < files.length; i += 10) {
          await canal.send({ files: files.slice(i, i + 10) });
        }
      }
    } catch (err) {
      console.error("[BOT HZ] Erro publicando /mshz:", err);
      return interaction.editReply(`❌ Erro ao publicar: \`${err.message}\``);
    }

    return interaction.editReply({
      content: `✅ Publicado em <#${canal.id}> — **${ctx.imagens.length}** imagem(ns) e **${ctx.arquivos.length}** arquivo(s).`,
    });
  },
};
