/**
 * Cliente único do Lovable AI Gateway.
 * Compatível OpenAI-chat-completions. Retorna string (texto).
 *
 * Vars de ambiente:
 *   LOVABLE_API_KEY   (obrigatório para IA)
 *   LOVABLE_AI_MODEL  (opcional; default: google/gemini-3.6-flash)
 */
const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = process.env.LOVABLE_AI_MODEL || "google/gemini-3.6-flash";

function isConfigured() { return !!process.env.LOVABLE_API_KEY; }

/**
 * @param {Array} messages  Ex: [{role:'system',content:'...'},{role:'user',content:'...'}]
 * @param {Object} opts     { model, temperature, response_format, timeoutMs }
 * @returns {Promise<{ text: string, raw: any } | null>}
 */
async function chat(messages, opts = {}) {
  if (!isConfigured()) {
    console.warn("[IA] LOVABLE_API_KEY ausente — IA desativada.");
    return null;
  }
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), opts.timeoutMs || 20000);

  try {
    const body = {
      model: opts.model || DEFAULT_MODEL,
      messages,
      ...(opts.temperature != null ? { temperature: opts.temperature } : {}),
      ...(opts.response_format ? { response_format: opts.response_format } : {}),
    };
    const r = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.LOVABLE_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: ac.signal,
    });
    if (!r.ok) {
      const txt = await r.text().catch(() => "");
      console.warn(`[IA] gateway ${r.status}: ${txt.slice(0, 250)}`);
      return null;
    }
    const json = await r.json();
    const text = json?.choices?.[0]?.message?.content?.trim?.() || "";
    return { text, raw: json };
  } catch (e) {
    if (e.name !== "AbortError") console.warn("[IA] erro:", e.message);
    return null;
  } finally { clearTimeout(to); }
}

module.exports = { chat, isConfigured, DEFAULT_MODEL };
