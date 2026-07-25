const { ensure } = require("../database/supabase");
const { listarMensagensBot, apagarRegistrosBot } = require("../utils/botMessages");

async function resetCadastros() {
  const sb = ensure();
  const { error } = await sb.from("cadastros").delete().not("id", "is", null);
  if (error) throw error;
  return "✅ Todos os cadastros foram apagados do banco de dados.";
}

async function resetMapeamentos() {
  const sb = ensure();
  const { error } = await sb.from("mapeamentos").delete().not("id", "is", null);
  if (error) throw error;
  return "✅ Todos os mapeamentos (imagens e registros) foram apagados do banco de dados.";
}

async function apagarMensagensPorKind(interaction, kind) {
  const registros = await listarMensagensBot(kind);
  let apagadas = 0, falhas = 0;

  for (const r of registros) {
    try {
      let canal = null;
      if (kind === "dm" && r.target_user_id) {
        const user = await interaction.client.users.fetch(r.target_user_id).catch(() => null);
        if (user) canal = await user.createDM().catch(() => null);
      } else {
        canal = await interaction.client.channels.fetch(r.channel_id).catch(() => null);
      }
      if (!canal) { falhas++; continue; }
      const msg = await canal.messages.fetch(r.message_id).catch(() => null);
      if (msg) {
        await msg.delete().catch(() => { throw new Error("no-delete"); });
        apagadas++;
      } else {
        falhas++;
      }
    } catch {
      falhas++;
    }
  }
  await apagarRegistrosBot(kind).catch(() => {});
  return { apagadas, falhas, total: registros.length };
}

async function resetDMs(interaction) {
  const r = await apagarMensagensPorKind(interaction, "dm");
  return `✅ Mensagens do bot no PV: ${r.apagadas}/${r.total} apagadas (falhas: ${r.falhas}).`;
}

async function resetGuild(interaction) {
  const r = await apagarMensagensPorKind(interaction, "guild");
  return `✅ Mensagens do bot em canais: ${r.apagadas}/${r.total} apagadas (falhas: ${r.falhas}).`;
}

async function executar(interaction, opcao) {
  switch (opcao) {
    case 1: return await resetCadastros();
    case 2: return await resetMapeamentos();
    case 3: return await resetDMs(interaction);
    case 4: return await resetGuild(interaction);
    default: return "❌ Opção inválida.";
  }
}

module.exports = { executar };
