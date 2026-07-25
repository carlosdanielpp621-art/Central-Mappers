const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const resetHandler = require("../handlers/reset");

/**
 * /reset opcao:<1|2|3|4> senha:<criarp55>
 *  1 — apaga todos os cadastros
 *  2 — apaga todos os mapeamentos (registros/imagens)
 *  3 — apaga todas as mensagens enviadas pelo bot no PV dos usuários
 *  4 — apaga todas as mensagens enviadas pelo bot em canais do servidor
 */
module.exports = {
  data: new SlashCommandBuilder()
    .setName("reset")
    .setDescription("Reset administrativo (requer senha).")
    .addIntegerOption(o => o
      .setName("opcao")
      .setDescription("O que resetar")
      .setRequired(true)
      .addChoices(
        { name: "1 — Apagar todos os cadastros", value: 1 },
        { name: "2 — Apagar todos os mapeamentos", value: 2 },
        { name: "3 — Apagar mensagens do bot no PV dos usuários", value: 3 },
        { name: "4 — Apagar mensagens enviadas pelo bot em canais", value: 4 },
      ))
    .addStringOption(o => o
      .setName("senha")
      .setDescription("Senha de confirmação")
      .setRequired(true)),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ content: "❌ Apenas administradores.", flags: MessageFlags.Ephemeral });
    }

    const opcao = interaction.options.getInteger("opcao", true);
    const senha = interaction.options.getString("senha", true);

    if (senha !== "criarp55") {
      return interaction.reply({
        content: "❌ Senha incorreta. Comando não executado.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const resultado = await resetHandler.executar(interaction, opcao);
      await interaction.editReply(resultado);
    } catch (err) {
      console.error("[BOT HZ] /reset erro:", err);
      await interaction.editReply(`❌ Erro no reset: \`${err.message}\``);
    }
  },
};
