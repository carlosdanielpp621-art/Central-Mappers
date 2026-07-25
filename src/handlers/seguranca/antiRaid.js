/**
 * Anti-Raid — detecta múltiplas entradas suspeitas em janela curta.
 * Ação: expulsa contas novas suspeitas + alerta canal + DM admins.
 * Registrado como evento do client em src/events/ready.js.
 */
const { Events, EmbedBuilder } = require("discord.js");
const SEG = require("../../config/seguranca");
const CANAIS = require("../../config/canais");
const { alertar } = require("./helpers");
const { registrarEvento } = require("../../database/security");

// guildId -> [ { id, joinedAt } ]
const joinsMap = new Map();

function pushJoin(guildId, memberId) {
  const agora = Date.now();
  const arr = joinsMap.get(guildId) || [];
  arr.push({ id: memberId, ts: agora });
  const filtrado = arr.filter(x => agora - x.ts < SEG.RAID_WINDOW_MS);
  joinsMap.set(guildId, filtrado);
  return filtrado;
}

async function dmAdmins(guild, texto) {
  try {
    if (!SEG.ENABLED.antiRaid && !SEG.ENABLED.antiNuke) return;
    if (!CANAIS.ADMINS_ALERTA?.length) return;
    for (const cargoId of CANAIS.ADMINS_ALERTA) {
      const cargo = await guild.roles.fetch(cargoId).catch(() => null);
      if (!cargo) continue;
      for (const m of cargo.members.values()) {
        m.send(texto).catch(() => {});
      }
    }
  } catch (e) { console.warn("[SEG] dmAdmins falhou:", e.message); }
}

function contaSuspeita(user) {
  const idadeDias = (Date.now() - user.createdTimestamp) / (24 * 60 * 60 * 1000);
  return idadeDias < SEG.RAID_ACCOUNT_MIN_DAYS;
}

function iniciar(client) {
  if (!SEG.ENABLED.antiRaid) return;

  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      const arr = pushJoin(member.guild.id, member.id);
      const suspeito = contaSuspeita(member.user);

      if (suspeito && member.kickable) {
        await member.kick("Anti-raid: conta muito recente").catch(() => {});
        await alertar(member.guild, {
          titulo: "🛡️ Anti-Raid: conta suspeita expulsa",
          descricao: `Usuário <@${member.id}> (\`${member.id}\`) — conta criada há menos de ${SEG.RAID_ACCOUNT_MIN_DAYS} dias.`,
          usuario: member.user,
        });
        await registrarEvento({
          guildId: member.guild.id, userId: member.id, userTag: member.user.tag,
          eventType: "raid_kick", severity: "high", motivo: "conta recente durante raid",
          acaoTomada: "kick", metadata: { criadoEm: member.user.createdTimestamp },
        });
      }

      if (arr.length >= SEG.RAID_MAX_JOINS) {
        joinsMap.set(member.guild.id, []); // reseta
        // Sobe o nível de verificação do servidor por um período
        try {
          const original = member.guild.verificationLevel;
          await member.guild.setVerificationLevel(4, "Anti-raid ativado").catch(() => {});
          setTimeout(() => {
            member.guild.setVerificationLevel(original || 1, "Anti-raid encerrado").catch(() => {});
          }, SEG.RAID_LOCKDOWN_MS);
        } catch {}

        await alertar(member.guild, {
          titulo: "🚨 RAID DETECTADO",
          cor: 0xC0392B,
          descricao: `Detectadas **${arr.length}** entradas em ${Math.round(SEG.RAID_WINDOW_MS/1000)}s.\n` +
                     `Modo de verificação máximo ativado por ${Math.round(SEG.RAID_LOCKDOWN_MS/60000)} min.`,
        });
        await dmAdmins(member.guild,
          `🚨 **RAID DETECTADO** em **${member.guild.name}** — ${arr.length} entradas em ${Math.round(SEG.RAID_WINDOW_MS/1000)}s.\nLockdown ativado.`);
        await registrarEvento({
          guildId: member.guild.id, eventType: "raid", severity: "critical",
          motivo: `${arr.length} entradas em janela curta`, acaoTomada: "lockdown",
          metadata: { ids: arr.map(x => x.id) },
        });
      }
    } catch (e) { console.warn("[SEG] antiRaid falhou:", e.message); }
  });

  console.log("[SEG] 🛡️ Anti-Raid ativado.");
}

module.exports = { iniciar };
