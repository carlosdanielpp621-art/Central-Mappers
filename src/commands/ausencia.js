const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, PermissionFlagsBits, MessageFlags,
} = require("discord.js");

const COR_AZUL = 0x1E90FF;

function construirPainelAusencia() {
  const embed = new EmbedBuilder()
    .setColor(COR_AZUL)
    .setTitle("🗓️ Solicitar Ausência")
    .setDescription(
      "📌 **Seja bem-vindo(a)!**\n\n" +
      "Este formulário é destinado exclusivamente para a solicitação de ausência da Equipe Mapper. " +
      "A ausência deve ser utilizada apenas quando você realmente não puder realizar suas atividades de mapeamento.\n\n" +
      "⚠️ Solicite ausência somente em situações justificáveis, como:\n" +
      "- 🤒 Problemas de saúde ou doença;\n" +
      "- 🚑 Acidentes;\n" +
      "- 👨‍👩‍👧 Compromissos pessoais de extrema importância;\n" +
      "- 🕊️ Luto;\n" +
      "- 🌐 Falta de internet;\n" +
      "- 💻 Problemas no computador ou equipamentos que impeçam o trabalho.\n\n" +
      "✅ Preencha todas as informações corretamente e informe o motivo de forma clara. " +
      "Sua solicitação será analisada pela equipe responsável.\n\n" +
      "❗ O uso indevido do sistema de ausência poderá resultar na recusa da solicitação e em medidas " +
      "administrativas, conforme as normas da Equipe Mapper."
    )
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ausencia:solicitar")
      .setLabel("Solicitar Ausência")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("🗓️"),
  );

  return { embeds: [embed], components: [row] };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ausencia")
    .setDescription("Envia o painel público de solicitação de ausência."),

  construirPainelAusencia,

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "⚠️ Você precisa da permissão de Gerenciar Servidor para enviar este painel.",
        flags: MessageFlags.Ephemeral,
      });
    }
    await interaction.channel.send(construirPainelAusencia());
    await interaction.reply({ content: "✅ Painel de ausência enviado com sucesso.", flags: MessageFlags.Ephemeral });
  },
};
