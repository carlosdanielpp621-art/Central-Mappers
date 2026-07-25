/**
 * Sistema de Advertências • Setor Mappers.
 *
 * Painel automático em CANAIS.ADVERTENCIAS_PAINEL com 3 botões:
 *   • Aviso            (adv:aviso)
 *   • Advertência      (adv:advertencia)
 *   • Remover advertência (adv:remover)
 *
 * Fluxo Aviso:
 *   1) Superior clica Aviso -> lista usuários (UserSelectMenu ao vivo).
 *   2) Escolhe usuário -> select 1/2 ou 2/2 (bloqueado se já atingiu limite).
 *   3) Escolhe nível -> select com motivos (9 opções fixas).
 *   4) Motivo escolhido -> registra, DM usuário, confirma no canal.
 *
 * Fluxo Advertência:
 *   1) Superior clica Advertência -> UserSelectMenu.
 *   2) Escolhe usuário -> modal com motivo livre.
 *   3) Submit modal -> select 1/3, 2/3, 3/3 (bloqueado acima do total atual).
 *   4) Nível escolhido -> registra, DM, publica em ADVERTENCIAS_LOG.
 *   5) Ao atingir 3/3 -> remove cadastro automaticamente e envia comando no chat.
 *
 * Fluxo Remover:
 *   1) Clica Remover -> UserSelectMenu.
 *   2) Escolhe usuário -> remove a última entrada ativa (aviso ou advertência).
 */
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, UserSelectMenuBuilder,
  ModalBuilder, TextInputBuilder, TextInputStyle,
  MessageFlags, PermissionFlagsBits, ChannelType,
} = require("discord.js");
const CANAIS = require("../config/canais");
const { criarRegistro, contarAtivas, removerUltima } = require("../database/advertencias");
const { buscar, removerCadastro } = require("../database/db");
const servidoresCfg = require("../config/servidores");

const COR = 0xFFB300;
const COR_ERRO = 0xE74C3C;
const COR_OK   = 0x2ECC71;

const MOTIVOS_AVISO = [
  "Baixo rendimento.",
  "Falta de comprometimento com o setor.",
  "Descumprimento das regras internas.",
  "Baixa qualidade nos mapeamentos.",
  "Atraso na entrega de mapeamentos.",
  "Falta de respeito no atendimento.",
  "Falta de respeito com membros da equipe.",
  "Uso de xingamentos ou linguagem ofensiva.",
  "Ausência sem justificativa.",
];

// Cache temporário de motivos digitados para advertências.
const modalPendente = new Map();
setInterval(() => {
  const agora = Date.now();
  for (const [k, v] of modalPendente) if (agora - v.ts > 10 * 60_000) modalPendente.delete(k);
}, 60_000).unref?.();

function construirPainel() {
  const embed = new EmbedBuilder()
    .setColor(COR)
    .setTitle("⚠️ Advertências • Setor Mappers")
    .setDescription([
      "📋 Painel de gerenciamento de **advertências** e **avisos** destinado à aplicação de medidas disciplinares aos Mappers.",
      "",
      "📝 Neste painel deverão ser registradas todas as advertências relacionadas a **erros, descumprimento de regras, baixa qualidade nos mapeamentos** ou qualquer outra infração cometida no setor.",
      "",
      "⚖️ Todas as advertências devem conter um **motivo claro e objetivo**, garantindo organização, transparência e o acompanhamento do histórico disciplinar de cada Mapper(a).",
    ].join("\n"))
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("adv:aviso").setLabel("Aviso").setStyle(ButtonStyle.Primary).setEmoji("⚠️"),
    new ButtonBuilder().setCustomId("adv:advertencia").setLabel("Advertência").setStyle(ButtonStyle.Danger).setEmoji("⛔"),
    new ButtonBuilder().setCustomId("adv:remover").setLabel("Remover advertência").setStyle(ButtonStyle.Secondary).setEmoji("🗑️"),
  );

  return { embeds: [embed], components: [row] };
}

async function garantirPainel(client) {
  try {
    const canal = await client.channels.fetch(CANAIS.ADVERTENCIAS_PAINEL).catch(() => null);
    if (!canal || !canal.isTextBased?.()) return;
    const mensagens = await canal.messages.fetch({ limit: 30 }).catch(() => null);
    const ja = mensagens?.find(m =>
      m.author?.id === client.user.id &&
      m.components?.some(r => r.components?.some(c => c.customId === "adv:aviso"))
    );
    if (ja) return;
    await canal.send(construirPainel());
    console.log(`✅ Painel de advertências publicado em #${canal.name}.`);
  } catch (err) {
    console.error("❌ Falha ao publicar painel de advertências:", err);
  }
}

// ================= Helpers =================
function checarPermissao(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
    interaction.reply({ content: "❌ Você não tem permissão para usar este painel.", flags: MessageFlags.Ephemeral }).catch(() => {});
    return false;
  }
  return true;
}

