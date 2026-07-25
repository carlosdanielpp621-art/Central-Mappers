const { EmbedBuilder } = require("discord.js");

const COR = 0x1E90FF;
const STATUS_EMOJI = {
  Pendente: "🟡",
  Aprovado: "🟢",
  Recusado: "🔴",
  Removido: "⚫",
};

/**
 * Embed do "Registro de Cadastros" — lista viva de todos os cadastros.
 * Quando não há nenhum cadastro no banco, mostra "Nenhum cadastro cadastrado.".
 */
function construirPainelRegistros(cadastros = [], opts = {}) {
  const { servidor = null } = opts;
  const lista = Array.isArray(cadastros) ? [...cadastros] : [];
  lista.sort((a, b) => Number(a.codigo || 0) - Number(b.codigo || 0));

  const embed = new EmbedBuilder()
    .setColor(COR)
    .setTitle(servidor ? `📚 Registro de Cadastros — ${servidor}` : "📚 Registro de Cadastros")
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
    .setTimestamp(new Date());

  if (!lista.length) {
    embed.setDescription(servidor
      ? `Nenhum cadastro cadastrado em **${servidor}**.`
      : "Nenhum cadastro cadastrado.");
    return { embeds: [embed] };
  }

  const linhas = lista.map((c) => {
    const emoji = STATUS_EMOJI[c.status] || "⚪";
    const nick = c.nick || "-";
    const rg = c.rg || "-";
    const srv = c.servidor || "-";
    const user = c.discordId ? `<@${c.discordId}>` : "-";
    return `${emoji} **#${c.codigo}** • ${srv} • \`${nick}\` • RG \`${rg}\` • ${user} • *${c.status}*`;
  });

  // Divide em vários fields se ultrapassar 4000 chars
  const chunks = [];
  let atual = "";
  for (const l of linhas) {
    if ((atual + "\n" + l).length > 1000) {
      chunks.push(atual);
      atual = l;
    } else {
      atual = atual ? `${atual}\n${l}` : l;
    }
  }
  if (atual) chunks.push(atual);

  embed.setDescription(`Total: **${lista.length}** cadastro(s).`);
  chunks.forEach((c, i) => embed.addFields({ name: i === 0 ? "Cadastros" : "\u200b", value: c }));

  return { embeds: [embed] };
}

module.exports = { construirPainelRegistros };
