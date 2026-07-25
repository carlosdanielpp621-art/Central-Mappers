/**
 * Painel de verificação de mapeamento (família VIP).
 *
 * Botão "Verificar" abre modal com Servidor, ID da casa e data de vencimento
 * da família VIP (dd/mm/aaaa). O bot consulta o banco:
 *   - Se a casa já tem 2 mapeamentos com VIP vigente -> BLOQUEADO.
 *   - Se tem < 2 mapeamentos com VIP vigente -> LIBERADO e registra este.
 *   - Se todos os registros anteriores estão vencidos -> LIBERADO (nova janela).
 */
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags,
} = require("discord.js");
const CANAIS = require("../config/canais");
const { registrosAtivos, registrar } = require("../database/verificacao");

const COR = 0x1E90FF;
const COR_OK = 0x2ECC71;
const COR_ERRO = 0xE74C3C;

const SERVIDORES_VALIDOS = ["Servidor 1", "Servidor 4"];

function construirPainel() {
  const embed = new EmbedBuilder()
    .setColor(COR)
    .setTitle("🏠 Painel de Gerenciamento de Mapeamentos")
    .setDescription([
      "📋 Ao clicar no botão **Verificar**, preencha corretamente as informações da residência para consultar se o mapeamento está **liberado**.",
      "",
      "⚠️ Somente realize o mapeamento **após a confirmação de liberação**. Caso um mapeamento seja realizado em uma residência não liberada, poderão ser aplicadas medidas disciplinares, como **aviso** ou **advertência**, de acordo com a gravidade da ocorrência, a quantidade de infrações e o histórico do Mapper(a).",
      "",
      "✅ Antes de iniciar qualquer mapeamento, utilize sempre a ferramenta de verificação para evitar ocorrências desnecessárias.",
    ].join("\n"))
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("verif:abrir").setLabel("Verificar").setStyle(ButtonStyle.Primary).setEmoji("🔍"),
  );
  return { embeds: [embed], components: [row] };
}

async function garantirPainel(client) {
  try {
    const canal = await client.channels.fetch(CANAIS.VERIFICAR_MAPEAMENTO).catch(() => null);
    if (!canal || !canal.isTextBased?.()) return;
    const mensagens = await canal.messages.fetch({ limit: 30 }).catch(() => null);
    const ja = mensagens?.find(m =>
      m.author?.id === client.user.id &&
      m.components?.some(r => r.components?.some(c => c.customId === "verif:abrir"))
    );
    if (ja) return;
    await canal.send(construirPainel());
    console.log(`✅ Painel de verificação publicado em #${canal.name}.`);
  } catch (err) {
    console.error("❌ Falha ao publicar painel de verificação:", err);
  }
}

async function abrirModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("verif:modal")
    .setTitle("🔍 Verificar Mapeamento");
  const servidor = new TextInputBuilder()
    .setCustomId("servidor").setLabel("Servidor (Servidor 1 ou Servidor 4)")
    .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(20)
    .setPlaceholder("Servidor 1");
  const casa = new TextInputBuilder()
    .setCustomId("casa").setLabel("ID da casa")
    .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(30);
  const vip = new TextInputBuilder()
    .setCustomId("vip").setLabel("Família VIP — vencimento (dd/mm/aaaa)")
    .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(10)
    .setPlaceholder("30/04/2026");
  modal.addComponents(
    new ActionRowBuilder().addComponents(servidor),
    new ActionRowBuilder().addComponents(casa),
    new ActionRowBuilder().addComponents(vip),
  );
  await interaction.showModal(modal);
}

function parseDataBR(str) {
  const m = String(str || "").trim().match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
  if (!m) return null;
  let [, d, mo, y] = m;
  d = Number(d); mo = Number(mo); y = Number(y);
  if (y < 100) y += 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (isNaN(dt.getTime())) return null;
  return dt;
}

async function submitModal(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  let servidor = interaction.fields.getTextInputValue("servidor").trim();
  const casa   = interaction.fields.getTextInputValue("casa").trim();
  const vipRaw = interaction.fields.getTextInputValue("vip").trim();

  // Normaliza servidor
  const m = servidor.match(/([14])/);
  if (m) servidor = `Servidor ${m[1]}`;
  if (!SERVIDORES_VALIDOS.includes(servidor)) {
    return interaction.editReply("❌ Servidor inválido. Use **Servidor 1** ou **Servidor 4**.");
  }

  const dt = parseDataBR(vipRaw);
  if (!dt) {
    return interaction.editReply("❌ Data inválida. Use o formato **dd/mm/aaaa** (ex.: 30/04/2026).");
  }
  const vipISO = dt.toISOString().slice(0, 10);
  const hoje = new Date(); hoje.setUTCHours(0, 0, 0, 0);
  if (dt < hoje) {
    return interaction.editReply("❌ A data do VIP já venceu. Renove a família antes de solicitar.");
  }

  try {
    const ativos = await registrosAtivos(servidor, casa);
    if (ativos.length >= 2) {
      const emb = new EmbedBuilder()
        .setColor(COR_ERRO)
        .setTitle("⛔ Mapeamento BLOQUEADO")
        .setDescription([
          `🏠 Casa **${casa}** no **${servidor}** já possui **2 mapeamentos** registrados.`,
          `⏳ Aguarde o vencimento do VIP para liberar novos mapeamentos.`,
          `📅 Próximo vencimento: **${new Date(ativos[0].vip_expira_em).toLocaleDateString("pt-BR", { timeZone: "UTC" })}**.`,
        ].join("\n"))
        .setFooter({ text: "Horizonte Roleplay • Central Mappers" });
      return interaction.editReply({ embeds: [emb] });
    }

    await registrar({
      servidor, casaId: casa, vipExpiraEm: vipISO,
      porId: interaction.user.id, porTag: interaction.user.tag,
    });

    const emb = new EmbedBuilder()
      .setColor(COR_OK)
      .setTitle("✅ Mapeamento LIBERADO")
      .setDescription([
        `🏠 Casa **${casa}** no **${servidor}** está **liberada** para mapeamento.`,
        `📊 Registros ativos após liberação: **${ativos.length + 1}/2**.`,
        `📅 VIP válido até: **${dt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}**.`,
      ].join("\n"))
      .setFooter({ text: "Horizonte Roleplay • Central Mappers" });
    return interaction.editReply({ embeds: [emb] });
  } catch (err) {
    console.error("[BOT HZ] verificarMapeamento:", err);
    return interaction.editReply(`❌ Erro ao verificar: \`${err.message}\``);
  }
}

module.exports = { garantirPainel, abrirModal, submitModal };
