const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const { postarPainelRegistros } = require("../handlers/painelRegistros");

const SERVIDOR_CHOICES = [
  { name: "Servidor 1", value: "Servidor 1" },
  { name: "Servidor 2", value: "Servidor 2" },
  { name: "Servidor 3", value: "Servidor 3" },
  { name: "Servidor 4", value: "Servidor 4" },
  { name: "Servidor 5", value: "Servidor 5" },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("painelregistros")
    .setDescription("Publica o painel de Registro de Cadastros neste canal (atualiza automaticamente).")
    .addStringOption(o => o
      .setName("servidor")
      .setDescription("Filtrar o painel por servidor")
      .addChoices(...SERVIDOR_CHOICES)),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "⚠️ Você precisa de Gerenciar Servidor para usar este comando.",
        flags: MessageFlags.Ephemeral,
      });
    }
    const servidor = interaction.options.getString("servidor") || null;
    await postarPainelRegistros(interaction.channel, { servidor });
    await interaction.reply({
      content: `✅ Painel de Registro de Cadastros publicado${servidor ? ` — filtrado por **${servidor}**` : ""}.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
