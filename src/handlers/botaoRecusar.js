const { buscarPorId, atualizarCadastro } = require("../database/db");
const { construirEmbedRelatorio, botoesRelatorio } = require("../components/embedRelatorio");
const { atualizarPainelRegistros } = require("./painelRegistros");
const { PermissionFlagsBits } = require("discord.js");

module.exports = async function botaoRecusar(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
    return interaction.reply({ content: "❌ Você não tem permissão para recusar cadastros.", ephemeral: true });
  }

  const id = Number(interaction.customId.split(":")[1]);
  const cadastro = await buscarPorId(id).catch(() => null);
  if (!cadastro) return interaction.reply({ content: "❌ Cadastro não encontrado.", ephemeral: true });
  if (cadastro.status !== "Pendente") {
    return interaction.reply({ content: `⚠️ Este cadastro já foi **${cadastro.status}**.`, ephemeral: true });
  }

  await interaction.deferUpdate();
  const atualizado = await atualizarCadastro(id, { status: "Recusado", responsavelId: interaction.user.id });

  const embed = construirEmbedRelatorio(atualizado);
  const linha = botoesRelatorio(id, { desabilitar: true });
  await interaction.editReply({ embeds: [embed], components: [linha] });
  atualizarPainelRegistros(interaction.client).catch(() => {});

  try {
    const membro = await interaction.guild.members.fetch(cadastro.discordId);
    await membro.send(`❌ Seu cadastro **#${cadastro.codigo}** em **${cadastro.servidor}** foi **RECUSADO** por ${interaction.user}.`).catch(() => {});
  } catch {}
};
