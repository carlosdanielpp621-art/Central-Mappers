/**
 * Sistema de Segurança — dispatcher principal.
 * Executado em cada mensagem de guild pelo events/messageCreate.
 * Aplica em ORDEM: anti-convite, anti-link, anti-menção, anti-caps,
 *                  anti-palavrão, anti-spam, anti-flood, IA de moderação.
 * A primeira regra que "pega" a mensagem interrompe o pipeline.
 */
const SEG = require("../../config/seguranca");
const { isento, punir, alertar } = require("./helpers");

// ============ Janelas por-usuário em memória ============
const spamMap = new Map();  // userId -> [timestamps]
const floodMap = new Map(); // userId -> [{ conteudo, ts }]

setInterval(() => {
  const agora = Date.now();
  for (const [k, arr] of spamMap) {
    const filtrado = arr.filter(t => agora - t < SEG.SPAM_WINDOW_MS);
    if (filtrado.length) spamMap.set(k, filtrado); else spamMap.delete(k);
  }
  for (const [k, arr] of floodMap) {
    const filtrado = arr.filter(x => agora - x.ts < SEG.FLOOD_WINDOW_MS);
    if (filtrado.length) floodMap.set(k, filtrado); else floodMap.delete(k);
  }
}, 30_000).unref?.();

// ============ Detectores ============
const INVITE_RE = /(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[a-z0-9-]+/i;
const URL_RE = /https?:\/\/[^\s<>]+/gi;

function hostnameOf(url) {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); }
  catch { return null; }
}

function pctCaps(s) {
  const letras = s.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (letras.length < SEG.CAPS_MIN_LEN) return 0;
  const caps = letras.replace(/[^A-ZÀ-Ý]/g, "").length;
  return Math.round((caps / letras.length) * 100);
}

function contemPalavrao(texto) {
  const t = texto.toLowerCase().replace(/[0@]/g, "o").replace(/[1!]/g, "i");
  for (const p of SEG.PALAVROES) {
    const re = new RegExp(`(^|[^\\w])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\w]|$)`, "i");
    if (re.test(t)) return p;
  }
  return null;
}

function contemNSFW(texto) {
  for (const re of SEG.NSFW_PATTERNS) if (re.test(texto)) return true;
  return false;
}

// ============ Regras ============
async function regraAntiConvite(message) {
  if (!SEG.ENABLED.antiConvite) return false;
  if (INVITE_RE.test(message.content || "")) {
    await punir(message, { tipo: "convite_externo", motivo: "Envio de convite Discord externo.", severity: "medium" });
    return true;
  }
  return false;
}

async function regraAntiLink(message) {
  if (!SEG.ENABLED.antiLink) return false;
  const urls = (message.content || "").match(URL_RE) || [];
  if (!urls.length) return false;
  const proibida = urls.find(u => {
    const h = hostnameOf(u);
    if (!h) return false;
    return !SEG.LINK_WHITELIST_HOSTS.some(w => h === w || h.endsWith(`.${w}`));
  });
  if (proibida) {
    await punir(message, {
      tipo: "link_proibido",
      motivo: `Link não permitido: \`${proibida.slice(0, 100)}\`.`,
      severity: "medium",
    });
    return true;
  }
  return false;
}

async function regraAntiMention(message) {
  if (!SEG.ENABLED.antiMention) return false;
  const total = (message.mentions?.users?.size || 0) + (message.mentions?.roles?.size || 0);
  if (total >= SEG.MENTION_MAX) {
    await punir(message, {
      tipo: "mencao_em_massa",
      motivo: `Menção em massa (${total} menções em uma mensagem).`,
      severity: "high",
    });
    return true;
  }
  return false;
}

async function regraAntiCaps(message) {
  if (!SEG.ENABLED.antiCaps) return false;
  const pct = pctCaps(message.content || "");
  if (pct >= SEG.CAPS_PCT) {
    await punir(message, {
      tipo: "caps_lock",
      motivo: `Uso excessivo de MAIÚSCULAS (${pct}%).`,
      severity: "low",
      timeoutMs: 10 * 60_000, // 10 min para caps
    });
    return true;
  }
  return false;
}

