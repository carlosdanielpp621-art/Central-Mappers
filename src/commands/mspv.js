const {
  SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, PermissionFlagsBits, MessageFlags,
} = require("discord.js");

/**
 * /mspv — envia uma mensagem diretamente no PV (DM) do usuário.
 * Abre um modal com Descrição (até 4000 caracteres) e o ID do usuário.
 */
module.exports = {
  data: new SlashCommandBuilder()
    .setName("mspv")
    .setDescription("Envia uma mensagem diretamente no PV do usuário."),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: "❌ Sem permissão.", flags: MessageFlags.Ephemeral });
    }

    const modal = new ModalBuilder().setCustomId("mspv:modal").setTitle("📨 Mensagem no PV");

    const descricao = new TextInputBuilder()
      .setCustomId("descricao")
      .setLabel("Descrição da mensagem")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(4000)
      .setPlaceholder("Escreva a mensagem que será enviada no PV (até 4000 caracteres).");

    const userId = new TextInputBuilder()
      .setCustomId("user_id")
      .setLabel("ID do usuário (destinatário)")
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(32)
      .setPlaceholder("Cole aqui o ID do Discord do usuário.");

    modal.addComponents(
      new ActionRowBuilder().addComponents(descricao),
      new ActionRowBuilder().addComponents(userId),
    );

    await interaction.showModal(modal);
  },
};
