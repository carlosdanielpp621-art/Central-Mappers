/**
 * /painel — 5 ações: inclusão, remoção, promoção, rebaixamento, blacklist.
 * Cada ação tem modo Manual (modal completo) e Automático (busca por Id do Cadastro).
 *
 * customId pattern:
 *   painel:acao:<tipo>                     -> abre menu Manual/Automático
 *   painel:modo:<tipo>:<modo>              -> abre modal correspondente
 *   painel:modal:<tipo>:<modo>             -> submit do modal
 */
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, PermissionFlagsBits,
} = require("discord.js");
const { ensure } = require("../../database/supabase");
const CANAIS = require("../../config/canais");
const { formatarDataHora, formatarDataHoraSegundos } = require("../../utils/formatData");
const { atualizarCadastro } = require("../../database/db");
const { atualizarPainelRegistros } = require("../painelRegistros");
const servidoresCfg = require("../../config/servidores");

const COR = 0x26A69A;

const TIPOS = {
  inclusao: {
    titulo: "Entrada na Equipe Mappers", emoji: "➕", canal: () => CANAIS.INCLUSAO,
    manualCampos: ["servidor", "nick", "rg", "cargo", "discord"],
  },
  remocao: {
    titulo: "Remoção na Equipe Mappers", emoji: "➖", canal: () => CANAIS.REMOCAO,
    manualCampos: ["servidor", "nick", "rg", "cargo", "motivo"],
  },
  promocao: {
    titulo: "Promoção na Equipe Mappers", emoji: "⬆️", canal: () => CANAIS.PROMOCAO,
    manualCampos: ["servidor", "nick", "rg", "cargo_atual", "cargo_novo", "motivo"],
  },
  rebaixamento: {
    titulo: "Rebaixamento na Equipe Mappers", emoji: "⬇️", canal: () => CANAIS.REBAIXAMENTO,
    manualCampos: ["servidor", "nick", "rg", "cargo_atual", "cargo_novo", "motivo"],
  },
  blacklist: {
    titulo: "Blacklist na Equipe Mappers", emoji: "⛔", canal: () => CANAIS.BLACKLIST,
    manualCampos: ["servidor", "nick", "rg", "numero", "discord", "motivo"],
  },
};

const LABELS = {
  servidor: "Servidor",
  nick: "Nick",
  rg: "RG",
  cargo: "Cargo",
  cargo_atual: "Cargo Anterior",
  cargo_novo: "Novo Cargo",
  motivo: "Motivo",
  numero: "Número",
  discord: "Discord (ID ou @)",
};

// Cache leve para dados carregados no modo Automático
const cacheAuto = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of cacheAuto) if (now - v.ts > 15 * 60_000) cacheAuto.delete(k);
}, 5 * 60_000).unref?.();

function menuModo(tipo) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`painel:modo:${tipo}:manual`).setLabel("Manual").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`painel:modo:${tipo}:auto`).setLabel("Automático").setStyle(ButtonStyle.Success),
  );
  return row;
}

async function botaoAcao(interaction) {
  const [, , tipo] = interaction.customId.split(":");
  if (!TIPOS[tipo]) return;
  const cfg = TIPOS[tipo];
  const embed = new EmbedBuilder()
    .setColor(COR)
    .setTitle(`${cfg.emoji} ${cfg.titulo}`)
    .setDescription("Escolha o modo de preenchimento:")
    .setFooter({ text: "Horizonte Roleplay • Central Mappers" });
  await interaction.reply({ embeds: [embed], components: [menuModo(tipo)], flags: MessageFlags.Ephemeral });
}

function buildManualModal(tipo) {
  const cfg = TIPOS[tipo];
  const modal = new ModalBuilder()
    .setCustomId(`painel:modal:${tipo}:manual`)
    .setTitle(`${cfg.emoji} ${cfg.titulo}`.slice(0, 45));

  // Modal discord permite 5 inputs. Se for maior, truncamos e pedimos motivo em outro passo? Blacklist tem 6.
  // Solução: agrupar "discord" e "numero" em um único campo se necessário.
  let campos = cfg.manualCampos.slice(0, 5);
  if (cfg.manualCampos.length > 5) {
    // combina os 2 primeiros extras — mantemos servidor, nick, rg, cargo(_atual/novo) e motivo
    if (tipo === "promocao" || tipo === "rebaixamento") {
      campos = ["servidor", "nick", "rg", "cargo_novo", "motivo"]; // cargo_atual pode ser vazio; pedimos junto no cargo_novo
    }
    if (tipo === "blacklist") {
      campos = ["servidor", "nick", "rg", "discord", "motivo"];
    }
  }

  for (const c of campos) {
    const input = new TextInputBuilder()
      .setCustomId(c)
      .setLabel(LABELS[c] || c)
      .setStyle(c === "motivo" ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(c !== "cargo_atual")
      .setMaxLength(c === "motivo" ? 1000 : 100);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }
  return modal;
}

function buildAutoModal(tipo) {
  const cfg = TIPOS[tipo];
  const modal = new ModalBuilder()
    .setCustomId(`painel:modal:${tipo}:auto`)
    .setTitle(`${cfg.emoji} ${cfg.titulo} (Automático)`.slice(0, 45));

  const cadId = new TextInputBuilder()
    .setCustomId("cadastro_id").setLabel("ID do Cadastro").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(20);
  modal.addComponents(new ActionRowBuilder().addComponents(cadId));

  // extras específicos
  if (tipo === "remocao" || tipo === "promocao" || tipo === "rebaixamento" || tipo === "blacklist") {
    const motivo = new TextInputBuilder().setCustomId("motivo").setLabel("Motivo").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000);
    modal.addComponents(new ActionRowBuilder().addComponents(motivo));
  }
  if (tipo === "promocao" || tipo === "rebaixamento") {
    const cargoNovo = new TextInputBuilder().setCustomId("cargo_novo").setLabel("Novo Cargo").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(80);
    modal.addComponents(new ActionRowBuilder().addComponents(cargoNovo));
  }
  return modal;
}

