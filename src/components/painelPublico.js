const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

const COR_AZUL = 0x1E90FF;

function construirPainelPublico() {
  const embed = new EmbedBuilder()
    .setColor(COR_AZUL)
    .setTitle("📝 Registre-se")
    .setDescription(
      "Seja bem-vindo(a)! Para realizar seu cadastro, preencha todos os campos " +
      "corretamente com as informações da sua conta no servidor em que você atua como **Mapper(a)**.\n\n" +
      "Verifique os dados antes de enviar para garantir que sua solicitação seja analisada sem contratempos."
    )
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

  const botao = new ButtonBuilder()
    .setCustomId("btn_registrar")
    .setLabel("REGISTRE-SE")
    .setStyle(ButtonStyle.Primary)
    .setEmoji("📝");

  const row = new ActionRowBuilder().addComponents(botao);
  return { embeds: [embed], components: [row] };
}

module.exports = { construirPainelPublico, COR_AZUL };
