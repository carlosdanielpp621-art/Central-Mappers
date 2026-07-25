/**
 * Sistema de Mapeamento Liberado — Central Mappers
 *
 * Fluxo:
 *  1) Superior clica em "Liberar" no painel do canal MAPEAMENTO_LIBERAR
 *     -> abre modal com Servidor, Responsável da casa, ID da casa e Link do Ticket.
 *  2) Submit -> insere em `mapeamentos_liberados` e envia mensagem no canal
 *     MAPEAMENTO_LIBERADOS com botão "Assumir".
 *  3) Usuário clica em "Assumir" -> atualiza DB, edita a mensagem (some o botão,
 *     status vira "Assumido por @user") e envia notificação no canal
 *     MAPEAMENTO_ASSUMIDOS com o painel completo.
 *
 * customIds:
 *   mapLib:liberar               -> botão do painel principal
 *   mapLib:modal                 -> submit do modal Liberar
 *   mapLib:assumir:<liberadoId>  -> botão Assumir no canal de liberados
 */
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags,
} = require("discord.js");

const CANAIS = require("../config/canais");
const {
  criarMapeamentoLiberado,
  assumirMapeamentoLiberado,
  buscarMapeamentoLiberado,
  buscar,
} = require("../database/db");

const COR = 0x1E90FF;
const COR_ASSUMIDO = 0x2ECC71;

const SERVIDOR_CHOICES = ["Servidor 1", "Servidor 2", "Servidor 3", "Servidor 4", "Servidor 5"];

// ================= PAINEL PRINCIPAL =================
function construirPainelLiberar() {
  const embed = new EmbedBuilder()
    .setColor(COR)
    .setTitle("🗺️ Liberação de Mapeamento")
    .setDescription([
      "👋 Olá!",
      "",
      "🗺️ Libere o mapeamento utilizando o nosso sistema para que um **Mapper(a)** possa atender o ticket e realizar o mapeamento.",
      "",
      "🔔 Após liberar o mapeamento, será enviada uma notificação ao canal, onde a equipe poderá atender aquele mapeamento.",
      "",
      "📝 Aquele mapeamento irá pertencer ao **Mapper(a)** que o assumir. Preencha o formulário com as informações da casa e do ticket.",
    ].join("\n"))
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("mapLib:liberar")
      .setLabel("Liberar")
      .setEmoji("🗺️")
      .setStyle(ButtonStyle.Primary),
  );

  return { embeds: [embed], components: [row] };
}

// ================= MODAL LIBERAR =================
async function abrirModalLiberar(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("mapLib:modal")
    .setTitle("🗺️ Liberar Mapeamento");

  const servidor = new TextInputBuilder()
    .setCustomId("servidor")
    .setLabel("Servidor (Servidor 1, 2, 3, 4 ou 5)")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(50);

  const responsavel = new TextInputBuilder()
    .setCustomId("responsavel_casa")
    .setLabel("Responsável da casa")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  const casaId = new TextInputBuilder()
    .setCustomId("casa_id")
    .setLabel("ID da casa")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(50);

  const ticket = new TextInputBuilder()
    .setCustomId("ticket_link")
    .setLabel("Link do Ticket")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(300);

  modal.addComponents(
    new ActionRowBuilder().addComponents(servidor),
    new ActionRowBuilder().addComponents(responsavel),
    new ActionRowBuilder().addComponents(casaId),
    new ActionRowBuilder().addComponents(ticket),
  );

  await interaction.showModal(modal);
}

function normalizarServidor(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/([1-5])/);
  if (m) return `Servidor ${m[1]}`;
  return SERVIDOR_CHOICES.includes(s) ? s : s;
}

function embedLiberado(m, statusLinha, corEmbed = COR) {
  return new EmbedBuilder()
    .setColor(corEmbed)
    .setTitle("🗺️ Mapeamento liberado")
    .setDescription([
      `🖥️ **Servidor:** ${m.servidor}`,
      "",
      `🎫 **Ticket:** ${m.ticket_link}`,
      `✅ Liberado! Utilize o botão **Assumir** para assumir o mapeamento deste ticket.`,
      "",
      `📌 **Status:** ${statusLinha}`,
    ].join("\n"))
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
    .setTimestamp(new Date(m.created_at || Date.now()));
}

function rowAssumir(liberadoId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`mapLib:assumir:${liberadoId}`)
      .setLabel("Assumir")
      .setEmoji("✋")
      .setStyle(ButtonStyle.Success),
  );
}