async function regraAntiPalavrao(message) {
  if (!SEG.ENABLED.antiPalavrao) return false;
  const p = contemPalavrao(message.content || "");
  if (p) {
    await punir(message, {
      tipo: "palavrao",
      motivo: `Uso de linguagem ofensiva ("${p}").`,
      severity: "medium",
    });
    return true;
  }
  if (contemNSFW(message.content || "")) {
    await punir(message, {
      tipo: "conteudo_18",
      motivo: "Conteúdo +18 / pornográfico detectado.",
      severity: "critical",
    });
    return true;
  }
  return false;
}

async function regraAntiSpam(message) {
  if (!SEG.ENABLED.antiSpam) return false;
  const uid = message.author.id;
  const agora = Date.now();
  const arr = spamMap.get(uid) || [];
  arr.push(agora);
  const filtrado = arr.filter(t => agora - t < SEG.SPAM_WINDOW_MS);
  spamMap.set(uid, filtrado);
  if (filtrado.length > SEG.SPAM_MAX_MSGS) {
    spamMap.set(uid, []);
    await punir(message, {
      tipo: "spam",
      motivo: `Spam: ${filtrado.length} mensagens em ${Math.round(SEG.SPAM_WINDOW_MS/1000)}s.`,
      severity: "medium",
    });
    return true;
  }
  return false;
}

async function regraAntiFlood(message) {
  if (!SEG.ENABLED.antiFlood) return false;
  const uid = message.author.id;
  const conteudo = (message.content || "").trim().toLowerCase();
  if (!conteudo) return false;
  const agora = Date.now();
  const arr = floodMap.get(uid) || [];
  arr.push({ conteudo, ts: agora });
  const filtrado = arr.filter(x => agora - x.ts < SEG.FLOOD_WINDOW_MS);
  floodMap.set(uid, filtrado);
  const iguais = filtrado.filter(x => x.conteudo === conteudo).length;
  if (iguais >= SEG.FLOOD_MAX_REPEAT) {
    floodMap.set(uid, []);
    await punir(message, {
      tipo: "flood",
      motivo: `Mesma mensagem repetida ${iguais}x.`,
      severity: "medium",
    });
    return true;
  }
  return false;
}

async function regraIAModeracao(message) {
  if (!SEG.ENABLED.iaModeracao) return false;
  const { moderar } = require("../ia/moderacao");
  const imagens = [...(message.attachments?.values?.() || [])]
    .filter(a => (a.contentType || "").startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(a.name || ""))
    .map(a => a.url).slice(0, 3);
  const texto = (message.content || "").trim();
  if (!texto && !imagens.length) return false;

  const r = await moderar({ texto, imagensUrls: imagens });
  if (!r || r.severity === "safe" || r.severity === "low") return false;

  const critical = r.severity === "critical" || r.severity === "high";
  await punir(message, {
    tipo: `ia_${r.categoria || "ofensivo"}`,
    motivo: `IA classificou como **${r.severity}** (${r.categoria}) — ${r.motivo || "conteúdo ofensivo"}.`,
    severity: r.severity,
    timeoutMs: critical ? 24 * 60 * 60 * 1000 : SEG.TIMEOUT_PADRAO_MS,
    ban: r.severity === "critical" && (r.categoria === "pornografia" || r.categoria === "nazismo"),
  });
  return true;
}

/**
 * Executa o pipeline de segurança na mensagem.
 * @returns {Promise<boolean>} true se a mensagem foi bloqueada
 */
async function processarMensagem(message) {
  if (!message.guild || !message.author || message.author.bot) return false;
  if (isento(message.member)) return false;

  const regras = [
    regraAntiConvite, regraAntiLink, regraAntiMention,
    regraAntiCaps, regraAntiPalavrao, regraAntiSpam, regraAntiFlood,
    regraIAModeracao,
  ];
  for (const r of regras) {
    try { if (await r(message)) return true; }
    catch (e) { console.warn(`[SEG] regra ${r.name} falhou:`, e.message); }
  }
  return false;
}

module.exports = { processarMensagem, alertar };
