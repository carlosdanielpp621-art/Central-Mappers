const { EmbedBuilder } = require("discord.js");
const { CANAL_DESEMPENHO } = require("../config/mapeamento");
const { estatisticasMapeamentos } = require("../database/db");
const { obterPainel, salvarPainel } = require("../database/painelState");

/**
 * Painel semanal de desempenho.
 * - Formato do usuário v4:
 *     👤 Nick                         🗺️ Mapeamento
 *     nick[RG]                        3
 *     outro[123]                      2
 * - Notifica a partir de 3 mapeamentos (não 2).
 * - EDITA o painel existente em vez de reenviar (usa painel_state no Supabase).
 */

const CHAVE_PAINEL = "desempenho_semanal";

async function construirPainel() {
  const stats = await estatisticasMapeamentos().catch(() => ({ semana: [] }));
  const destaques = (stats.semana || []).filter(m => (m.total || 0) >= 3);

  const embed = new EmbedBuilder()
    .setColor(0xFFD700)
    .setTitle("📊 Desempenho | Setor Mappers")
    .setDescription(
      "🎉 Com muita satisfação anunciamos os Mappers que estão se destacando no setor.",
    )
    .setFooter({ text: "Equipe Mapper • Horizonte Roleplay" })
    .setTimestamp(new Date());

  if (!destaques.length) {
    embed.addFields({
      name: "\u200B",
      value: "_Nenhum mapper atingiu 3 mapeamentos nesta semana. Semana que vem é sua chance!_",
    });
  } else {
    // Nick[RG] concatenado; mapeamento à direita.
    const nicks = destaques.map(m => `**${m.nick || "-"}**\`[${m.rg || "-"}]\``).join("\n");
    const maps  = destaques.map(m => `**${m.total}**`).join("\n");
    embed.addFields(
      { name: "👤 Nick",         value: nicks, inline: true },
      { name: "🗺️ Mapeamento",  value: maps,  inline: true },
    );
  }

  embed.addFields({
    name: "\u200B",
    value:
      "👏 Parabéns pelo seu desempenho no setor! Continue nesse ritmo.\n\n" +
      "📈 Para quem não apareceu nesta lista, desejamos que na próxima sua evolução seja reconhecida. " +
      "Lembre-se: se você parou de evoluir, é porque deixou de manter o ritmo que estava seguindo.",
  });

  return { embeds: [embed] };
}

async function localizarPainelExistente(client, canal) {
  // 1) tenta pelo painel_state
  const salvo = await obterPainel(CHAVE_PAINEL);
  if (salvo?.mensagem_id && salvo?.canal_id === canal.id) {
    const msg = await canal.messages.fetch(salvo.mensagem_id).catch(() => null);
    if (msg) return msg;
  }
  // 2) fallback: procura nos últimos 50 embeds do bot
  const msgs = await canal.messages.fetch({ limit: 50 }).catch(() => null);
  if (!msgs) return null;
  return msgs.find(m =>
    m.author?.id === client.user.id &&
    m.embeds?.[0]?.title?.includes("Desempenho | Setor Mappers"),
  ) || null;
}

async function enviarPainelDesempenho(client) {
  try {
    if (!CANAL_DESEMPENHO) return;
    const canal = await client.channels.fetch(CANAL_DESEMPENHO).catch(() => null);
    if (!canal || !canal.isTextBased?.()) {
      console.warn("[BOT HZ] CANAL_DESEMPENHO indisponível:", CANAL_DESEMPENHO);
      return;
    }
    const payload = await construirPainel();
    const existente = await localizarPainelExistente(client, canal);

    if (existente) {
      await existente.edit(payload);
      await salvarPainel(CHAVE_PAINEL, canal.id, existente.id);
      console.log("[BOT HZ] 📊 Painel de desempenho ATUALIZADO (edit).");
    } else {
      const msg = await canal.send(payload);
      await salvarPainel(CHAVE_PAINEL, canal.id, msg.id);
      console.log("[BOT HZ] 📊 Painel de desempenho publicado (primeira vez).");
    }
  } catch (e) {
    console.error("[BOT HZ] Falha ao publicar painel de desempenho:", e);
  }
}

module.exports = { enviarPainelDesempenho, construirPainel };
