const { EmbedBuilder } = require("discord.js");
const { listarCadastrosAprovados } = require("../database/db");
const { HORA_BOM_DIA, HORA_BOA_NOITE } = require("../config/mapeamento");
const { enviarPainelDesempenho } = require("./desempenhoSemanal");

/**
 * Agendador simples (sem dependências externas):
 * - Verifica a cada 60s a hora local em America/Sao_Paulo.
 * - 06:00 → "bom dia" (com painel) + segunda-feira dispara painel de desempenho.
 * - 23:00 → "boa noite" (com painel).
 * - Antes de enviar, apaga as mensagens anteriores do bot no PV do usuário
 *   para manter o histórico limpo.
 */

const enviados = new Set();

function agoraSaoPaulo() {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short",
  }).formatToParts(new Date());
  const get = (t) => fmt.find(p => p.type === t)?.value;
  return {
    dia: `${get("year")}-${get("month")}-${get("day")}`,
    hora: Number(get("hour")),
    minuto: Number(get("minute")),
    diaSemana: get("weekday"), // "Mon","Tue"...
  };
}

async function limparDMsAntigasDoBot(client, user) {
  try {
    const dm = await user.createDM().catch(() => null);
    if (!dm) return;
    const msgs = await dm.messages.fetch({ limit: 50 }).catch(() => null);
    if (!msgs) return;
    for (const m of msgs.values()) {
      if (m.author?.id === client.user.id) {
        await m.delete().catch(() => {});
      }
    }
  } catch {}
}

function embedBomDia(cadastro) {
  const link = cadastro.canalId ? `<#${cadastro.canalId}>` : "seu cartão";
  return new EmbedBuilder()
    .setColor(0xFFA500)
    .setTitle("☀️ Bom dia, Mapper!")
    .setDescription(
      `Olá <@${cadastro.discordId}>, tenha um ótimo dia hoje — hoje é o dia de realizar bastante **Mapeamento**.\n\n` +
      `Todos os mapeamentos que realizar não se esqueça de registrar no seu cartão (${link}).\n\n` +
      `Caso precise de alguma coisa estamos à disposição — entre em contato diretamente com o responsável por auxiliar.`
    )
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
    .setTimestamp(new Date());
}

function embedBoaNoite(cadastro) {
  return new EmbedBuilder()
    .setColor(0x2C3E50)
    .setTitle("🌙 Boa noite, Mapper!")
    .setDescription(
      `Olá <@${cadastro.discordId}>, tenha uma ótima noite e uma boa madrugada.\n\n` +
      `A direção do setor **MAP** agradece por estar presente hoje nas atividades do setor. Amanhã é um novo dia.`
    )
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" })
    .setTimestamp(new Date());
}

async function enviarBomDia(client, cadastro) {
  try {
    const user = await client.users.fetch(cadastro.discordId).catch(() => null);
    if (!user) return;
    await limparDMsAntigasDoBot(client, user);
    await user.send({ embeds: [embedBomDia(cadastro)] });
  } catch {}
}

async function enviarBoaNoite(client, cadastro) {
  try {
    const user = await client.users.fetch(cadastro.discordId).catch(() => null);
    if (!user) return;
    await limparDMsAntigasDoBot(client, user);
    await user.send({ embeds: [embedBoaNoite(cadastro)] });
  } catch {}
}

async function tick(client) {
  const { dia, hora, minuto, diaSemana } = agoraSaoPaulo();
  if (minuto !== 0) return;
  const chave = `${dia}:${hora}`;
  if (enviados.has(chave)) return;

  if (hora === HORA_BOM_DIA || hora === HORA_BOA_NOITE) {
    enviados.add(chave);
    if (enviados.size > 200) {
      for (const k of enviados) if (!k.startsWith(dia)) enviados.delete(k);
    }

    // Painel semanal de desempenho na segunda 06:00
    if (hora === HORA_BOM_DIA && diaSemana === "Mon") {
      await enviarPainelDesempenho(client).catch(() => {});
    }

    const cadastros = await listarCadastrosAprovados().catch(() => []);
    for (const c of cadastros) {
      if (hora === HORA_BOM_DIA) await enviarBomDia(client, c);
      else                       await enviarBoaNoite(client, c);
    }
    console.log(`[BOT HZ] Mensagens automáticas enviadas (${hora}h) para ${cadastros.length} mapper(s).`);
  }
}

function iniciarScheduler(client) {
  console.log("[BOT HZ] ⏰ Scheduler ativado (06:00 e 23:00 America/Sao_Paulo).");
  setInterval(() => tick(client).catch(() => {}), 60_000);
}

module.exports = { iniciarScheduler };
