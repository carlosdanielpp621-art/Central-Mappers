const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

const COR_CARTAO = 0x1E90FF;

/**
 * Painel "Cartão" publicado dentro do canal privado do usuário
 * assim que o cadastro é aprovado.
 */
function construirCartaoUsuario(cadastro, member) {
  const embed = new EmbedBuilder()
    .setColor(COR_CARTAO)
    .setTitle("Registro de Mapeamento — Cartão")
    .setDescription(
      `Olá <@${cadastro.discordId}> bem-vindo ao seu cartão!\n` +
      `Todos os Mapeamento deverão ser postado aqui!`
    )
    .addFields(
      { name: "🎮 Servidor", value: String(cadastro.servidor || "-"), inline: true },
      { name: "👤 Nick",     value: String(cadastro.nick || "-"),     inline: true },
      { name: "🆔 RG",       value: String(cadastro.rg || "-"),       inline: true },
      { name: "📋 Cadastro", value: `#${cadastro.codigo}`,            inline: true },
    )
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("cartao:copiar")
      .setLabel("Copiar o formulário")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("📋"),
  );

  return { embeds: [embed], components: [row] };
}

/**
 * Texto do formulário que o usuário copia ao clicar no botão.
 * O watcher em handlers/mapeamentoWatcher.js reconhece este formato.
 */
const FORMULARIO_TEXTO =
`🏠 Informações do Mapeamento

Responsável da casa: 

ID da casa:

Qual alteração foi feita: 

Data e horário: 

Envie os prints obrigatório ✅

Print do Mapeamento
Print do Painel da família
Print do infocasa
Print do ticket

Imagens ⬇️`;

module.exports = { construirCartaoUsuario, FORMULARIO_TEXTO, COR_CARTAO };