async function obterInfoUsuario(discordId) {
  try {
    const encontrados = await buscar({ discordId });
    const aprovado = encontrados.find(c => c.status === "Aprovado") || encontrados[0] || null;
    return aprovado;
  } catch { return null; }
}

function userSelectRow(actionId) {
  const select = new UserSelectMenuBuilder()
    .setCustomId(actionId)
    .setPlaceholder("Selecione o Mapper(a)")
    .setMinValues(1).setMaxValues(1);
  return new ActionRowBuilder().addComponents(select);
}

// ================= AVISO =================
async function abrirAviso(interaction) {
  if (!checarPermissao(interaction)) return;
  await interaction.reply({
    content: "👤 Selecione o Mapper(a) que receberá o aviso:",
    components: [userSelectRow("adv:aviso:user")],
    flags: MessageFlags.Ephemeral,
  });
}

async function avisoSelecionouUsuario(interaction) {
  const userId = interaction.values[0];
  const { avisos } = await contarAtivas(userId);
  if (avisos >= 2) {
    return interaction.update({
      content: "⚠️ Este usuário já atingiu **2/2 avisos**. O próximo passo é aplicar uma **advertência**.",
      components: [],
    });
  }
  const proximo = avisos + 1;
  const opcoes = [];
  if (proximo === 1) opcoes.push({ label: "1/2 — Primeiro aviso", value: "1" });
  if (proximo <= 2)  opcoes.push({ label: "2/2 — Segundo aviso", value: "2" });

  const row = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`adv:aviso:nivel:${userId}`)
      .setPlaceholder("Escolha o nível do aviso")
      .addOptions(opcoes.filter(o => Number(o.value) >= proximo))
  );

  await interaction.update({
    content: `👤 Usuário: <@${userId}>\n📊 Avisos atuais: **${avisos}/2**\n\nEscolha o nível:`,
    components: [row],
  });
}

async function avisoSelecionouNivel(interaction) {
  const [, , , userId] = interaction.customId.split(":");
  const nivel = Number(interaction.values[0]);

  const row = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`adv:aviso:motivo:${userId}:${nivel}`)
      .setPlaceholder("Selecione o motivo do aviso")
      .addOptions(MOTIVOS_AVISO.map((m, i) => ({
        label: m.slice(0, 90), value: String(i),
      })))
  );

  await interaction.update({
    content: `👤 Usuário: <@${userId}>\n⚠️ Nível: **${nivel}/2**\n\nSelecione o motivo:`,
    components: [row],
  });
}

async function avisoAplicarMotivo(interaction) {
  const [, , , userId, nivelStr] = interaction.customId.split(":");
  const nivel = Number(nivelStr);
  const motivo = MOTIVOS_AVISO[Number(interaction.values[0])] || "Motivo não informado";

  const info = await obterInfoUsuario(userId);
  const nick = info?.nick || "-";
  const rg   = info?.rg || "-";

  await criarRegistro({
    discordId: userId, nick, rg,
    tipo: "aviso", nivel, motivo,
    aplicadoPorId: interaction.user.id,
    aplicadoPorTag: interaction.user.tag,
  });

  // DM
  try {
    const user = await interaction.client.users.fetch(userId);
    const dm = await user.createDM();
    const emb = new EmbedBuilder()
      .setColor(COR)
      .setTitle("⚠️ Aviso • Equipe Mappers")
      .setDescription([
        `Olá, **${nick}**.`,
        "",
        "Você recebeu um **aviso** da Equipe Mappers em razão de uma conduta que não está de acordo com os padrões e regras do setor.",
        "",
        `📋 **Motivo:** ${motivo}`,
        "",
        "Este aviso tem como objetivo orientar e chamar sua atenção para que a situação não volte a ocorrer. Esperamos seu comprometimento e colaboração para manter a qualidade, organização e profissionalismo da equipe.",
        "",
        `⚠️ **${nivel}/2**`,
      ].join("\n"))
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" });
    await dm.send({ embeds: [emb] });
  } catch { /* usuário com DM fechada */ }

  await interaction.update({
    content: `✅ Aviso **${nivel}/2** aplicado a <@${userId}>.\n📋 Motivo: ${motivo}`,
    components: [],
  });
}

// ================= ADVERTÊNCIA =================
async function abrirAdvertencia(interaction) {
  if (!checarPermissao(interaction)) return;
  await interaction.reply({
    content: "👤 Selecione o Mapper(a) que receberá a advertência:",
    components: [userSelectRow("adv:adv:user")],
    flags: MessageFlags.Ephemeral,
  });
}

