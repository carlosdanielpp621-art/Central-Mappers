/**
 * Camada de dados — Segurança.
 */
const { ensure } = require("./supabase");

async function registrarEvento({
  guildId, userId, userTag, channelId,
  eventType, severity = "medium", motivo, acaoTomada, metadata = {},
}) {
  try {
    const sb = ensure();
    const { data, error } = await sb.from("security_events").insert({
      guild_id: guildId,
      user_id: userId || null,
      user_tag: userTag || null,
      channel_id: channelId || null,
      event_type: eventType,
      severity,
      motivo: motivo || null,
      acao_tomada: acaoTomada || null,
      metadata,
    }).select().single();
    if (error) throw error;
    return data;
  } catch (e) {
    console.warn("[SEG] registrarEvento falhou:", e.message);
    return null;
  }
}

async function contarEventosRecentes(userId, eventType, msJanela) {
  try {
    const sb = ensure();
    const desde = new Date(Date.now() - msJanela).toISOString();
    const { count, error } = await sb
      .from("security_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("event_type", eventType)
      .gte("created_at", desde);
    if (error) throw error;
    return count || 0;
  } catch { return 0; }
}

module.exports = { registrarEvento, contarEventosRecentes };
