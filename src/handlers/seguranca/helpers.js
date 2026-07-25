/**
 * Helpers do sistema de segurança:
 * - punir: aplica timeout 1h, deleta mensagem, DMa usuário, loga.
 * - alertar: envia embed no canal de segurança.
 * - isento: staff/whitelist/administrators.
 */
const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const SEG = require("../../config/seguranca");
const CANAIS = require("../../config/canais");
const { registrarEvento } = require("../../database/security");

function isento(member) {
  if (!member) return true;
  if (member.user?.bot) return true;
  if (SEG.WHITELIST_USER_IDS.includes(member.id)) return true;
  if (SEG.WHITELIST_ROLE_IDS.some(r => member.roles?.cache?.has?.(r))) return true;
  if (member.permissions?.has?.(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions?.has?.(PermissionFlagsBits.ManageGuild)) return true;
  return false;
}

async function alertar(guild, { titulo, cor = 0xE74C3C, descricao, campos = [], usuario }) {
  try {
    if (!guild || !CANAIS.SEGURANCA_LOG) return;
    const canal = await guild.channels.fetch(CANAIS.SEGURANCA_LOG).catch(() => null);
    if (!canal?.isTextBased?.()) return;
    const emb = new EmbedBuilder()
      .setColor(cor)
      .setTitle(titulo)
      .setTimestamp(new Date())
      .setFooter({ text: "Horizonte Roleplay • Segurança" });
    if (descricao) emb.setDescription(descricao);
    if (campos.length) emb.addFields(campos);
    if (usuario) emb.setAuthor({ name: usuario.tag || usuario.username || String(usuario.id), iconURL: usuario.displayAvatarURL?.() });
    await canal.send({ embeds: [emb] });
  } catch (e) { console.warn("[SEG] alertar falhou:", e.message); }
}

async function dmUsuario(user, embed) {
  try { const dm = await user.createDM(); await dm.send({ embeds: [embed] }); } catch {}
}

/**
 * @param {import('discord.js').Message} message
 * @param {{ tipo: string, motivo: string, severity?: string, timeoutMs?: number, ban?: boolean }} opts
 */
async function punir(message, opts) {
  const tipo = opts.tipo;
  const motivo = opts.motivo;
  const severity = opts.severity || "medium";
  const timeoutMs = opts.timeoutMs ?? SEG.TIMEOUT_PADRAO_MS;

  // Apaga a mensagem (best-effort)
  try { await message.delete(); } catch {}

  const member = message.member;
  const guild = message.guild;

  let acao = "delete_message";
  if (member && !isento(member)) {
    if (opts.ban && member.bannable) {
      try { await member.ban({ reason: `[SEG:${tipo}] ${motivo}`, deleteMessageSeconds: 60 * 60 }); acao = "ban"; }
      catch { acao = "delete_message"; }
    } else if (member.moderatable) {
      try { await member.timeout(timeoutMs, `[SEG:${tipo}] ${motivo}`); acao = "timeout_1h"; }
      catch {}
    }
  }

  // DM ao usuário explicando
  const embDm = new EmbedBuilder()
    .setColor(0xE74C3C)
    .setTitle("🚨 Infração detectada")
    .setDescription(
      `Olá, sua mensagem em **${guild?.name || "servidor"}** foi removida pelo sistema de segurança.\n\n` +
      `📋 **Motivo:** ${motivo}\n` +
      `⚠️ **Ação:** ${
        acao === "ban" ? "banimento" :
        acao === "timeout_1h" ? "silenciado por 1 hora" :
        "mensagem removida"
      }\n\n` +
      `Se acredita que foi um engano, abra um ticket com a direção.`,
    )
    .setFooter({ text: "Horizonte Roleplay • Segurança" });
  if (message.author) await dmUsuario(message.author, embDm);

  // Log no canal de segurança
  await alertar(guild, {
    titulo: `🚨 Infração: ${tipo}`,
    descricao: `Usuário: <@${message.author?.id}> \`${message.author?.id}\`\nCanal: <#${message.channel?.id}>`,
    campos: [
      { name: "📄 Motivo", value: motivo.slice(0, 1000) },
      { name: "🛡️ Ação", value: acao },
      { name: "📝 Trecho", value: (message.content || "*(sem texto)*").slice(0, 500) },
    ],
    usuario: message.author,
  });

  // Persistência
  await registrarEvento({
    guildId: guild?.id, userId: message.author?.id, userTag: message.author?.tag,
    channelId: message.channel?.id, eventType: tipo, severity, motivo, acaoTomada: acao,
    metadata: { conteudo: (message.content || "").slice(0, 1000) },
  });

  return acao;
}

module.exports = { punir, alertar, isento, dmUsuario };
