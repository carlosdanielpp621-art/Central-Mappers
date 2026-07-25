/**
 * Camada de dados — estado de painéis persistentes (guarda mensagem_id).
 */
const { ensure } = require("./supabase");

async function obterPainel(chave) {
  try {
    const sb = ensure();
    const { data, error } = await sb
      .from("painel_state").select("*").eq("chave", chave).maybeSingle();
    if (error) throw error;
    return data || null;
  } catch { return null; }
}

async function salvarPainel(chave, canalId, mensagemId) {
  try {
    const sb = ensure();
    const { data, error } = await sb
      .from("painel_state")
      .upsert({
        chave, canal_id: canalId, mensagem_id: mensagemId,
        atualizado_em: new Date().toISOString(),
      }, { onConflict: "chave" })
      .select().single();
    if (error) throw error;
    return data;
  } catch (e) {
    console.warn("[PAINEL_STATE] salvar falhou:", e.message);
    return null;
  }
}

module.exports = { obterPainel, salvarPainel };