async function submitModalLiberar(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const servidor        = normalizarServidor(interaction.fields.getTextInputValue("servidor"));
  const responsavelCasa = interaction.fields.getTextInputValue("responsavel_casa").trim();
  const casaId          = interaction.fields.getTextInputValue("casa_id").trim();
  const ticketLink      = interaction.fields.getTextInputValue("ticket_link").trim();

  const canalLiberados = await interaction.client.channels
    .fetch(CANAIS.MAPEAMENTO_LIBERADOS).catch(() => null);
  if (!canalLiberados?.isTextBased?.()) {
    return interaction.editReply({
      content: `❌ Canal de mapeamentos liberados (${CANAIS.MAPEAMENTO_LIBERADOS}) não encontrado.`,
    });
  }

  let registro;
  try {
    registro = await criarMapeamentoLiberado({
      servidor,
      responsavelCasa,
      casaId,
      ticketLink,
      liberadoPorId: interaction.user.id,
      liberadoPorTag: interaction.user.tag,
    });
  } catch (err) {
    return interaction.editReply({ content: `❌ Erro ao salvar no banco: \`${err.message}\`` });
  }

  const embed = embedLiberado(registro, "Pendente");
  const mensagem = await canalLiberados.send({
    embeds: [embed],
    components: [rowAssumir(registro.id)],
  });

  // Salva referência da mensagem para conseguir editá-la depois no Assumir
  try {
    await assumirMapeamentoLiberado.__salvarMensagem?.(registro.id, {
      canalLiberadoId: canalLiberados.id,
      mensagemLiberadoId: mensagem.id,
    });
  } catch { /* opcional */ }

  await interaction.editReply({
    content: `✅ Mapeamento liberado e publicado em <#${canalLiberados.id}>.`,
  });
}

// ================= BOTÃO ASSUMIR =================
async function botaoAssumir(interaction) {
  const [, , liberadoId] = interaction.customId.split(":");
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const atual = await buscarMapeamentoLiberado(liberadoId).catch(() => null);
  if (!atual) {
    return interaction.editReply({ content: "❌ Mapeamento não encontrado." });
  }
  if (atual.status && atual.status !== "Pendente") {
    return interaction.editReply({
      content: `⚠️ Este mapeamento já foi assumido por <@${atual.assumido_por_id}>.`,
    });
  }

  // Descobre o nick do usuário a partir do cadastro (aprovado, se houver)
  let nick = interaction.member?.displayName || interaction.user.username;
  try {
    const cadastros = await buscar({ discordId: interaction.user.id });
    const aprovado = (cadastros || []).find(c => c.status === "Aprovado") || cadastros?.[0];
    if (aprovado?.nick) nick = aprovado.nick;
  } catch { /* ignore */ }

  let atualizado;
  try {
    atualizado = await assumirMapeamentoLiberado(liberadoId, {
      assumidoPorId: interaction.user.id,
      assumidoPorTag: interaction.user.tag,
      assumidoPorNick: nick,
    });
  } catch (err) {
    return interaction.editReply({ content: `❌ Erro ao assumir: \`${err.message}\`` });
  }

  // 1) Atualiza a mensagem original (canal de liberados): remove botão + status
  try {
    const canal = await interaction.client.channels
      .fetch(atualizado.canal_liberado_id || CANAIS.MAPEAMENTO_LIBERADOS)
      .catch(() => null);
    if (canal?.isTextBased?.() && atualizado.mensagem_liberado_id) {
      const msg = await canal.messages.fetch(atualizado.mensagem_liberado_id).catch(() => null);
      if (msg) {
        const embedAtualizado = embedLiberado(
          atualizado,
          `Assumido por <@${atualizado.assumido_por_id}>`,
          COR_ASSUMIDO,
        );
        await msg.edit({ embeds: [embedAtualizado], components: [] }).catch(() => {});
      }
    }
  } catch { /* ignore */ }

  // 2) Envia painel no canal de assumidos
  try {
    const canalAssumidos = await interaction.client.channels
      .fetch(CANAIS.MAPEAMENTO_ASSUMIDOS).catch(() => null);
    if (canalAssumidos?.isTextBased?.()) {
      const embed = new EmbedBuilder()
        .setColor(COR_ASSUMIDO)
        .setTitle("✅ Mapeamento assumido")
        .setDescription([
          `🖥️ **Servidor:** ${atualizado.servidor}`,
          "",
          `👤 **${atualizado.assumido_por_nick || nick}** está em serviço na **Mappers**`,
          "",
          `🎫 **Ticket assumido:** ${atualizado.ticket_link}`,
          "",
          `🏠 **Casa:** ${atualizado.casa_id}`,
          "",
          `👤 **Proprietário(a):** ${atualizado.responsavel_casa}`,
          "",
          `📌 O Mapeamento e o Ticket pertencem a <@${atualizado.assumido_por_id}> que assumiu.`,
        ].join("\n"))
        .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
        .setTimestamp(new Date());

      const cargo = CANAIS.CARGO_EQUIPE_MAPPERS;
      const mensagem = await canalAssumidos.send({
        content: cargo ? `<@&${cargo}>` : undefined,
        embeds: [embed],
        allowedMentions: cargo ? { roles: [cargo] } : { parse: [] },
      });

      try {
        await assumirMapeamentoLiberado.__salvarMensagem?.(liberadoId, {
          canalAssumidoId: canalAssumidos.id,
          mensagemAssumidoId: mensagem.id,
        });
      } catch { /* opcional */ }
    }
  } catch { /* ignore */ }

  return interaction.editReply({ content: "✅ Você assumiu esse mapeamento. Boa sorte!" });
}

module.exports = {
  construirPainelLiberar,
  abrirModalLiberar,
  submitModalLiberar,
  botaoAssumir,
};