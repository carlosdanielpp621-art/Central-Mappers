/**
 * Log de mensagens enviadas pelo bot — usado pelo /reset (opções 3 e 4).
 * Salva referências no Supabase para permitir apagar depois.
 */
const { ensure, supabase } = require("../database/supabase");

/**
 * kind: 'dm' | 'guild'
 */
async function registrarMensagemBot({ message, kind, targetUserId = null, meta = null }) {
  if (!supabase || !message) return;
  try {
    const sb = ensure();
    await sb.from("bot_messages").insert({
      channel_id: message.channelId || message.channel?.id,
      message_id: message.id,
      kind,
      target_user_id: targetUserId,
      meta,
    });
  } catch (err) {
    console.warn("[BOT HZ] registrarMensagemBot falhou:", err.message);
  }
}

async function listarMensagensBot(kind) {
  const sb = ensure();
  const { data, error } = await sb
    .from("bot_messages")
    .select("id, channel_id, message_id, kind, target_user_id")
    .eq("kind", kind);
  if (error) throw error;
  return data || [];
}

async function apagarRegistrosBot(kind) {
  const sb = ensure();
  const { error } = await sb.from("bot_messages").delete().eq("kind", kind);
  if (error) throw error;
}

module.exports = { registrarMensagemBot, listarMensagensBot, apagarRegistrosBot };
