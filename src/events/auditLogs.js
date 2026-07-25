// Sistema Profissional de Logs de Auditoria (versão enxuta)
// Horizonte Roleplay • Central Mappers
//
// Foco: monitorar o setor. Logamos apenas eventos relevantes para
// organização e segurança. Eventos cosméticos (avatar, botões clicados,
// selects, modais, mute de voz, etc.) foram removidos para não sobrecarregar.
const { Events, AuditLogEvent, ChannelType } = require("discord.js");
const { sendLog, fetchExecutor, trunc, COLORS } = require("../utils/logger");

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log("[LOG] Sistema de Auditoria iniciado (modo enxuto).");

    // ============ MENSAGENS (editar / apagar) ============
    client.on(Events.MessageUpdate, async (oldMsg, newMsg) => {
      try {
        if (!newMsg.guild || newMsg.author?.bot) return;
        if (oldMsg.content === newMsg.content) return;
        await sendLog(newMsg.guild, {
          title: "Mensagem editada",
          color: COLORS.update,
          user: newMsg.author,
          channel: newMsg.channel,
          extraIds: { Mensagem: newMsg.id },
          fields: [
            { name: "🕘 Antes", value: trunc(oldMsg.content || "*(indisponível)*") },
            { name: "🆕 Depois", value: trunc(newMsg.content || "*(indisponível)*") },
          ],
          dedupeKey: `msg-upd-${newMsg.id}-${newMsg.editedTimestamp}`,
        });
      } catch (e) { console.error("[LOG msgUpdate]", e); }
    });

    client.on(Events.MessageDelete, async (msg) => {
      try {
        if (!msg.guild || msg.author?.bot) return;
        const entry = await fetchExecutor(msg.guild, AuditLogEvent.MessageDelete, msg.author?.id);
        await sendLog(msg.guild, {
          title: "Mensagem excluída",
          color: COLORS.delete,
          user: msg.author ?? { id: "?", tag: "desconhecido" },
          channel: msg.channel,
          extraIds: { Mensagem: msg.id, Executor: entry?.executor?.id },
          fields: [
            { name: "📝 Conteúdo", value: trunc(msg.content || "*(não cacheado)*") },
            ...(entry?.executor ? [{ name: "🛡️ Executor", value: `<@${entry.executor.id}> \`${entry.executor.id}\`` }] : []),
          ],
          dedupeKey: `msg-del-${msg.id}`,
        });
      } catch (e) { console.error("[LOG msgDelete]", e); }
    });

    client.on(Events.MessageBulkDelete, async (messages, channel) => {
      try {
        if (!channel?.guild) return;
        await sendLog(channel.guild, {
          title: "Mensagens excluídas em massa",
          color: COLORS.delete,
          channel,
          fields: [{ name: "🗑️ Total", value: String(messages.size) }],
          dedupeKey: `bulk-${channel.id}-${Date.now()}`,
        });
      } catch (e) { console.error("[LOG bulkDelete]", e); }
    });

    // ============ MEMBROS (cargos, timeout, nickname) ============
    client.on(Events.GuildMemberUpdate, async (oldM, newM) => {
      try {
        if (oldM.nickname !== newM.nickname) {
          const entry = await fetchExecutor(newM.guild, AuditLogEvent.MemberUpdate, newM.id);
          await sendLog(newM.guild, {
            title: "Nickname alterado",
            color: COLORS.member,
            user: newM.user,
            extraIds: { Executor: entry?.executor?.id },
            fields: [
              { name: "🕘 Antes", value: `\`${oldM.nickname ?? oldM.user.username}\`` },
              { name: "🆕 Depois", value: `\`${newM.nickname ?? newM.user.username}\`` },
              ...(entry?.executor ? [{ name: "🛡️ Executor", value: `<@${entry.executor.id}>` }] : []),
            ],
            dedupeKey: `nick-${newM.id}-${oldM.nickname}-${newM.nickname}`,
          });
        }

        const added = newM.roles.cache.filter(r => !oldM.roles.cache.has(r.id));
        const removed = oldM.roles.cache.filter(r => !newM.roles.cache.has(r.id));
        if (added.size || removed.size) {
          const entry = await fetchExecutor(newM.guild, AuditLogEvent.MemberRoleUpdate, newM.id);
          await sendLog(newM.guild, {
            title: "Cargos alterados",
            color: COLORS.member,
            user: newM.user,
            extraIds: { Executor: entry?.executor?.id },
            fields: [
              ...(added.size ? [{ name: "➕ Adicionados", value: trunc(added.map(r => `<@&${r.id}>`).join(", ")) }] : []),
              ...(removed.size ? [{ name: "➖ Removidos", value: trunc(removed.map(r => `<@&${r.id}>`).join(", ")) }] : []),
              ...(entry?.executor ? [{ name: "🛡️ Executor", value: `<@${entry.executor.id}>` }] : []),
            ],
            dedupeKey: `roles-${newM.id}-${added.map(r=>r.id).join(",")}-${removed.map(r=>r.id).join(",")}`,
          });
        }

        if (oldM.communicationDisabledUntilTimestamp !== newM.communicationDisabledUntilTimestamp) {
          const entry = await fetchExecutor(newM.guild, AuditLogEvent.MemberUpdate, newM.id);
          const until = newM.communicationDisabledUntilTimestamp;
          await sendLog(newM.guild, {
            title: until ? "Timeout aplicado" : "Timeout removido",
            color: COLORS.mod,
            user: newM.user,
            extraIds: { Executor: entry?.executor?.id },
            fields: [
              ...(until ? [{ name: "⏱️ Até", value: `<t:${Math.floor(until/1000)}:F>` }] : []),
              ...(entry?.reason ? [{ name: "📄 Motivo", value: entry.reason }] : []),
            ],
            dedupeKey: `timeout-${newM.id}-${until}`,
          });
        }
      } catch (e) { console.error("[LOG memberUpdate]", e); }
    });

    // ============ ENTRADA / SAÍDA / BAN ============
    client.on(Events.GuildMemberAdd, async (member) => {
      try {
        await sendLog(member.guild, {
          title: "Membro entrou",
          color: COLORS.create,
          user: member.user,
          thumbnail: member.user.displayAvatarURL(),
          fields: [{ name: "📆 Conta criada em", value: `<t:${Math.floor(member.user.createdTimestamp/1000)}:F>` }],
          dedupeKey: `join-${member.id}`,
        });
      } catch (e) { console.error("[LOG memberAdd]", e); }
    });

    client.on(Events.GuildMemberRemove, async (member) => {
      try {
        await sendLog(member.guild, {
          title: "Membro saiu",
          color: COLORS.delete,
          user: member.user,
          dedupeKey: `leave-${member.id}`,
        });
      } catch (e) { console.error("[LOG memberRemove]", e); }
    });

    client.on(Events.GuildBanAdd, async (ban) => {
      try {
        const entry = await fetchExecutor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
        await sendLog(ban.guild, {
          title: "Usuário banido",
          color: COLORS.mod,
          user: ban.user,
          extraIds: { Executor: entry?.executor?.id },
          fields: [
            ...(entry?.executor ? [{ name: "🛡️ Executor", value: `<@${entry.executor.id}>` }] : []),
            { name: "📄 Motivo", value: ban.reason || entry?.reason || "*(sem motivo)*" },
          ],
          dedupeKey: `ban-${ban.user.id}`,
        });
      } catch (e) { console.error("[LOG banAdd]", e); }
    });

    client.on(Events.GuildBanRemove, async (ban) => {
      try {
        const entry = await fetchExecutor(ban.guild, AuditLogEvent.MemberBanRemove, ban.user.id);
        await sendLog(ban.guild, {
          title: "Usuário desbanido",
          color: COLORS.create,
          user: ban.user,
          extraIds: { Executor: entry?.executor?.id },
          fields: entry?.executor ? [{ name: "🛡️ Executor", value: `<@${entry.executor.id}>` }] : [],
          dedupeKey: `unban-${ban.user.id}`,
        });
      } catch (e) { console.error("[LOG banRemove]", e); }
    });

    // ============ CANAIS (criar / editar / excluir) ============
    client.on(Events.ChannelCreate, async (ch) => {
      try {
        if (!ch.guild) return;
        const entry = await fetchExecutor(ch.guild, AuditLogEvent.ChannelCreate, ch.id);
        await sendLog(ch.guild, {
          title: "Canal criado",
          color: COLORS.create,
          channel: ch,
          user: entry?.executor,
          extraIds: { Canal: ch.id },
          fields: [{ name: "🔧 Tipo", value: `\`${ChannelType[ch.type] ?? ch.type}\`` }],
          dedupeKey: `ch-create-${ch.id}`,
        });
      } catch (e) { console.error("[LOG chCreate]", e); }
    });

    client.on(Events.ChannelDelete, async (ch) => {
      try {
        if (!ch.guild) return;
        const entry = await fetchExecutor(ch.guild, AuditLogEvent.ChannelDelete, ch.id);
        await sendLog(ch.guild, {
          title: "Canal excluído",
          color: COLORS.delete,
          user: entry?.executor,
          extraIds: { Canal: ch.id },
          fields: [{ name: "🏷️ Nome", value: `\`${ch.name}\`` }],
          dedupeKey: `ch-del-${ch.id}`,
        });
      } catch (e) { console.error("[LOG chDelete]", e); }
    });

    client.on(Events.ChannelUpdate, async (oldCh, newCh) => {
      try {
        if (!newCh.guild) return;
        const changes = [];
        if (oldCh.name !== newCh.name) changes.push({ name: "🏷️ Nome", value: `\`${oldCh.name}\` → \`${newCh.name}\`` });
        if (oldCh.topic !== newCh.topic) changes.push({ name: "📝 Tópico", value: trunc(`\`${oldCh.topic || "—"}\` → \`${newCh.topic || "—"}\``) });
        if (oldCh.parentId !== newCh.parentId) changes.push({ name: "📁 Categoria", value: `\`${oldCh.parentId}\` → \`${newCh.parentId}\`` });
        if (oldCh.nsfw !== newCh.nsfw) changes.push({ name: "🔞 NSFW", value: `${oldCh.nsfw} → ${newCh.nsfw}` });
        if (!changes.length) return;
        const entry = await fetchExecutor(newCh.guild, AuditLogEvent.ChannelUpdate, newCh.id);
        await sendLog(newCh.guild, {
          title: "Canal editado",
          color: COLORS.update,
          channel: newCh,
          user: entry?.executor,
          extraIds: { Canal: newCh.id },
          fields: changes,
          dedupeKey: `ch-upd-${newCh.id}-${Date.now()}`,
        });
      } catch (e) { console.error("[LOG chUpdate]", e); }
    });

    // ============ CARGOS ============
    client.on(Events.GuildRoleCreate, async (role) => {
      try {
        const entry = await fetchExecutor(role.guild, AuditLogEvent.RoleCreate, role.id);
        await sendLog(role.guild, {
          title: "Cargo criado",
          color: COLORS.create,
          user: entry?.executor,
          extraIds: { Cargo: role.id },
          fields: [{ name: "🏷️ Cargo", value: `<@&${role.id}> \`${role.name}\`` }],
          dedupeKey: `role-create-${role.id}`,
        });
      } catch (e) { console.error("[LOG roleCreate]", e); }
    });

    client.on(Events.GuildRoleDelete, async (role) => {
      try {
        const entry = await fetchExecutor(role.guild, AuditLogEvent.RoleDelete, role.id);
        await sendLog(role.guild, {
          title: "Cargo excluído",
          color: COLORS.delete,
          user: entry?.executor,
          extraIds: { Cargo: role.id },
          fields: [{ name: "🏷️ Nome", value: `\`${role.name}\`` }],
          dedupeKey: `role-del-${role.id}`,
        });
      } catch (e) { console.error("[LOG roleDelete]", e); }
    });

    client.on(Events.GuildRoleUpdate, async (oldR, newR) => {
      try {
        const changes = [];
        if (oldR.name !== newR.name) changes.push({ name: "🏷️ Nome", value: `\`${oldR.name}\` → \`${newR.name}\`` });
        if (oldR.permissions.bitfield !== newR.permissions.bitfield) {
          const oldP = new Set(oldR.permissions.toArray());
          const newP = new Set(newR.permissions.toArray());
          const added = [...newP].filter(p => !oldP.has(p));
          const removed = [...oldP].filter(p => !newP.has(p));
          if (added.length) changes.push({ name: "➕ Permissões +", value: trunc(added.join(", ")) });
          if (removed.length) changes.push({ name: "➖ Permissões -", value: trunc(removed.join(", ")) });
        }
        if (!changes.length) return;
        const entry = await fetchExecutor(newR.guild, AuditLogEvent.RoleUpdate, newR.id);
        await sendLog(newR.guild, {
          title: "Cargo editado",
          color: COLORS.update,
          user: entry?.executor,
          extraIds: { Cargo: newR.id },
          fields: [{ name: "🏷️ Cargo", value: `<@&${newR.id}>` }, ...changes],
          dedupeKey: `role-upd-${newR.id}-${Date.now()}`,
        });
      } catch (e) { console.error("[LOG roleUpdate]", e); }
    });

    // Nota: eventos removidos para não sobrecarregar o bot:
    //  - MessageCreate (log de toda mensagem)
    //  - UserUpdate (avatar / username global)
    //  - InteractionCreate (botões, selects, modais)
    //  - VoiceStateUpdate (entrar/sair/mute em voz)
    //  - InviteCreate/Delete, Emoji/Sticker, Thread, Webhook, GuildUpdate
    // Se algum desses for necessário no futuro, reintroduzir de forma pontual.
  },
};
