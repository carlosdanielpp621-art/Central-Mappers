// Sistema de Logs de Auditoria — Horizonte Roleplay • Central Mappers
const { EmbedBuilder, AuditLogEvent, ChannelType } = require("discord.js");

const LOG_CHANNEL_ID = "1523601795656581191";
const WATERMARK = "Horizonte Roleplay • Central Mappers";

// Cores por categoria de evento
const COLORS = {
  create:   0x2ecc71, // verde
  update:   0xf1c40f, // amarelo
  delete:   0xe74c3c, // vermelho
  message:  0x3498db, // azul
  member:   0x9b59b6, // roxo
  voice:    0x1abc9c, // ciano
  mod:      0xc0392b, // vermelho escuro
  invite:   0xe67e22, // laranja
  server:   0x34495e, // grafite
  role:     0xff69b4, // rosa
  emoji:    0xffcc00, // dourado
  webhook:  0x7f8c8d, // cinza
  thread:   0x00bcd4, // ciano claro
  cmd:      0x5865f2, // blurple
  interact: 0x8e44ad, // violeta
  default:  0x2f3136,
};

// Anti duplicado — dedupe leve (ID + tipo)
const recent = new Map();
const DEDUPE_TTL = 5_000;
function isDuplicate(key) {
  const now = Date.now();
  for (const [k, t] of recent) if (now - t > DEDUPE_TTL) recent.delete(k);
  if (recent.has(key)) return true;
  recent.set(key, now);
  return false;
}

function fmtDate(d = new Date()) {
  return `<t:${Math.floor(d.getTime() / 1000)}:F> (<t:${Math.floor(d.getTime() / 1000)}:R>)`;
}

function trunc(s, n = 1024) {
  if (!s) return "—";
  s = String(s);
  return s.length > n ? s.slice(0, n - 3) + "..." : s;
}

async function getLogChannel(guild) {
  if (!guild) return null;
  try {
    const ch = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
    if (ch && ch.isTextBased && ch.isTextBased()) return ch;
    return null;
  } catch { return null; }
}

async function sendLog(guild, { title, description, color = COLORS.default, fields = [], user, channel, extraIds = {}, thumbnail, dedupeKey }) {
  try {
    if (!guild) return;
    if (dedupeKey && isDuplicate(dedupeKey)) return;

    const logCh = await getLogChannel(guild);
    if (!logCh) return;

    const now = new Date();
    const baseFields = [];
    baseFields.push({ name: "📅 Data/Horário", value: fmtDate(now), inline: false });

    if (user) {
      baseFields.push({
        name: "👤 Usuário",
        value: `${user.tag ?? user.username ?? "?"}\n<@${user.id}> \`${user.id}\``,
        inline: true,
      });
    }
    if (channel) {
      baseFields.push({
        name: "📍 Canal",
        value: `<#${channel.id}> \`${channel.id}\``,
        inline: true,
      });
    }

    const idLines = Object.entries(extraIds)
      .filter(([, v]) => v)
      .map(([k, v]) => `**${k}:** \`${v}\``)
      .join("\n");
    if (idLines) baseFields.push({ name: "🆔 IDs", value: idLines, inline: false });

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(`📌 ${title}`)
      .setTimestamp(now)
      .setFooter({ text: WATERMARK });

    if (description) embed.setDescription(`ℹ️ ${description}`);
    if (thumbnail) embed.setThumbnail(thumbnail);

    embed.addFields(...baseFields);
    if (fields.length) embed.addFields(...fields.slice(0, 20));

    await logCh.send({ embeds: [embed] }).catch(err => {
      console.error("[LOG] Falha ao enviar log:", err?.message);
    });
  } catch (err) {
    console.error("[LOG] Erro inesperado no logger:", err);
  }
}

// Busca a entry de audit log do executor
async function fetchExecutor(guild, type, targetId, extraMatch) {
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 5 }).catch(() => null);
    if (!logs) return null;
    const entry = logs.entries.find(e => {
      if (targetId && e.target?.id && e.target.id !== targetId) return false;
      if (extraMatch && !extraMatch(e)) return false;
      return Date.now() - e.createdTimestamp < 15_000;
    });
    return entry ?? null;
  } catch { return null; }
}

module.exports = {
  LOG_CHANNEL_ID,
  WATERMARK,
  COLORS,
  sendLog,
  fetchExecutor,
  trunc,
  fmtDate,
  AuditLogEvent,
  ChannelType,
};
