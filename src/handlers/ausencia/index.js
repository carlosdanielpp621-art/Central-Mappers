const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, PermissionFlagsBits,
  ModalBuilder, TextInputBuilder, TextInputStyle,
} = require("discord.js");
const { ensure } = require("../../database/supabase");
const CANAIS = require("../../config/canais");
const { formatarDataHora } = require("../../utils/formatData");

const COR_PENDENTE = 0x1E90FF;
const COR_ACEITO   = 0x26A69A;
const COR_RECUSADO = 0xEF4444;

function construirModalAusencia() {
  const modal = new ModalBuilder().setCustomId("ausencia:modal").setTitle("🗓️ Solicitar Ausência");
  const servidor = new TextInputBuilder().setCustomId("servidor").setLabel("Servidor").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(50);
  const nick     = new TextInputBuilder().setCustomId("nick").setLabel("Nick").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(32);
  const rg       = new TextInputBuilder().setCustomId("rg").setLabel("RG").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(20);
  const motivo   = new TextInputBuilder().setCustomId("motivo").setLabel("Motivo").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000).setPlaceholder("Descreva o motivo da ausência...");
  const cadId    = new TextInputBuilder().setCustomId("cadastro_id").setLabel("Id do Cadastro").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(20);
  modal.addComponents(
    new ActionRowBuilder().addComponents(servidor),
    new ActionRowBuilder().addComponents(nick),
    new ActionRowBuilder().addComponents(rg),
    new ActionRowBuilder().addComponents(motivo),
    new ActionRowBuilder().addComponents(cadId),
  );
  return modal;
}

async function abrirModal(interaction) {
  await interaction.showModal(construirModalAusencia());
}

function embedAusencia(row, { responsavelTag } = {}) {
  const cor = row.status === "Aceito" ? COR_ACEITO : row.status === "Recusado" ? COR_RECUSADO : COR_PENDENTE;
  const desc = [
    "**📑・Relatório de Ausência**",
    "",
    `🌐 ・**Servidor:** ${row.server_id}`,
    `👤 ・**Nick:** ${row.nick}`,
    `🆔 ・**RG:** ${row.rg}`,
    `🏅 ・**Motivo:** ${row.reason}`,
    `👩🏽‍💻 ・**Discord:** <@${row.discord_id}>`,
    `💠 ・**Id do Cadastro:** ${row.cadastro_id}`,
    `🖥️ ・**Status:** ${row.status}`,
  ];
  if (row.responsible_user_id) {
    desc.push(`👤 ・**Responsável:** <@${row.responsible_user_id}>${responsavelTag ? ` (${responsavelTag})` : ""}`);
  }
  return new EmbedBuilder()
    .setColor(cor)
    .setDescription(desc.join("\n"))
    .setFooter({ text: `Horizonte Roleplay • Central Mappers  [ ${formatarDataHora(new Date(row.created_at))} ]` })
    .setTimestamp(new Date(row.created_at));
}

function botoes(id, { desabilitar = false } = {}) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`ausencia:aceitar:${id}`).setLabel("Aceitar").setStyle(ButtonStyle.Success).setDisabled(desabilitar),
    new ButtonBuilder().setCustomId(`ausencia:recusar:${id}`).setLabel("Recusar").setStyle(ButtonStyle.Danger).setDisabled(desabilitar),
  );
}

async function submitAusencia(interaction) {
  const server_id    = interaction.fields.getTextInputValue("servidor").trim();
  const nick         = interaction.fields.getTextInputValue("nick").trim();
  const rg           = interaction.fields.getTextInputValue("rg").trim();
  const cadastro_id  = interaction.fields.getTextInputValue("cadastro_id").trim();
  const reason       = interaction.fields.getTextInputValue("motivo").trim();

  let row;
  try {
    const sb = ensure();
    const { data, error } = await sb.from("absences").insert({
      server_id, nick, rg, reason, cadastro_id,
      discord_id: interaction.user.id,
      discord_tag: interaction.user.tag,
    }).select().single();
    if (error) throw error;
    row = data;
  } catch (err) {
    console.error("[BOT HZ] Ausência insert:", err);
    return interaction.reply({ content: `❌ Erro ao salvar ausência: \`${err.message}\``, flags: MessageFlags.Ephemeral });
  }

  const canal = interaction.guild.channels.cache.get(CANAIS.AUSENCIAS)
    || await interaction.guild.channels.fetch(CANAIS.AUSENCIAS).catch(() => null);
  if (canal) {
    await canal.send({ embeds: [embedAusencia(row)], components: [botoes(row.id)] }).catch((e) => console.warn("[BOT HZ] ausencia post:", e.message));
  }

  await interaction.reply({
    content: "✅ Sua solicitação de ausência foi enviada para análise!",
    flags: MessageFlags.Ephemeral,
  });
}

