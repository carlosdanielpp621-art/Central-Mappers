const { Events } = require("discord.js");
const botaoRegistrar = require("../handlers/botaoRegistrar");
const cartaoCopiar = require("../handlers/cartaoCopiar");
const modalCadastro = require("../handlers/modalCadastro");
const botaoAceitar = require("../handlers/botaoAceitar");
const botaoRecusar = require("../handlers/botaoRecusar");
const {
  handleSelectServidor, handleSelectCargo, handleSelectOrg,
} = require("../handlers/selectsCadastro");
const ausenciaFlow = require("../handlers/ausencia");
const painelFlow = require("../handlers/painel");
const msFlow = require("../handlers/ms");
const mshzCmd = require("../commands/mshz");
const removerCadastroCmd = require("../commands/removercadastro");
const mspvFlow = require("../handlers/mspv");
const dmFlow = require("../handlers/dm");
const mapLibFlow = require("../handlers/mapeamentoLiberado");
const advertenciasFlow = require("../handlers/advertencias");
const verificarMapFlow = require("../handlers/verificarMapeamento");
const modsCmd = require("../commands/mods");

const handledInteractions = new Map();
const INTERACTION_TTL_MS = 10_000;

function isDuplicateInteraction(interaction) {
  const now = Date.now();
  for (const [id, timestamp] of handledInteractions.entries()) {
    if (now - timestamp > INTERACTION_TTL_MS) handledInteractions.delete(id);
  }
  const lastSeen = handledInteractions.get(interaction.id);
  if (lastSeen && now - lastSeen < INTERACTION_TTL_MS) return true;
  handledInteractions.set(interaction.id, now);
  return false;
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    if (isDuplicateInteraction(interaction)) return;

    try {
      // Slash commands
      if (interaction.isChatInputCommand()) {
        const cmd = interaction.client.commands.get(interaction.commandName);
        if (!cmd) return;
        return await cmd.execute(interaction);
      }

      // Botões
      if (interaction.isButton()) {
        const id = interaction.customId;
        if (id === "btn_registrar") return await botaoRegistrar(interaction);
        if (id === "cartao:copiar") return await cartaoCopiar(interaction);
        if (id.startsWith("btn_aceitar:")) return await botaoAceitar(interaction);
        if (id.startsWith("btn_recusar:")) return await botaoRecusar(interaction);
        if (id === "ausencia:solicitar") return await ausenciaFlow.abrirModal(interaction);
        if (id.startsWith("ausencia:aceitar:") || id.startsWith("ausencia:recusar:"))
          return await ausenciaFlow.botao(interaction);
        if (id.startsWith("painel:acao:")) return await painelFlow.botaoAcao(interaction);
        if (id.startsWith("painel:modo:")) return await painelFlow.botaoModo(interaction);
        if (id.startsWith("mshz:ok:")) {
          return await interaction.reply({
            content: `✅ ${interaction.user} confirmou a leitura da comunicação.`,
            ephemeral: true,
          });
        }
        if (id.startsWith("rc:ok:")) return await removerCadastroCmd.confirmar(interaction);
        if (id.startsWith("rc:no:")) return await removerCadastroCmd.cancelar(interaction);
        if (id.startsWith("dm:reply:")) return await dmFlow.abrirModalResposta(interaction);
        if (id === "mapLib:liberar") return await mapLibFlow.abrirModalLiberar(interaction);
        if (id.startsWith("mapLib:assumir:")) return await mapLibFlow.botaoAssumir(interaction);
        if (id.startsWith("adv:")) return await advertenciasFlow.botao(interaction);
        if (id === "verif:abrir") return await verificarMapFlow.abrirModal(interaction);
      }

      // User select menus
      if (interaction.isUserSelectMenu?.()) {
        const id = interaction.customId;
        if (id.startsWith("adv:")) return await advertenciasFlow.userSelect(interaction);
      }

      // Select menus
      if (interaction.isStringSelectMenu()) {
        const id = interaction.customId;
        if (id === "select_servidor") return await handleSelectServidor(interaction);
        if (id.startsWith("select_cargo:")) return await handleSelectCargo(interaction);
        if (id.startsWith("select_org:")) return await handleSelectOrg(interaction);
        if (id === "ms:select") return await msFlow.submitSelect(interaction);
        if (id.startsWith("adv:")) return await advertenciasFlow.stringSelect(interaction);
      }

      // Modal submit
      if (interaction.isModalSubmit()) {
        const id = interaction.customId;
        if (id.startsWith("modal_cadastro:")) return await modalCadastro(interaction);
        if (id === "ausencia:modal") return await ausenciaFlow.submitAusencia(interaction);
        if (id.startsWith("painel:modal:")) return await painelFlow.submitModal(interaction);
        if (id === "ms:modal") return await msFlow.submitModal(interaction);
        if (id.startsWith("mshz:modal:")) return await mshzCmd.submitModal(interaction);
        if (id === "mspv:modal") return await mspvFlow.submitModal(interaction);
        if (id.startsWith("dm:replyModal:")) return await dmFlow.submitModalResposta(interaction);
        if (id === "mapLib:modal") return await mapLibFlow.submitModalLiberar(interaction);
        if (id.startsWith("adv:")) return await advertenciasFlow.modal(interaction);
        if (id === "verif:modal") return await verificarMapFlow.submitModal(interaction);
        if (id.startsWith("mods:modal:")) return await modsCmd.submitModal(interaction);
      }
    } catch (err) {
      console.error("[BOT HZ] interactionCreate error:", err);
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `❌ Erro inesperado: \`${err.message}\``, ephemeral: true }).catch(() => {});
      }
    }
  },
};
