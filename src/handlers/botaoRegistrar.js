const { MessageFlags } = require("discord.js");
const { selectServidor } = require("../components/modalRegistro");
const { registrarMensagemRegistro, limparRegistroAtivo } = require("./registroFlow");

module.exports = async function botaoRegistrar(interaction) {
  limparRegistroAtivo(interaction.user.id);

  await interaction.reply({
    content: "🌐 **Etapa 1/4** — Selecione o **Servidor** em que atua:",
    components: [selectServidor()],
    flags: MessageFlags.Ephemeral,
  });

  // Usa fetchReply para pegar a Message da resposta efêmera (necessário
  // para conseguir remover / atualizar o painel de registro depois).
  try {
    const msg = await interaction.fetchReply();
    if (msg?.id) registrarMensagemRegistro(interaction.user.id, msg);
  } catch {}
};