async function botao(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
    return interaction.reply({ content: "❌ Você não tem permissão para analisar ausências.", flags: MessageFlags.Ephemeral });
  }
  const [, acao, id] = interaction.customId.split(":");
  const novoStatus = acao === "aceitar" ? "Aceito" : "Recusado";

  await interaction.deferUpdate();

  let row;
  try {
    const sb = ensure();
    const { data: current, error: e0 } = await sb.from("absences").select("*").eq("id", id).maybeSingle();
    if (e0) throw e0;
    if (!current) return interaction.followUp({ content: "❌ Ausência não encontrada.", flags: MessageFlags.Ephemeral });
    if (current.status !== "Pendente") {
      return interaction.followUp({ content: `⚠️ Esta ausência já foi **${current.status}**.`, flags: MessageFlags.Ephemeral });
    }
    const { data, error } = await sb.from("absences").update({
      status: novoStatus,
      responsible_user_id: interaction.user.id,
      responsible_tag: interaction.user.tag,
    }).eq("id", id).select().single();
    if (error) throw error;
    row = data;
  } catch (err) {
    return interaction.followUp({ content: `❌ Erro: \`${err.message}\``, flags: MessageFlags.Ephemeral });
  }

  await interaction.editReply({ embeds: [embedAusencia(row, { responsavelTag: interaction.user.tag })], components: [botoes(id, { desabilitar: true })] });

  // Comunicado geral — somente quando aprovada
  if (novoStatus === "Aceito") {
    const canalCom = interaction.guild.channels.cache.get(CANAIS.COMUNICACAO)
      || await interaction.guild.channels.fetch(CANAIS.COMUNICACAO).catch(() => null);
    if (canalCom) {
      const comunicado = new EmbedBuilder()
        .setColor(COR_ACEITO)
        .setTitle("📢 Comunicado de Ausência")
        .setDescription(
          "Olá, equipe Mappers.\n\n" +
          `🌐 **Servidor:** ${row.server_id}\n` +
          `Informamos que o usuário: <@${row.discord_id}> estará ausente das atividades do setor Mappers por 1 dia, ` +
          "devido a motivos pessoais. Agradecemos a compreensão de todos."
        )
        .setFooter({ text: "Horizonte Roleplay • Central Mappers" });
      await canalCom.send({ embeds: [comunicado] }).catch(() => {});
    }
  }

  // DM ao usuário
  try {
    const membro = await interaction.guild.members.fetch(row.discord_id);
    const dm = novoStatus === "Aceito"
      ? new EmbedBuilder().setColor(COR_ACEITO).setDescription(
          `Olá! <@${row.discord_id}>\n\n` +
          "Informamos que sua solicitação de ausência foi aprovada pela equipe. Durante esse período, " +
          "você estará afastado(a) das atividades do setor por 1 dia.\n\n" +
          "Desejamos que tudo ocorra bem e esperamos seu retorno. Tenha um ótimo dia!"
        ).setFooter({ text: "Horizonte Roleplay • Central Mappers" })
      : new EmbedBuilder().setColor(COR_RECUSADO).setDescription(
          "Olá!\n\n" +
          "Informamos que sua solicitação de ausência foi reprovada pela equipe.\n\n" +
          "Caso acredite que tenha ocorrido algum equívoco durante a análise, entre em contato diretamente " +
          "com um Auxiliar ou com o Responsável pelo setor para obter mais informações.\n\n" +
          "Agradecemos a compreensão."
        ).setFooter({ text: "Horizonte Roleplay • Central Mappers" });
    await membro.send({ embeds: [dm] }).catch(() => {});
  } catch {}

  await interaction.followUp({
    content: novoStatus === "Aceito"
      ? "Mensagem de Aprovação enviada para o usuário!"
      : "Mensagem de Reprovação enviada para o usuário!",
    flags: MessageFlags.Ephemeral,
  });
}

module.exports = { abrirModal, submitAusencia, botao };