async function advSelecionouUsuario(interaction) {
  const userId = interaction.values[0];
  const modal = new ModalBuilder()
    .setCustomId(`adv:adv:motivo:${userId}`)
    .setTitle("⛔ Advertência • Motivo");
  const input = new TextInputBuilder()
    .setCustomId("motivo").setLabel("Motivo da advertência")
    .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000);
  modal.addComponents(new ActionRowBuilder().addComponents(input));
  await interaction.showModal(modal);
}

async function advSubmitMotivo(interaction) {
  const [, , , userId] = interaction.customId.split(":");
  const motivo = interaction.fields.getTextInputValue("motivo").trim();

  const { advertencias } = await contarAtivas(userId);
  if (advertencias >= 3) {
    return interaction.reply({
      content: "⚠️ Este usuário já está em **3/3 advertências**. Utilize `/removercadastro` para removê-lo.",
      flags: MessageFlags.Ephemeral,
    });
  }
  const proximo = advertencias + 1;
  modalPendente.set(interaction.id, { userId, motivo, ts: Date.now() });

  const opcoes = [];
  for (let n = proximo; n <= 3; n++) opcoes.push({ label: `${n}/3`, value: String(n) });

  const row = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`adv:adv:nivel:${interaction.id}`)
      .setPlaceholder("Escolha o nível da advertência")
      .addOptions(opcoes)
  );

  await interaction.reply({
    content: `👤 Usuário: <@${userId}>\n⛔ Advertências atuais: **${advertencias}/3**\n📋 Motivo: ${motivo}\n\nEscolha o nível:`,
    components: [row],
    flags: MessageFlags.Ephemeral,
  });
}

async function advAplicarNivel(interaction) {
  const [, , , chave] = interaction.customId.split(":");
  const ctx = modalPendente.get(chave);
  if (!ctx) {
    return interaction.update({ content: "⌛ Sessão expirada. Recomece o processo.", components: [] });
  }
  modalPendente.delete(chave);
  const nivel = Number(interaction.values[0]);
  const { userId, motivo } = ctx;

  const info = await obterInfoUsuario(userId);
  const nick = info?.nick || "-";
  const rg   = info?.rg || "-";

  await criarRegistro({
    discordId: userId, nick, rg,
    tipo: "advertencia", nivel, motivo,
    aplicadoPorId: interaction.user.id,
    aplicadoPorTag: interaction.user.tag,
  });

  // DM ao usuário
  try {
    const user = await interaction.client.users.fetch(userId);
    const dm = await user.createDM();
    const emb = new EmbedBuilder()
      .setColor(COR_ERRO)
      .setTitle("⛔ Advertência • Equipe Mappers")
      .setDescription([
        `Olá, **${nick}**.`,
        "",
        "Após análise da equipe, foi aplicada uma **advertência** em seu histórico devido à seguinte ocorrência:",
        "",
        `📋 **Motivo:** ${motivo}`,
        "",
        "Solicitamos que a situação seja corrigida imediatamente e que as normas do Setor Mappers sejam cumpridas.",
        "",
        "⚠️ **Atenção:** Caso novos erros sejam cometidos ou o mesmo erro volte a ocorrer, uma nova advertência será aplicada. Ao atingir o limite de **3/3 advertências**, você será removido(a) do Setor Mappers imediatamente, sem aviso prévio, conforme as normas internas.",
        "",
        "Contamos com sua colaboração para que não haja novas ocorrências.",
      ].join("\n"))
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" });
    await dm.send({ embeds: [emb] });
  } catch { /* ignore */ }

  // Publica no canal de log
  try {
    const canal = await interaction.client.channels.fetch(CANAIS.ADVERTENCIAS_LOG).catch(() => null);
    if (canal?.isTextBased?.()) {
      const emb = new EmbedBuilder()
        .setColor(COR_ERRO)
        .setTitle("🚨 Advertências • Setor Mappers")
        .setDescription([
          `⚠️ Informamos que o(a) **Mapper(a) ${nick}** (<@${userId}>) recebeu uma **advertência** por descumprimento das normas do setor.`,
          "",
          `📋 **Motivo:** ${motivo}`,
          "",
          `📊 **Quantidade de Advertências:** ${nivel}/3`,
          "",
          "Pedimos a todos que mantenham o compromisso com as regras e os padrões de qualidade do Setor Mappers, contribuindo para um ambiente organizado e profissional.",
        ].join("\n"))
        .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
        .setTimestamp(new Date());
      await canal.send({ embeds: [emb] });
    }
  } catch (e) { console.warn("[BOT HZ] Log de advertência falhou:", e.message); }

  await interaction.update({
    content: `✅ Advertência **${nivel}/3** aplicada a <@${userId}>.`,
    components: [],
  });

  // Se atingiu 3/3 -> remoção automática
  if (nivel >= 3) {
    await removerCadastroAutomatico(interaction, userId, motivo, info).catch(err => {
      console.error("[BOT HZ] Remoção automática falhou:", err);
    });
  }
}

