const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("painel")
    .setDescription("Envia o painel administrativo público (Mappers)."),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({ content: "❌ Apenas administradores podem enviar este painel.", flags: MessageFlags.Ephemeral });
    }

    const embed = new EmbedBuilder()
      .setColor(0x26A69A)
      .setTitle("🛠️ Painel Administrativo — Mappers")
      .setDescription("Selecione a ação desejada:")
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("painel:acao:inclusao").setLabel("Inclusão").setStyle(ButtonStyle.Success).setEmoji("➕"),
      new ButtonBuilder().setCustomId("painel:acao:remocao").setLabel("Remoção").setStyle(ButtonStyle.Danger).setEmoji("➖"),
      new ButtonBuilder().setCustomId("painel:acao:promocao").setLabel("Promoção").setStyle(ButtonStyle.Primary).setEmoji("⬆️"),
      new ButtonBuilder().setCustomId("painel:acao:rebaixamento").setLabel("Rebaixamento").setStyle(ButtonStyle.Secondary).setEmoji("⬇️"),
      new ButtonBuilder().setCustomId("painel:acao:blacklist").setLabel("Blacklist").setStyle(ButtonStyle.Danger).setEmoji("⛔"),
    );

    // Painel público: enviado no canal para todos verem/usarem.
    await interaction.channel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: "✅ Painel enviado com sucesso.", flags: MessageFlags.Ephemeral });
  },
};
