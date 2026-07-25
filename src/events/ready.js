const { Events, ActivityType } = require("discord.js");
const { deployCommands } = require("../deploy-commands");
const { iniciarScheduler } = require("../handlers/scheduler");
const { construirPainelLiberar } = require("../handlers/mapeamentoLiberado");
const { MAPEAMENTO_LIBERAR } = require("../config/canais");
const { iniciarSiteWatcher } = require("../handlers/siteWatcher");
const { enviarPainelDesempenho } = require("../handlers/desempenhoSemanal");
const { aplicarTagsExistentes } = require("../handlers/backfillTags");
const advertencias = require("../handlers/advertencias");
const verificarMapeamento = require("../handlers/verificarMapeamento");
const antiRaid = require("../handlers/seguranca/antiRaid");
const antiNuke = require("../handlers/seguranca/antiNuke");

async function garantirPainelMapeamento(client) {
  try {
    if (!MAPEAMENTO_LIBERAR) return;
    const canal = await client.channels.fetch(MAPEAMENTO_LIBERAR).catch(() => null);
    if (!canal || !canal.isTextBased?.()) {
      console.warn("⚠️ Canal MAPEAMENTO_LIBERAR não encontrado ou inválido.");
      return;
    }

    const mensagens = await canal.messages.fetch({ limit: 50 }).catch(() => null);
    const jaExiste = mensagens?.find((m) =>
      m.author?.id === client.user.id &&
      m.components?.some((row) =>
        row.components?.some((c) => c.customId === "mapLib:liberar"),
      ),
    );

    if (jaExiste) {
      console.log(`ℹ️ Painel de mapeamento já presente em #${canal.name}.`);
      return;
    }

    const painel = construirPainelLiberar();
    await canal.send(painel);
    console.log(`✅ Painel de mapeamento publicado em #${canal.name}.`);
  } catch (err) {
    console.error("❌ Falha ao publicar painel de mapeamento:", err);
  }
}

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`\n✅ [BOT HZ] Online como ${client.user.tag}`);
    console.log(`   Servidores: ${client.guilds.cache.size}`);

    await deployCommands();

    client.user.setPresence({
      activities: [{ name: "Horizonte Roleplay • /painelcadastro", type: ActivityType.Watching }],
      status: "online",
    });

    await garantirPainelMapeamento(client);
    await advertencias.garantirPainel(client);
    await verificarMapeamento.garantirPainel(client);

    iniciarScheduler(client);
    iniciarSiteWatcher(client);

    // Painel de desempenho semanal enviado assim que o bot fica online.
    enviarPainelDesempenho(client).catch(() => {});

    // Backfill de tags dos servidores (Servidor 1 / Servidor 4).
    aplicarTagsExistentes(client).catch(() => {});

    // 🛡️ Sistema de Segurança (Anti-Raid / Anti-Nuke)
    antiRaid.iniciar(client);
    antiNuke.iniciar(client);
  },
};
