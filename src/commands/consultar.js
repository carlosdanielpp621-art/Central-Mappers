const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require("discord.js");
const { buscar } = require("../database/db");
const { COR_AZUL } = require("../components/painelPublico");
const { formatarDataHora, formatarDataHoraSegundos } = require("../utils/formatData");

const COR_APROVADO = 0x2ecc71;
const COR_RECUSADO = 0xe74c3c;

module.exports = {
  data: new SlashCommandBuilder()
    .setName("consultar")
    .setDescription("Consulta os cadastros de um usuário.")
    .addStringOption(o => o.setName("cadastro").setDescription("ID do cadastro (ex: 1, 2, 3...)"))
    .addStringOption(o => o.setName("nick").setDescription("Nick do usuário"))
    .addStringOption(o => o.setName("rg").setDescription("RG do usuário"))
    .addUserOption  (o => o.setName("discord").setDescription("Usuário do Discord")),

  async execute(interaction) {
    const cadastro = interaction.options.getString("cadastro");
    const nick     = interaction.options.getString("nick");
    const rg       = interaction.options.getString("rg");
    const discord  = interaction.options.getUser("discord");

    if (!cadastro && !nick && !rg && !discord) {
      return interaction.reply({
        content: "⚠️ Informe pelo menos uma opção: **cadastro**, **nick**, **rg** ou **discord**.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    let resultados;
    try {
      resultados = await buscar({ codigo: cadastro, nick, rg, discordId: discord?.id });
    } catch (err) {
      return interaction.editReply(`❌ Erro na consulta: \`${err.message}\``);
    }

    if (!resultados.length) {
      return interaction.editReply("🔍 Nenhum cadastro encontrado com esses parâmetros.");
    }

    // Mesmo painel do cadastro: um embed detalhado por resultado (máx. 10),
    // com foto do usuário, data de entrada no Discord, data de aprovação e cargo.
    const embeds = [];
    for (const c of resultados.slice(0, 10)) {
      // Busca o membro no servidor para obter avatar e data de entrada no Discord
      let member = null;
      try {
        member = await interaction.guild.members.fetch(c.discordId);
      } catch (_) {
        member = null;
      }

      const cor =
        c.status === "Aprovado" ? COR_APROVADO :
        c.status === "Recusado" ? COR_RECUSADO : COR_AZUL;

      const entradaDiscord = member?.joinedAt
        ? formatarDataHoraSegundos(member.joinedAt)
        : "Não disponível";

      const aprovadoEm =
        c.status === "Aprovado" && c.atualizadoEm
          ? formatarDataHora(new Date(c.atualizadoEm))
          : c.status === "Aprovado" ? "—" : "Aguardando aprovação";

      const desc = [
        "**📑・Relatório de Cadastro**",
        "",
        `🌐 ・**Servidor:** ${c.servidor}`,
        `👤 ・**Nick:** ${c.nick}`,
        `🆔 ・**RG:** ${c.rg}`,
        `🏅 ・**Cargo:** ${c.cargoNome}`,
        `👩🏽‍💻 ・**Discord:** <@${c.discordId}>`,
        `📱 ・**Número:** ${c.numero}`,
        `🎂 ・**Idade:** ${c.idade}`,
        `💠 ・**Level:** ${c.level}`,
        `🛡️ ・**ORG / CORP:** ${c.org}`,
        `🖥️ ・**Status:** ${c.status}`,
        `📥 ・**Entrada no Discord:** ${entradaDiscord}`,
        `✅ ・**Aprovado em:** ${aprovadoEm}`,
      ];

      if (c.responsavelId) {
        desc.push(`👤 ・**Responsável:** <@${c.responsavelId}>`);
      }

      const embed = new EmbedBuilder()
        .setColor(cor)
        .setDescription(desc.join("\n"))
        .setFooter({
          text: `Sistema administrativo Horizonte Roleplay • Central Mappers  [ ${formatarDataHora(new Date(c.criadoEm))} ]  Relatório: #${c.codigo}`,
        })
        .setTimestamp(new Date(c.criadoEm));

      // Foto do usuário
      const avatar =
        member?.displayAvatarURL?.({ size: 256 }) ||
        (discord && discord.id === c.discordId ? discord.displayAvatarURL({ size: 256 }) : null);
      if (avatar) embed.setThumbnail(avatar);

      embeds.push(embed);
    }

    return interaction.editReply({ embeds });
  },
};
