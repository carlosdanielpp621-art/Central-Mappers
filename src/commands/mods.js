/**
 * /mods — publica um anexo em um dos canais específicos por servidor,
 * junto a uma descrição fornecida via modal.
 *
 * Uso: /mods servidor:<Servidor 1|Servidor 4> arquivo:<anexo>
 */
const {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder,
  EmbedBuilder, AttachmentBuilder,
} = require("discord.js");
const CANAIS = require("../config/canais");

const pendentes = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of pendentes) if (now - v.ts > 10 * 60_000) pendentes.delete(k);
}, 60_000).unref?.();

const CANAL_POR_SERVIDOR = {
  "Servidor 1": CANAIS.MODS_SERVIDOR_1,
  "Servidor 4": CANAIS.MODS_SERVIDOR_4,
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName("mods")
    .setDescription("Publica um mod (arquivo) no canal específico do servidor.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o
      .setName("servidor")
      .setDescription("Servidor de destino")
      .setRequired(true)
      .addChoices(
        { name: "Servidor 1", value: "Servidor 1" },
        { name: "Servidor 4", value: "Servidor 4" },
      ))
    .addAttachmentOption(o => o
      .setName("arquivo")
      .setDescription("Arquivo do mod")
      .setRequired(true)),

  async execute(interaction) {
    const servidor = interaction.options.getString("servidor", true);
    const arquivo  = interaction.options.getAttachment("arquivo", true);

    const canalId = CANAL_POR_SERVIDOR[servidor];
    if (!canalId) {
      return interaction.reply({ content: "❌ Servidor inválido.", flags: MessageFlags.Ephemeral });
    }

    pendentes.set(interaction.id, {
      ts: Date.now(),
      servidor, canalId,
      arquivo: { url: arquivo.url, name: arquivo.name },
      autorId: interaction.user.id,
    });

    const modal = new ModalBuilder()
      .setCustomId(`mods:modal:${interaction.id}`)
      .setTitle(`📦 Mod • ${servidor}`.slice(0, 45));

    const desc = new TextInputBuilder()
      .setCustomId("descricao")
      .setLabel("Descrição do mod")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true).setMaxLength(1000);
    modal.addComponents(new ActionRowBuilder().addComponents(desc));

    await interaction.showModal(modal);
  },

  async submitModal(interaction) {
    const chave = interaction.customId.split(":").slice(2).join(":");
    const ctx = pendentes.get(chave);
    if (!ctx) {
      return interaction.reply({ content: "⌛ Sessão expirada. Rode `/mods` novamente.", flags: MessageFlags.Ephemeral });
    }
    pendentes.delete(chave);

    const descricao = interaction.fields.getTextInputValue("descricao").trim();
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const canal = await interaction.client.channels.fetch(ctx.canalId).catch(() => null);
    if (!canal?.isTextBased?.()) {
      return interaction.editReply("❌ Canal de destino não encontrado.");
    }

    const embed = new EmbedBuilder()
      .setColor(0x8E44AD)
      .setTitle(`📦 Novo Mod • ${ctx.servidor}`)
      .setDescription(descricao)
      .addFields(
        { name: "📎 Arquivo", value: ctx.arquivo.name, inline: false },
        { name: "🛡️ Enviado por", value: `<@${interaction.user.id}>`, inline: true },
      )
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
      .setTimestamp(new Date());

    try {
      const attachment = new AttachmentBuilder(ctx.arquivo.url, { name: ctx.arquivo.name });
      await canal.send({ embeds: [embed], files: [attachment] });
    } catch (err) {
      console.error("[BOT HZ] /mods envio falhou:", err);
      return interaction.editReply(`❌ Falha ao enviar: \`${err.message}\``);
    }

    return interaction.editReply(`✅ Mod publicado em <#${ctx.canalId}>.`);
  },
};
