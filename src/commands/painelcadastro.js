const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const { construirPainelPublico } = require("../components/painelPublico");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("painelcadastro")
    .setDescription("Envia o painel público de cadastro de Mappers."),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "⚠️ Você precisa da permissão de Gerenciar Servidor para usar este comando.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const painel = construirPainelPublico();
    await interaction.channel.send(painel);
    await interaction.reply({ content: "✅ Painel enviado com sucesso.", flags: MessageFlags.Ephemeral });
  },
};
