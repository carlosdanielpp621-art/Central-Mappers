const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require("discord.js");
const { estatisticasMapeamentos, rankingMapeamentos } = require("../database/db");

const SERVIDOR_CHOICES = [
  { name: "Servidor 1", value: "Servidor 1" },
  { name: "Servidor 2", value: "Servidor 2" },
  { name: "Servidor 3", value: "Servidor 3" },
  { name: "Servidor 4", value: "Servidor 4" },
  { name: "Servidor 5", value: "Servidor 5" },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("relatorio")
    .setDescription("Estatísticas de Mapeamentos (dia, semana, mês) + ranking.")
    .addStringOption(o => o
      .setName("servidor")
      .setDescription("Filtrar por servidor")
      .addChoices(...SERVIDOR_CHOICES)),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const servidor = interaction.options.getString("servidor");

    const [stats, ranking] = await Promise.all([
      estatisticasMapeamentos(servidor).catch(() => ({ dia: [], semana: [], mes: [] })),
      rankingMapeamentos(servidor).catch(() => []),
    ]);

    const formatarLista = (linhas) => {
      if (!linhas.length) return "_Nenhum mapeamento registrado._";
      return linhas.slice(0, 15).map((r, i) =>
        `\`#${String(i + 1).padStart(2, "0")}\` **${r.nick}** (RG ${r.rg}) — **${r.total}**`
      ).join("\n");
    };

    const titulo = servidor ? `📊 Relatório de Mapeamentos — ${servidor}` : "📊 Relatório de Mapeamentos";
    const embed = new EmbedBuilder()
      .setColor(0x1E90FF)
      .setTitle(titulo)
      .setDescription(
        (servidor ? `🎮 **Servidor:** ${servidor}\n` : "") +
        "Quantidade de mapeamentos realizados por Mapper."
      )
      .addFields(
        { name: "📅 Hoje",     value: formatarLista(stats.dia)    || "-", inline: false },
        { name: "🗓️ Semana",   value: formatarLista(stats.semana) || "-", inline: false },
        { name: "📆 Mês",      value: formatarLista(stats.mes)    || "-", inline: false },
      )
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
      .setTimestamp(new Date());

    const rankingTxt = ranking.length
      ? ranking.slice(0, 20).map((r, i) => {
          const medalha = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `\`#${String(i + 1).padStart(2, "0")}\``;
          return `${medalha} **#${r.codigo}** • RG ${r.rg} • **${r.nick}** — **${r.total}** mapeamento(s)`;
        }).join("\n")
      : "_Ainda não há mapeamentos registrados._";

    const embedRanking = new EmbedBuilder()
      .setColor(0xF1C40F)
      .setTitle(servidor ? `🏆 Ranking de Mappers — ${servidor}` : "🏆 Ranking Geral de Mappers")
      .setDescription((servidor ? `🎮 **Servidor:** ${servidor}\n\n` : "") + rankingTxt)
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

    await interaction.editReply({ embeds: [embed, embedRanking] });
  },
};
