/**
 * IA de moderação — analisa texto (e imagens quando presentes) e classifica.
 * Retorna { severity: "safe"|"low"|"medium"|"high"|"critical", categoria, motivo }.
 * Nunca retorna erro — em qualquer falha devolve "safe" para o pipeline seguir.
 */
const { chat, isConfigured } = require("./gateway");

const SYSTEM = `Você é um moderador de um servidor Discord brasileiro (setor de Mappers de roleplay).
Analise o CONTEÚDO enviado e devolva APENAS um JSON com o formato:
{"severity":"safe|low|medium|high|critical","categoria":"ok|xingamento|assedio|ameaca|pornografia|racismo|homofobia|nazismo|spam|link_malicioso","motivo":"curto"}

Regras:
- safe  = sem problema
- low   = leve (caps abusivo, ofensa branda)
- medium= xingamento direto, palavrão pesado
- high  = assédio, homofobia/racismo, incitação
- critical = pornografia, ameaça, doxxing, nazismo, conteúdo +18
Responda somente com JSON válido, sem cerca de código.`;

async function moderar({ texto, imagensUrls = [] }) {
  if (!isConfigured()) return { severity: "safe", categoria: "ok", motivo: "ia desativada" };

  const userContent = [];
  if (texto && texto.trim()) userContent.push({ type: "text", text: `Mensagem:\n${texto.slice(0, 3000)}` });
  for (const url of imagensUrls.slice(0, 3)) {
    userContent.push({ type: "image_url", image_url: { url } });
  }
  if (!userContent.length) return { severity: "safe", categoria: "ok", motivo: "sem conteúdo" };

  const res = await chat(
    [
      { role: "system", content: SYSTEM },
      { role: "user", content: userContent },
    ],
    { temperature: 0.1, timeoutMs: 12000, response_format: { type: "json_object" } },
  );
  if (!res?.text) return { severity: "safe", categoria: "ok", motivo: "sem resposta" };

  try {
    const jsonTxt = res.text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const obj = JSON.parse(jsonTxt);
    const sev = String(obj.severity || "safe").toLowerCase();
    return {
      severity: ["safe","low","medium","high","critical"].includes(sev) ? sev : "safe",
      categoria: String(obj.categoria || "ok").toLowerCase(),
      motivo: String(obj.motivo || "").slice(0, 200),
    };
  } catch {
    return { severity: "safe", categoria: "ok", motivo: "parse falhou" };
  }
}

module.exports = { moderar };
