const { MessageFlags } = require("discord.js");
const { FORMULARIO_TEXTO } = require("../components/cartao");

/**
 * Envia o formulário dentro de um bloco de código para o usuário
 * conseguir copiar de uma vez só (mobile e desktop).
 */
module.exports = async function cartaoCopiar(interaction) {
  await interaction.reply({
    content:
      "📋 **Formulário do Mapeamento** — copie o texto abaixo, preencha os 4 campos e envie no seu cartão junto com **4 imagens** (Mapeamento, Painel da família, Infocasa, Ticket):\n\n" +
      "```\n" + FORMULARIO_TEXTO + "\n```",
    flags: MessageFlags.Ephemeral,
  });
};
