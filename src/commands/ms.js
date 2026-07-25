const { SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");

/**
 * /ms — Comunicação geral.
 * • Sem título e sem imagem no painel final.
 * • Suporta descrições muito longas (2 campos de 4000 = até 8000 caracteres).
 */
module.exports = {
  data: new SlashCommandBuilder()
    .setName("ms")
    .setDescription("Envia uma comunicação geral para um canal do servidor."),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: "❌ Sem permissão.", flags: MessageFlags.Ephemeral });
    }
    const modal = new ModalBuilder().setCustomId("ms:modal").setTitle("📣 Comunicar");

    const titulo = new TextInputBuilder()
      .setCustomId("titulo")
      .setLabel("Título (opcional)")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(false)
      .setMaxLength(4000)
      .setPlaceholder("Título da comunicação (opcional, até 4000 caracteres).");

    const desc1 = new TextInputBuilder()
      .setCustomId("descricao")
      .setLabel("Descrição (parte 1)")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(4000)
      .setPlaceholder("Escreva aqui a mensagem (até 4000 caracteres).");

    const desc2 = new TextInputBuilder()
      .setCustomId("descricao2")
      .setLabel("Descrição (parte 2 — opcional)")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(false)
      .setMaxLength(2000)
      .setPlaceholder("Continuação (opcional, até +2000 caracteres — total 6000).");

    modal.addComponents(
      new ActionRowBuilder().addComponents(titulo),
      new ActionRowBuilder().addComponents(desc1),
      new ActionRowBuilder().addComponents(desc2),
    );
    await interaction.showModal(modal);
  },
};

