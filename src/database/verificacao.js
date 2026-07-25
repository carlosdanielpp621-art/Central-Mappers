/**
 * Camada de dados — Verificação de mapeamento (limite por casa/VIP).
 */
const { ensure } = require("./supabase");

/**
 * Retorna registros da casa (mesmo servidor) com VIP ainda vigente
 * (vip_expira_em >= hoje).
 */
async function registrosAtivos(servidor, casaId) {
  const sb = ensure();
  const hoje = new Date().toISOString().slice(0, 10);
  const { data, error } = await sb
    .from("mapeamento_verificacao")
    .select("*")
    .eq("servidor", servidor)
    .eq("casa_id", String(casaId).trim())
    .gte("vip_expira_em", hoje)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

async function registrar({ servidor, casaId, vipExpiraEm, porId, porTag }) {
  const sb = ensure();
  const { data, error } = await sb
    .from("mapeamento_verificacao")
    .insert({
      servidor,
      casa_id: String(casaId).trim(),
      vip_expira_em: vipExpiraEm, // YYYY-MM-DD
      registrado_por_id: porId,
      registrado_por_tag: porTag,
    })
    .select().single();
  if (error) throw error;
  return data;
}

module.exports = { registrosAtivos, registrar };
