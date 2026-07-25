/**
 * Anti-Nuke — detecta e reverte tentativas de destruir o servidor.
 * Monitora:
 *  - Exclusão em massa de canais (ChannelDelete)
 *  - Exclusão em massa de cargos (RoleDelete)
 *  - Mudanças de permissão suspeitas em cargos (GuildRoleUpdate)
 * Ações:
 *  - Recria o canal/cargo com o mesmo nome, tipo, cor e permissões
 *  - Bane automaticamente o executor (via audit log)
 *  - Alerta canal de segurança + DM admins
 */
const { Events, AuditLogEvent, ChannelType, PermissionsBitField } = require("discord.js");
const SEG = require("../../config/seguranca");
const CANAIS = require("../../config/canais");
const { alertar, isento } = require("./helpers");
const { registrarEvento } = require("../../database/security");

// executorId -> [ { tipo, ts } ]
const acoesMap = new Map();

function pushAcao(executorId, tipo) {
  const agora = Date.now();
  const arr = acoesMap.get(executorId) || [];
  arr.push({ tipo, ts: agora });
  const filtrado = arr.filter(x => agora - x.ts < SEG.NUKE_WINDOW_MS);
  acoesMap.set(executorId, filtrado);
  return filtrado;
}

async function auditExecutor(guild, tipoEvento, alvoId) {
  try {
    const logs = await guild.fetchAuditLogs({ type: tipoEvento, limit: 5 }).catch(() => null);
    if (!logs) return null;
    const entry = logs.entries.find(e =>
      (!alvoId || String(e.target?.id) === String(alvoId)) &&
      Date.now() - e.createdTimestamp < 15_000
    );
    return entry || null;
  } catch { return null; }
}

async function dmAdmins(guild, texto) {
  try {
    if (!CANAIS.ADMINS_ALERTA?.length) return;
    for (const cargoId of CANAIS.ADMINS_ALERTA) {
      const cargo = await guild.roles.fetch(cargoId).catch(() => null);
      if (!cargo) continue;
      for (const m of cargo.members.values()) m.send(texto).catch(() => {});
    }
  } catch {}
}

async function tratarNuke(guild, executor, tipoAcao) {
  try {
    const member = await guild.members.fetch(executor.id).catch(() => null);
    // Nunca bane o dono ou admin whitelistado
    if (member && (isento(member) || guild.ownerId === executor.id)) return;

    // Remove todos os cargos, bane
    if (member) {
      try { await member.roles.set([], "Anti-nuke: remoção de cargos"); } catch {}
      if (member.bannable) {
        try { await member.ban({ reason: `Anti-Nuke: ${tipoAcao} em massa`, deleteMessageSeconds: 0 }); }
        catch {
          if (member.kickable) await member.kick(`Anti-Nuke: ${tipoAcao} em massa`).catch(() => {});
        }
      }
    }

    await alertar(guild, {
      titulo: "🚨 ANTI-NUKE — Invasão detectada",
      cor: 0xC0392B,
      descricao: `Usuário <@${executor.id}> (\`${executor.id}\`) executou **${tipoAcao} em massa** e foi neutralizado.`,
      usuario: executor,
    });
    await dmAdmins(guild,
      `🚨 **INVASÃO DETECTADA** em **${guild.name}**\nExecutor: **${executor.tag || executor.id}** (\`${executor.id}\`)\nAção: **${tipoAcao} em massa** — cargos removidos e banimento aplicado.`);
    await registrarEvento({
      guildId: guild.id, userId: executor.id, userTag: executor.tag || null,
      eventType: `nuke_${tipoAcao}`, severity: "critical",
      motivo: `${tipoAcao} em massa`, acaoTomada: "ban_e_remover_cargos",
      metadata: {},
    });
  } catch (e) { console.warn("[SEG] tratarNuke falhou:", e.message); }
}

