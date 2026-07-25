/**
 * Backfill de tags dos servidores.
 * Ao iniciar, percorre todos os cadastros APROVADOS e garante que cada usuário
 * possui a tag do seu servidor (Servidor 1 / Servidor 4).
 */
const { listarCadastrosAprovados } = require("../database/db");
const TAGS = require("../config/tags");

async function aplicarTagsExistentes(client) {
  try {
    const cadastros = await listarCadastrosAprovados().catch(() => []);
    if (!cadastros.length) return;

    let aplicadas = 0;
    for (const cad of cadastros) {
      const tagId = TAGS[cad.servidor];
      if (!tagId) continue;

      for (const [, guild] of client.guilds.cache) {
        try {
          const membro = await guild.members.fetch(cad.discordId).catch(() => null);
          if (!membro) continue;
          if (membro.roles.cache.has(tagId)) continue;

          const cargo = guild.roles.cache.get(tagId) || await guild.roles.fetch(tagId).catch(() => null);
          if (!cargo) continue;

          await membro.roles.add(tagId, `Backfill de tag do ${cad.servidor}`).catch(() => {});
          aplicadas += 1;
        } catch { /* ignore */ }
      }
    }
    if (aplicadas) console.log(`✅ Backfill de tags: ${aplicadas} atribuição(ões) aplicada(s).`);
  } catch (err) {
    console.error("[BOT HZ] Falha no backfill de tags:", err);
  }
}

module.exports = { aplicarTagsExistentes };
