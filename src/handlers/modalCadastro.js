const { MessageFlags } = require("discord.js");
const { criarCadastro, jaExisteCadastro } = require("../database/db");
const { atualizarPainelRegistros } = require("./painelRegistros");
const { construirEmbedRelatorio, botoesRelatorio } = require("../components/embedRelatorio");
const { limparRegistroAtivo, fecharPainelRegistro } = require("./registroFlow");
const CANAIS = require("../config/canais");

/**
 * Submit do modal de cadastro.
 *
 * CORREÇÃO IMPORTANTE:
 *  - Fazemos `deferReply` IMEDIATAMENTE (antes de qualquer chamada ao banco).
 *    Isso evita o erro "Unknown interaction / This interaction failed" que
 *    aparecia no PRIMEIRO envio quando o Supabase respondia acima do limite
 *    de 3 segundos do Discord. Com o defer, temos 15 min para responder.
 *  - Todo o resto do fluxo usa `editReply` / `followUp`.
 */
module.exports = async function modalCadastro(interaction) {
  // ⏱ Confirma o modal ANTES de qualquer operação que possa demorar.
  //    Sem isso, o Discord invalida a interação em 3s e o usuário vê erro.
  try {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    }
  } catch (e) {
    console.error("[BOT HZ] Falha ao fazer deferReply do modal:", e);
    return;
  }

  const [, servidor, cargo, org] = interaction.customId.split(":");

  const nick   = interaction.fields.getTextInputValue("nick").trim();
  const rg     = interaction.fields.getTextInputValue("rg").trim();
  const numero = interaction.fields.getTextInputValue("numero").trim();
  const idade  = interaction.fields.getTextInputValue("idade").trim();
  const level  = interaction.fields.getTextInputValue("level").trim();

  // ✅ Anti-duplicação — um usuário só pode ter 1 cadastro por servidor
  try {
    const dup = await jaExisteCadastro({ discordId: interaction.user.id, servidor, nick, rg });
    if (dup) {
      const msg = dup.motivo === "discord_servidor"
        ? `⚠️ Você já possui um cadastro em **${servidor}** (Cadastro **#${dup.cadastro.codigo}** — status: **${dup.cadastro.status || "existente"}**).`
        : `⚠️ Já existe um cadastro em **${servidor}** com o Nick **${nick}** e RG **${rg}**.`;
      await fecharPainelRegistro(interaction, interaction.user.id).catch(() => {});
      limparRegistroAtivo(interaction.user.id);
      return interaction.editReply({ content: msg });
    }
  } catch (err) {
    console.error("[BOT HZ] Erro ao checar duplicidade:", err);
    return interaction.editReply({ content: `❌ Erro ao validar cadastro: \`${err.message}\`` });
  }

  let cadastro;
  try {
    cadastro = await criarCadastro({
      servidor, nick, rg,
      cargoNome: cargo,
      discordId: interaction.user.id,
      discordTag: interaction.user.tag,
      numero, idade, level, org,
    });
  } catch (err) {
    if (String(err.message || "").includes("duplicate key") || err.code === "23505") {
      await fecharPainelRegistro(interaction, interaction.user.id).catch(() => {});
      limparRegistroAtivo(interaction.user.id);
      return interaction.editReply({
        content: "⚠️ Você já possui um cadastro com essas informações. Não é possível duplicar.",
      });
    }
    console.error("[BOT HZ] Erro ao criar cadastro:", err);
    return interaction.editReply({ content: `❌ Erro ao salvar cadastro: \`${err.message}\`` });
  }

  await fecharPainelRegistro(interaction, interaction.user.id).catch(() => {});
  limparRegistroAtivo(interaction.user.id);

  const canalId = CANAIS.RELATORIOS;
  const canal   = canalId ? interaction.guild.channels.cache.get(canalId) : null;

  if (!canal) {
    return interaction.editReply({
      content: "✅ Cadastro salvo, mas o canal de relatórios não foi encontrado. Avise a administração.",
    });
  }

  const embed = construirEmbedRelatorio(cadastro);
  const linha = botoesRelatorio(cadastro.codigo);

  await canal.send({
    content: `📨 Novo cadastro recebido — #${cadastro.codigo}`,
    embeds: [embed],
    components: [linha],
  }).catch(err => console.error("[BOT HZ] Erro publicando relatório:", err));

  atualizarPainelRegistros(interaction.client).catch(() => {});

  await interaction.editReply({
    content: `✅ Seu cadastro (**#${cadastro.codigo}**) foi enviado com sucesso! Aguarde a análise da equipe.`,
  });
};
