const {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
} = require("discord.js");

/**
 * /limparcanal — Apaga mensagens do canal atual (bot, webhook e usuário).
 * Discord só permite bulk delete para mensagens com menos de 14 dias.
 * Para mensagens mais antigas, apagamos uma a uma (mais lento).
 */
module.exports = {
  data: new SlashCommandBuilder()
    .setName("limparcanal")
    .setDescription("Apaga TODAS as mensagens do canal (bot, webhook e usuário).")
    .addIntegerOption(o => o
      .setName("quantidade")
      .setDescription("Quantidade máxima de mensagens a apagar (padrão: tudo, até 1000)")
      .setMinValue(1)
      .setMaxValue(1000)
      .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: "❌ Você não tem permissão para gerenciar mensagens.", flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const alvo = interaction.options.getInteger("quantidade") ?? 1000;
    const canal = interaction.channel;
    if (!canal || typeof canal.bulkDelete !== "function") {
      return interaction.editReply({ content: "❌ Este canal não suporta limpeza automática." });
    }

    let apagadas = 0;
    let restante = alvo;
    const catorzeDias = 14 * 24 * 60 * 60 * 1000;

    try {
      while (restante > 0) {
        const lote = Math.min(100, restante);
        const msgs = await canal.messages.fetch({ limit: lote });
        if (msgs.size === 0) break;

        const agora = Date.now();
        const recentes = msgs.filter(m => (agora - m.createdTimestamp) < catorzeDias);
        const antigas  = msgs.filter(m => (agora - m.createdTimestamp) >= catorzeDias);

        if (recentes.size > 0) {
          const removidas = await canal.bulkDelete(recentes, true).catch(() => null);
          apagadas += removidas ? removidas.size : 0;
        }
        for (const [, m] of antigas) {
          await m.delete().catch(() => {});
          apagadas += 1;
        }

        restante -= msgs.size;
        if (msgs.size < lote) break;
      }
    } catch (err) {
      console.error("[BOT HZ] Erro em /limparcanal:", err);
      return interaction.editReply({ content: `⚠️ Limpeza parcial: **${apagadas}** mensagens apagadas. Erro: \`${err.message}\`` });
    }

    return interaction.editReply({ content: `🧹 Canal limpo: **${apagadas}** mensagens apagadas.` });
  },
};
