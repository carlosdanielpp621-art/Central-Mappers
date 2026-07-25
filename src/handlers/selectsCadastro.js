const { selectCargo, selectOrg, construirModal } = require("../components/modalRegistro");
const { fecharPainelRegistro } = require("./registroFlow");

async function handleSelectServidor(interaction) {
  const servidor = interaction.values[0];
  await interaction.update({
    content: `🌐 Servidor: **${servidor}**\n\n🏅 **Etapa 2/4** — Selecione o **Cargo**:`,
    components: [selectCargo(servidor)],
  });
}

async function handleSelectCargo(interaction) {
  const [, servidor] = interaction.customId.split(":");
  const cargo = interaction.values[0];
  await interaction.update({
    content: `🌐 Servidor: **${servidor}**\n🏅 Cargo: **${cargo}**\n\n🛡️ **Etapa 3/4** — Selecione **ORG / CORP**:`,
    components: [selectOrg(servidor, cargo)],
  });
}

async function handleSelectOrg(interaction) {
  const [, servidor, cargo] = interaction.customId.split(":");
  const org = interaction.values[0];
  await interaction.showModal(construirModal(servidor, cargo, org));
  await fecharPainelRegistro(interaction, interaction.user.id);
}

module.exports = { handleSelectServidor, handleSelectCargo, handleSelectOrg };
