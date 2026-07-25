const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { formatarDataHora } = require("../utils/formatData");
const { COR_AZUL } = require("./painelPublico");

const COR_APROVADO = 0x2ecc71;
const COR_RECUSADO = 0xe74c3c;

function construirEmbedRelatorio(cadastro, { responsavelTag } = {}) {
  const dataHora = formatarDataHora(new Date(cadastro.criadoEm));

  const cor =
    cadastro.status === "Aprovado" ? COR_APROVADO :
    cadastro.status === "Recusado" ? COR_RECUSADO : COR_AZUL;

  const desc = [
    "**📑・Relatório de Cadastro**",
    "",
    `🌐 ・**Servidor:** ${cadastro.servidor}`,
    `👤 ・**Nick:** ${cadastro.nick}`,
    `🆔 ・**RG:** ${cadastro.rg}`,
    `🏅 ・**Cargo:** ${cadastro.cargoNome}`,
    `👩🏽‍💻 ・**Discord:** <@${cadastro.discordId}>`,
    `📱 ・**Número:** ${cadastro.numero}`,
    `🎂 ・**Idade:** ${cadastro.idade}`,
    `💠 ・**Level:** ${cadastro.level}`,
    `🛡️ ・**ORG / CORP:** ${cadastro.org}`,
    `🖥️ ・**Status:** ${cadastro.status}`,
  ];

  if (cadastro.responsavelId) {
    desc.push(`👤 ・**Responsável:** <@${cadastro.responsavelId}>`);
  }

  const embed = new EmbedBuilder()
    .setColor(cor)
    .setDescription(desc.join("\n"))
    .setFooter({
      text: `Sistema administrativo Horizonte Roleplay • Central Mappers  [ ${dataHora} ]  Relatório: #${cadastro.codigo}`,
    })
    .setTimestamp(new Date(cadastro.criadoEm));

  return embed;
}

function botoesRelatorio(cadastroId, { desabilitar = false } = {}) {
  const aceitar = new ButtonBuilder()
    .setCustomId(`btn_aceitar:${cadastroId}`)
    .setLabel("Aceitar")
    .setStyle(ButtonStyle.Success)
    .setDisabled(desabilitar);

  const recusar = new ButtonBuilder()
    .setCustomId(`btn_recusar:${cadastroId}`)
    .setLabel("Recusar")
    .setStyle(ButtonStyle.Danger)
    .setDisabled(desabilitar);

  return new ActionRowBuilder().addComponents(aceitar, recusar);
}

module.exports = { construirEmbedRelatorio, botoesRelatorio };