async function botaoModo(interaction) {
  const [, , tipo, modo] = interaction.customId.split(":");
  if (!TIPOS[tipo]) return;
  const modal = modo === "auto" ? buildAutoModal(tipo) : buildManualModal(tipo);
  await interaction.showModal(modal);
}

async function buscarCadastroPorId(id) {
  const sb = ensure();
  const { data, error } = await sb.from("cadastros").select("*").eq("codigo", Number(id) || -1).maybeSingle();
  if (error) throw error;
  return data;
}

function buildEmbedNotificacao(tipo, dados, responsavel) {
  const cfg = TIPOS[tipo];
  const linhas = [
    `**${cfg.emoji}・${cfg.titulo}**`,
    "",
    `🌐 ・**Servidor:** ${dados.servidor}`,
    `👤 ・**Nick:** ${dados.nick}`,
    `🆔 ・**RG:** ${dados.rg}`,
  ];
  if (dados.cargo) linhas.push(`🏅 ・**Cargo:** ${dados.cargo}`);
  if (dados.cargo_atual) linhas.push(`🏅 ・**Cargo Anterior:** ${dados.cargo_atual}`);
  if (dados.cargo_novo) linhas.push(`🎖️ ・**Novo Cargo:** ${dados.cargo_novo}`);
  if (dados.numero) linhas.push(`📱 ・**Número:** ${dados.numero}`);
  if (dados.discord) linhas.push(`👩🏽‍💻 ・**Discord:** ${dados.discord.startsWith("<@") ? dados.discord : `<@${dados.discord}>`}`);
  if (tipo === "inclusao" && dados.entradaDiscord) {
    linhas.push(`📥 ・**Entrada no Discord:** ${formatarDataHoraSegundos(new Date(dados.entradaDiscord))}`);
  }
  linhas.push(`🗓️ ・**Data:** ${formatarDataHora(new Date())}`);
  if (dados.motivo) linhas.push(`📄 ・**Motivo:** ${dados.motivo}`);
  linhas.push(`🛡️ ・**Responsável:** <@${responsavel.id}> (${responsavel.tag})`);
  return new EmbedBuilder().setColor(COR).setDescription(linhas.join("\n")).setFooter({ text: "Horizonte Roleplay • Central Mappers" }).setTimestamp(new Date());
}