function iniciar(client) {
  if (!SEG.ENABLED.antiNuke) return;

  // ============ Exclusão de canais ============
  client.on(Events.ChannelDelete, async (canal) => {
    try {
      if (!canal?.guild) return;
      const entry = await auditExecutor(canal.guild, AuditLogEvent.ChannelDelete, canal.id);
      const executor = entry?.executor;
      if (!executor) return;

      // Recria canal (best-effort)
      try {
        const opts = {
          name: canal.name,
          type: canal.type,
          parent: canal.parentId || undefined,
          topic: canal.topic || undefined,
          nsfw: canal.nsfw || false,
          reason: "Anti-nuke: restauração automática",
        };
        // permissionOverwrites
        if (canal.permissionOverwrites?.cache?.size) {
          opts.permissionOverwrites = [...canal.permissionOverwrites.cache.values()].map(po => ({
            id: po.id,
            type: po.type,
            allow: po.allow?.bitfield?.toString?.() ?? po.allow?.toString?.(),
            deny: po.deny?.bitfield?.toString?.() ?? po.deny?.toString?.(),
          }));
        }
        await canal.guild.channels.create(opts);
      } catch (e) { console.warn("[SEG] recriar canal falhou:", e.message); }

      const arr = pushAcao(executor.id, "canal");
      if (arr.filter(x => x.tipo === "canal").length >= SEG.NUKE_MAX_ACOES) {
        acoesMap.set(executor.id, []);
        await tratarNuke(canal.guild, executor, "exclusão de canais");
      } else {
        await alertar(canal.guild, {
          titulo: "⚠️ Canal excluído — restaurado",
          cor: 0xE67E22,
          descricao: `Canal \`${canal.name}\` excluído por <@${executor.id}> — recriado automaticamente.`,
          usuario: executor,
        });
      }
    } catch (e) { console.warn("[SEG] channelDelete:", e.message); }
  });

  // ============ Exclusão de cargos ============
  client.on(Events.GuildRoleDelete, async (role) => {
    try {
      const entry = await auditExecutor(role.guild, AuditLogEvent.RoleDelete, role.id);
      const executor = entry?.executor;
      if (!executor) return;

      // Recria cargo
      try {
        await role.guild.roles.create({
          name: role.name,
          color: role.color,
          hoist: role.hoist,
          mentionable: role.mentionable,
          permissions: role.permissions,
          reason: "Anti-nuke: restauração automática",
        });
      } catch (e) { console.warn("[SEG] recriar cargo falhou:", e.message); }

      const arr = pushAcao(executor.id, "cargo");
      if (arr.filter(x => x.tipo === "cargo").length >= SEG.NUKE_MAX_ACOES) {
        acoesMap.set(executor.id, []);
        await tratarNuke(role.guild, executor, "exclusão de cargos");
      } else {
        await alertar(role.guild, {
          titulo: "⚠️ Cargo excluído — restaurado",
          cor: 0xE67E22,
          descricao: `Cargo \`${role.name}\` excluído por <@${executor.id}> — recriado automaticamente.`,
          usuario: executor,
        });
      }
    } catch (e) { console.warn("[SEG] roleDelete:", e.message); }
  });

  // ============ Permissões perigosas ============
  client.on(Events.GuildRoleUpdate, async (oldR, newR) => {
    try {
      if (oldR.permissions.bitfield === newR.permissions.bitfield) return;
      const antes = new PermissionsBitField(oldR.permissions.bitfield);
      const depois = new PermissionsBitField(newR.permissions.bitfield);
      const perigosas = ["Administrator","ManageGuild","ManageChannels","ManageRoles","BanMembers","KickMembers"];
      const adicionadas = perigosas.filter(p => !antes.has(p) && depois.has(p));
      if (!adicionadas.length) return;

      const entry = await auditExecutor(newR.guild, AuditLogEvent.RoleUpdate, newR.id);
      const executor = entry?.executor;
      if (!executor) return;

      const executorMember = await newR.guild.members.fetch(executor.id).catch(() => null);
      if (executorMember && (isento(executorMember) || newR.guild.ownerId === executor.id)) return;

      // Reverte a permissão
      try { await newR.setPermissions(oldR.permissions, "Anti-nuke: reversão de permissões perigosas"); } catch {}

      const arr = pushAcao(executor.id, "perm");
      if (arr.filter(x => x.tipo === "perm").length >= 2) {
        acoesMap.set(executor.id, []);
        await tratarNuke(newR.guild, executor, "alteração de permissões");
      } else {
        await alertar(newR.guild, {
          titulo: "⚠️ Permissões perigosas revertidas",
          cor: 0xE67E22,
          descricao: `<@${executor.id}> adicionou **${adicionadas.join(", ")}** ao cargo \`${newR.name}\`. Revertido.`,
          usuario: executor,
        });
      }
    } catch (e) { console.warn("[SEG] roleUpdate:", e.message); }
  });

  console.log("[SEG] 🛡️ Anti-Nuke ativado (canais/cargos/permissões).");
}

module.exports = { iniciar };