async function removerCadastroAutomatico(interaction, userId, motivo, info) {
  const guild = interaction.guild;
  const nick = info?.nick || "-";
  const cadastroCodigo = info?.codigo;
  const servidor = info?.servidor;

  // Remove cargo/apelido/kick
  try {
    const membro = await guild.members.fetch(userId).catch(() => null);
    if (membro) {
      const cfg = servidor ? servidoresCfg[servidor] : null;
      const cargoId = cfg?.cargos?.[info?.cargoNome];
      if (cargoId && membro.roles.cache.has(cargoId)) {
        await membro.roles.remove(cargoId, "Remoção automática por 3/3 advertências").catch(() => {});
      }
      const TAGS = require("../config/tags");
      const tag = servidor ? TAGS[servidor] : null;
      if (tag && membro.roles.cache.has(tag)) {
        await membro.roles.remove(tag, "Remoção automática por 3/3 advertências").catch(() => {});
      }
      if (membro.manageable && membro.nickname) {
        await membro.setNickname(null, "Remoção automática por 3/3 advertências").catch(() => {});
      }
      if (membro.kickable) {
        await membro.kick(`3/3 advertências • ${motivo}`).catch(() => {});
      }
    }
  } catch {}

  // Remove do banco
  if (cadastroCodigo) {
    try { await removerCadastro(cadastroCodigo); } catch {}
  }

  // Envia comando no canal de #informativos: /Mapper RG 0 (remover)
  try {
    const rg = info?.rg || "-";
    const canalInf = await interaction.client.channels
      .fetch(CANAIS.INFORMATIVOS).catch(() => null);
    if (canalInf?.isTextBased?.()) {
      await canalInf.send({
        content: [
          "🚫 **Remoção automática por 3/3 advertências**",
          `👤 Mapper(a): **${nick}** (<@${userId}>)`,
          `🆔 RG: **${rg}**`,
          cadastroCodigo ? `📋 Cadastro: #${cadastroCodigo}` : "",
          "",
          "Comando in-game para remoção:",
          `\`/Mapper ${rg} 0\``,
        ].filter(Boolean).join("\n"),
      });
    }
    const canalLog = await interaction.client.channels
      .fetch(CANAIS.ADVERTENCIAS_LOG).catch(() => null);
    if (canalLog?.isTextBased?.() && canalLog.id !== canalInf?.id) {
      await canalLog.send({
        content: `🚫 Remoção 3/3 aplicada a **${nick}** (RG ${rg}) — comando \`/Mapper ${rg} 0\` enviado em <#${CANAIS.INFORMATIVOS}>.`,
      });
    }
  } catch (e) { console.warn("[ADV] comando remover:", e.message); }
}

// ================= REMOVER =================
async function abrirRemover(interaction) {
  if (!checarPermissao(interaction)) return;
  await interaction.reply({
    content: "👤 Selecione o Mapper(a) para remover a última advertência/aviso:",
    components: [userSelectRow("adv:remover:user")],
    flags: MessageFlags.Ephemeral,
  });
}

async function removerAplicar(interaction) {
  const userId = interaction.values[0];
  const removido = await removerUltima(userId, interaction.user.id);
  if (!removido) {
    return interaction.update({
      content: `ℹ️ <@${userId}> não possui advertências/avisos ativos.`,
      components: [],
    });
  }
  const label = removido.tipo === "aviso"
    ? `aviso ${removido.nivel}/2`
    : `advertência ${removido.nivel}/3`;
  await interaction.update({
    content: `✅ Removida a última ${label} de <@${userId}>.`,
    components: [],
  });
}

// ================= Roteamento =================
async function botao(interaction) {
  const id = interaction.customId;
  if (id === "adv:aviso")       return abrirAviso(interaction);
  if (id === "adv:advertencia") return abrirAdvertencia(interaction);
  if (id === "adv:remover")     return abrirRemover(interaction);
}

async function userSelect(interaction) {
  const id = interaction.customId;
  if (id === "adv:aviso:user")   return avisoSelecionouUsuario(interaction);
  if (id === "adv:adv:user")     return advSelecionouUsuario(interaction);
  if (id === "adv:remover:user") return removerAplicar(interaction);
}

async function stringSelect(interaction) {
  const id = interaction.customId;
  if (id.startsWith("adv:aviso:nivel:"))  return avisoSelecionouNivel(interaction);
  if (id.startsWith("adv:aviso:motivo:")) return avisoAplicarMotivo(interaction);
  if (id.startsWith("adv:adv:nivel:"))    return advAplicarNivel(interaction);
}

async function modal(interaction) {
  const id = interaction.customId;
  if (id.startsWith("adv:adv:motivo:")) return advSubmitMotivo(interaction);
}

module.exports = { garantirPainel, botao, userSelect, stringSelect, modal };
