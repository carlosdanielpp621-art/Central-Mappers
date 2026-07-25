/**
 * Camada de dados — memória de conversas da IA em DM.
 */
const { ensure } = require("./supabase");

async function anexar(userId, role, content) {
  try {
    const sb = ensure();
    const { error } = await sb.from("ai_conversations").insert({
      user_id: userId, role, content: String(content || "").slice(0, 4000),
    });
    if (error) throw error;
  } catch (e) { console.warn("[IA] anexar msg falhou:", e.message); }
}

async function ultimasMensagens(userId, limite = 12) {
  try {
    const sb = ensure();
    const { data, error } = await sb
      .from("ai_conversations")
      .select("role, content, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limite);
    if (error) throw error;
    return (data || []).reverse();
  } catch { return []; }
}

async function limpar(userId) {
  try {
    const sb = ensure();
    await sb.from("ai_conversations").delete().eq("user_id", userId);
  } catch {}
}

module.exports = { anexar, ultimasMensagens, limpar };
