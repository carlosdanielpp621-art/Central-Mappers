/**
 * Configuração do sistema de segurança do bot.
 * Todos os limites podem ser sobrescritos por variáveis de ambiente.
 */

const num = (v, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

module.exports = {
  // Timeout padrão aplicado em infrações (ms) — 1 hora
  TIMEOUT_PADRAO_MS: num(process.env.SEG_TIMEOUT_MS, 60 * 60 * 1000),

  // ANTI-SPAM: mais de N mensagens em janela de X ms
  SPAM_MAX_MSGS: num(process.env.SEG_SPAM_MAX, 6),
  SPAM_WINDOW_MS: num(process.env.SEG_SPAM_WINDOW, 5000),

  // ANTI-FLOOD: mesma mensagem repetida N vezes em X ms
  FLOOD_MAX_REPEAT: num(process.env.SEG_FLOOD_MAX, 3),
  FLOOD_WINDOW_MS: num(process.env.SEG_FLOOD_WINDOW, 15000),

  // ANTI-MENÇÃO EM MASSA: N menções em uma única mensagem
  MENTION_MAX: num(process.env.SEG_MENTION_MAX, 6),

  // ANTI-CAPS: percentual de MAIÚSCULAS numa mensagem com >= 12 chars
  CAPS_MIN_LEN: 12,
  CAPS_PCT: num(process.env.SEG_CAPS_PCT, 75),

  // ANTI-RAID: N entradas em X ms → lockdown temporário
  RAID_MAX_JOINS: num(process.env.SEG_RAID_MAX_JOINS, 6),
  RAID_WINDOW_MS: num(process.env.SEG_RAID_WINDOW, 15000),
  RAID_LOCKDOWN_MS: num(process.env.SEG_RAID_LOCKDOWN, 10 * 60 * 1000),
  // Idade mínima da conta em dias para não ser considerada suspeita durante raid
  RAID_ACCOUNT_MIN_DAYS: num(process.env.SEG_RAID_ACCOUNT_MIN_DAYS, 3),

  // ANTI-NUKE: N canais ou cargos deletados por um mesmo usuário em X ms
  NUKE_MAX_ACOES: num(process.env.SEG_NUKE_MAX, 3),
  NUKE_WINDOW_MS: num(process.env.SEG_NUKE_WINDOW, 20000),

  // ANTI-LINK: bloqueia links (exceto whitelist)
  LINK_WHITELIST_HOSTS: (process.env.SEG_LINK_WHITELIST ||
    "tenor.com,giphy.com,discord.com,discord.gg,cdn.discordapp.com,media.discordapp.net,youtube.com,youtu.be,twitter.com,x.com,imgur.com,i.imgur.com")
    .split(",").map(s => s.trim().toLowerCase()).filter(Boolean),

  // Regex conteúdo +18 (heurística; a IA reforça)
  NSFW_PATTERNS: [
    /\b(pornh(ub)?|xvideos|xnxx|redtube|onlyfans|nudes?|nsfw)\b/i,
    /\bp[o0]rn[o0]?\b/i,
  ],

  // Palavrões PT-BR (lista base — a IA reforça o restante)
  PALAVROES: (process.env.SEG_PALAVROES ||
    "porra,caralho,merda,fdp,puta,puto,cuzao,cuzão,arrombado,vsf,otario,otário,retardado,imbecil,idiota,corno,viado,piranha,vagabundo,vagabunda,desgraçado,filho da puta,cu,buceta,rola,pinto,piroca")
    .split(",").map(s => s.trim().toLowerCase()).filter(Boolean),

  // Usuários/cargos isentos (owner, cargos de staff que podem fazer nuke intencional)
  WHITELIST_USER_IDS: (process.env.SEG_WHITELIST_USERS || "")
    .split(",").map(s => s.trim()).filter(Boolean),
  WHITELIST_ROLE_IDS: (process.env.SEG_WHITELIST_ROLES || "")
    .split(",").map(s => s.trim()).filter(Boolean),

  // Habilita/desabilita módulos individualmente
  ENABLED: {
    antiSpam:     process.env.SEG_ANTISPAM     !== "0",
    antiFlood:    process.env.SEG_ANTIFLOOD    !== "0",
    antiLink:     process.env.SEG_ANTILINK     !== "0",
    antiConvite:  process.env.SEG_ANTICONVITE  !== "0",
    antiMention:  process.env.SEG_ANTIMENTION  !== "0",
    antiCaps:     process.env.SEG_ANTICAPS     !== "0",
    antiPalavrao: process.env.SEG_ANTIPALAVRAO !== "0",
    antiRaid:     process.env.SEG_ANTIRAID     !== "0",
    antiNuke:     process.env.SEG_ANTINUKE     !== "0",
    iaModeracao:  process.env.SEG_IA_MOD       !== "0",
    iaChatDM:     process.env.SEG_IA_CHAT      !== "0",
  },
};
