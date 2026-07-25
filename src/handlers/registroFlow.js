const activeRegistrationMessages = new Map();

function registrarMensagemRegistro(userId, message) {
  if (!message?.id || !message?.channelId) return;
  activeRegistrationMessages.set(userId, {
    channelId: message.channelId,
    messageId: message.id,
  });
}

function limparRegistroAtivo(userId) {
  activeRegistrationMessages.delete(userId);
}

async function fecharPainelRegistro(interaction, userId) {
  const entry = activeRegistrationMessages.get(userId);
  if (!entry) return false;

  try {
    if (interaction.message?.id && interaction.message.id === entry.messageId) {
      await interaction.message.delete().catch(() => {});
    } else {
      const channel = await interaction.guild?.channels.fetch(entry.channelId).catch(() => null);
      if (channel) await channel.messages.delete(entry.messageId).catch(() => {});
    }
  } catch {}

  activeRegistrationMessages.delete(userId);
  return true;
}

module.exports = {
  registrarMensagemRegistro,
  limparRegistroAtivo,
  fecharPainelRegistro,
};
