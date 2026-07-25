/**
 * Camada de dados — Advertências (avisos + advertências).
 */
const { ensure } = require("./supabase");

async function listarAtivas(discordId) {
  const sb = ensure();
  const { data, error } = await sb
    .from("advertencias")
    .select("*")
    .eq("discord_id", discordId)
    .eq("removido", false)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

async function contarAtivas(discordId) {
  const ativos = await listarAtivas(discordId);
  return {
    avisos: ativos.filter(a => a.tipo === "aviso").length,
    advertencias: ativos.filter(a => a.tipo === "advertencia").length,
  };
}

async function criarRegistro({
  discordId, nick, rg, tipo, nivel, motivo,
  aplicadoPorId, aplicadoPorTag,
}) {
  const sb = ensure();
  const { data, error } = await sb
    .from("advertencias")
    .insert({
      discord_id: discordId,
      nick, rg, tipo, nivel, motivo,
      aplicado_por_id: aplicadoPorId,
      aplicado_por_tag: aplicadoPorTag,
    })
    .select().single();
  if (error) throw error;
  return data;
}

async function removerUltima(discordId, removidoPorId) {
  const sb = ensure();
  const ativos = await listarAtivas(discordId);
  if (!ativos.length) return null;
  const alvo = ativos[ativos.length - 1];
  const { data, error } = await sb
    .from("advertencias")
    .update({
      removido: true,
      removido_por_id: removidoPorId,
      removido_em: new Date().toISOString(),
    })
    .eq("id", alvo.id)
    .select().single();
  if (error) throw error;
  return data;
}

module.exports = { listarAtivas, contarAtivas, criarRegistro, removerUltima };