async function submitModal(interaction) {
  const [, , tipo, modo] = interaction.customId.split(":");
  const cfg = TIPOS[tipo];
  if (!cfg) return;

  const dados = {};
  let cadastroRow = null;
  try {
    if (modo === "auto") {
      const cadastroId = interaction.fields.getTextInputValue("cadastro_id").trim();
      const c = await buscarCadastroPorId(cadastroId);
      if (!c) {
        return interaction.reply({ content: `❌ Cadastro **#${cadastroId}** não encontrado.`, flags: MessageFlags.Ephemeral });
      }
      cadastroRow = c;
      dados.servidor = c.servidor;
      dados.nick = c.nick;
      dados.rg = c.rg;
      dados.cargo = c.cargo_nome;
      dados.discord = c.discord_id;
      dados.numero = c.numero;
      if (tipo === "promocao" || tipo === "rebaixamento") {
        dados.cargo_atual = c.cargo_nome;
        try { dados.cargo_novo = interaction.fields.getTextInputValue("cargo_novo").trim(); } catch {}
      }
      try { dados.motivo = interaction.fields.getTextInputValue("motivo").trim(); } catch {}
    } else {
      for (const campo of cfg.manualCampos) {
        try { dados[campo] = interaction.fields.getTextInputValue(campo).trim(); } catch {}
      }
      // Tenta localizar o cadastro correspondente para permitir remoção efetiva (canal + cargo).
      if (dados.servidor && dados.nick && dados.rg) {
        try {
          const sbLookup = ensure();
          const { data: found } = await sbLookup
            .from("cadastros")
            .select("*")
            .eq("servidor", dados.servidor)
            .ilike("nick", dados.nick)
            .eq("rg", String(dados.rg))
            .maybeSingle();
          if (found) cadastroRow = found;
        } catch {}
      }
    }

    // Captura a data/hora/segundos em que o usuário entrou no Discord (inclusão)
    if (tipo === "inclusao" && dados.discord) {
      const memberId = String(dados.discord).replace(/[<@!>]/g, "");
      try {
        const membro = await interaction.guild.members.fetch(memberId);
        if (membro?.joinedAt) dados.entradaDiscord = membro.joinedAt.toISOString();
      } catch (e) {
        console.warn("[BOT HZ] Não foi possível obter a entrada no Discord:", e.message);
      }
    }

    const responsavel = { id: interaction.user.id, tag: interaction.user.tag };
    const sb = ensure();

    if (tipo === "blacklist") {
      const { error } = await sb.from("blacklist").insert({
        server_id: dados.servidor,
        nick: dados.nick,
        rg: dados.rg,
        numero: dados.numero || null,
        discord_id: (dados.discord || "").replace(/[<@!>]/g, "") || null,
        reason: dados.motivo || "—",
        reported_by_user_id: responsavel.id,
        reported_by_tag: responsavel.tag,
      });
      if (error) throw error;
    } else {
      await sb.from("admin_actions").insert({
        action_type: tipo,
        server_id: dados.servidor,
        nick: dados.nick,
        rg: dados.rg,
        cargo_atual: dados.cargo_atual || dados.cargo || null,
        cargo_novo: dados.cargo_novo || null,
        motivo: dados.motivo || null,
        responsavel_id: responsavel.id,
        responsavel_tag: responsavel.tag,
        payload: dados,
      });
      // Upsert leve em user_profiles
      if (tipo === "inclusao") {
        await sb.from("user_profiles").upsert({
          server_id: dados.servidor, nick: dados.nick, rg: dados.rg,
          role: dados.cargo || "—", discord_id: (dados.discord || "").replace(/[<@!>]/g, "") || null,
          active: true,
        }, { onConflict: "server_id,rg" });
      } else if (tipo === "remocao") {
        await sb.from("user_profiles").update({ active: false })
          .eq("server_id", dados.servidor).eq("rg", dados.rg);
      } else if (tipo === "promocao" || tipo === "rebaixamento") {
        if (dados.cargo_novo) {
          await sb.from("user_profiles").update({ role: dados.cargo_novo })
            .eq("server_id", dados.servidor).eq("rg", dados.rg);
        }
      }
    }

    // 🔥 Remoção efetiva: apaga canal privado, remove cargo do usuário e marca cadastro como Removido.
    let extraInfo = "";
    if (tipo === "remocao" && cadastroRow) {
      try {
        const srvCfg = servidoresCfg[cadastroRow.servidor];
        const cargoId = srvCfg?.cargos?.[cadastroRow.cargo_nome];
        const membro = cadastroRow.discord_id
          ? await interaction.guild.members.fetch(cadastroRow.discord_id).catch(() => null)
          : null;
        if (membro && cargoId) {
          await membro.roles.remove(cargoId, `Remoção do cadastro #${cadastroRow.codigo} por ${interaction.user.tag}`).catch((e) => {
            console.warn("[BOT HZ] Falha ao remover cargo:", e.message);
          });
        }
        if (membro) {
          try { await membro.setNickname(null, `Remoção do cadastro #${cadastroRow.codigo}`); } catch {}
        }
        if (cadastroRow.canal_id) {
          const canalUsuario = await interaction.guild.channels.fetch(cadastroRow.canal_id).catch(() => null);
          if (canalUsuario) {
            await canalUsuario.delete(`Remoção do cadastro #${cadastroRow.codigo} por ${interaction.user.tag}`).catch((e) => {
              console.warn("[BOT HZ] Falha ao deletar canal:", e.message);
            });
          }
        }
        await atualizarCadastro(cadastroRow.codigo, { status: "Removido", responsavelId: interaction.user.id }).catch(() => {});
        extraInfo = ` (canal e cargo removidos, cadastro **#${cadastroRow.codigo}** marcado como Removido)`;
      } catch (e) {
        console.warn("[BOT HZ] Erro na remoção efetiva:", e.message);
      }
    }

    const canalId = cfg.canal();
    const canal = interaction.guild.channels.cache.get(canalId)
      || await interaction.guild.channels.fetch(canalId).catch(() => null);
    if (canal) {
      await canal.send({ embeds: [buildEmbedNotificacao(tipo, dados, responsavel)] }).catch((e) => console.warn("[BOT HZ] painel post:", e.message));
    }

    atualizarPainelRegistros(interaction.client).catch(() => {});

    return interaction.reply({ content: `✅ Ação **${tipo}** registrada com sucesso!${extraInfo}`, flags: MessageFlags.Ephemeral });
  } catch (err) {
    console.error("[BOT HZ] painel submit:", err);
    return interaction.reply({ content: `❌ Erro ao processar a solicitação: \`${err.message}\``, flags: MessageFlags.Ephemeral });
  }
}

module.exports = { botaoAcao, botaoModo, submitModal, cacheAuto };
