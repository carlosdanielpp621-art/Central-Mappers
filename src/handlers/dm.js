/**
 * DM → forward para canal de log + botão "Responder"
 * O botão abre um modal que envia a resposta como DM para o usuário
 * e loga tudo em `bot_messages` e `dm_mensagens`.
 */
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags,
} = require("discord.js");
const { formatarDataHoraSegundos } = require("../utils/formatData");
const { registrarMensagemBot } = require("../utils/botMessages");
const { ensure, supabase } = require("../database/supabase");
const iaChat = require("../handlers/ia/chat");
const SEG = require("../config/seguranca");

const CANAL_LOG_DM = process.env.CANAL_LOG_DM || "1525885595015053424";

async function salvarDMUsuario({ userId, userTag, content, messageId }) {
  if (!supabase) return null;
  try {
    const sb = ensure();
    const { data, error } = await sb.from("dm_mensagens").insert({
      user_id: userId,
      user_tag: userTag,
      content: content || "",
      message_id: messageId || null,
      direction: "in",
    }).select("id").single();
    if (error) throw error;
    return data.id;
  } catch (err) {
    console.warn("[BOT HZ] salvarDMUsuario falhou:", err.message);
    return null;
  }
}

async function salvarRespostaBot({ userId, userTag, content, messageId }) {
  if (!supabase) return;
  try {
    const sb = ensure();
    await sb.from("dm_mensagens").insert({
      user_id: userId,
      user_tag: userTag,
      content: content || "",
      message_id: messageId || null,
      direction: "out",
    });
  } catch (err) {
    console.warn("[BOT HZ] salvarRespostaBot falhou:", err.message);
  }
}

/**
 * Executado no evento MessageCreate quando `!message.guild`.
 */
async function onDM(message) {
  try {
    if (message.author.bot) return;
    if (message.guild) return;

    await salvarDMUsuario({
      userId: message.author.id,
      userTag: message.author.tag,
      content: message.content,
      messageId: message.id,
    });

    const canal = await message.client.channels.fetch(CANAL_LOG_DM).catch(() => null);
    if (!canal) {
      console.warn("[BOT HZ] CANAL_LOG_DM não encontrado:", CANAL_LOG_DM);
      return;
    }

    const anexos = [...message.attachments.values()];
    const linksAnexos = anexos.map(a => a.url).join("\n");
    const conteudo = (message.content || "").trim() || (linksAnexos ? "_(sem texto)_" : "_(mensagem vazia)_");

    const embed = new EmbedBuilder()
      .setColor(0x9B59B6)
      .setAuthor({
        name: `${message.author.tag} (${message.author.id})`,
        iconURL: message.author.displayAvatarURL(),
      })
      .setTitle("📩 Nova mensagem no PV do bot")
      .setDescription(conteudo.slice(0, 4000))
      .addFields({
        name: "🕒 Data e horário",
        value: formatarDataHoraSegundos(message.createdAt),
        inline: false,
      })
      .setFooter({ text: `ID do usuário: ${message.author.id}` })
      .setTimestamp(message.createdAt);

    if (linksAnexos) {
      embed.addFields({ name: "📎 Anexos", value: linksAnexos.slice(0, 1024), inline: false });
    }

    const botao = new ButtonBuilder()
      .setCustomId(`dm:reply:${message.author.id}`)
      .setLabel("Responder")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("↩️");

    const msg = await canal.send({
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(botao)],
    });
    await registrarMensagemBot({ message: msg, kind: "guild", meta: { tipo: "dm_forward" } });

    // 🤖 IA responde o usuário automaticamente no PV (assuntos do setor / remoção / troca)
    if (SEG.ENABLED.iaChatDM && (message.content || "").trim()) {
      try {
        const resposta = await iaChat.responder(message.author.id, message.content.trim());
        if (resposta) {
          const dmChan = await message.author.createDM();
          const respEmb = new EmbedBuilder()
            .setColor(0x00A67D)
            .setAuthor({ name: "Central Mappers • Assistente", iconURL: message.client.user.displayAvatarURL() })
            .setDescription(resposta.slice(0, 4000))
            .setFooter({ text: "Resposta automática • um moderador poderá continuar o atendimento." });
          await dmChan.send({ embeds: [respEmb] });
          await salvarRespostaBot({
            userId: message.author.id, userTag: message.author.tag,
            content: resposta, messageId: null,
          });
        }
      } catch (e) { console.warn("[IA] auto-resposta DM falhou:", e.message); }
    }
  } catch (err) {
    console.error("[BOT HZ] dm.onDM erro:", err);
  }
}

/**
 * Abre o modal de resposta ao clicar em "Responder".
 */
async function abrirModalResposta(interaction) {
  const userId = interaction.customId.split(":")[2];
  const modal = new ModalBuilder()
    .setCustomId(`dm:replyModal:${userId}`)
    .setTitle("↩️ Responder no PV");

  const desc = new TextInputBuilder()
    .setCustomId("descricao")
    .setLabel("Sua resposta")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(4000)
    .setPlaceholder("Digite a resposta que será enviada no PV do usuário (até 4000 caracteres).");

  modal.addComponents(new ActionRowBuilder().addComponents(desc));
  await interaction.showModal(modal);
}

/**
 * Envia a resposta como DM para o usuário e loga.
 */
async function submitModalResposta(interaction) {
  const userId = interaction.customId.split(":")[2];
  const conteudo = interaction.fields.getTextInputValue("descricao").trim();

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  let user = null;
  try { user = await interaction.client.users.fetch(userId); }
  catch { return interaction.editReply("❌ Usuário não encontrado."); }

  const embed = new EmbedBuilder()
    .setColor(0x26A69A)
    .setAuthor({
      name: `Resposta de ${interaction.user.tag}`,
      iconURL: interaction.user.displayAvatarURL(),
    })
    .setDescription(conteudo.slice(0, 4000))
    .setTimestamp(new Date());

  try {
    const dm = await user.createDM();
    const msg = await dm.send({ embeds: [embed] });
    await registrarMensagemBot({ message: msg, kind: "dm", targetUserId: userId });
    await salvarRespostaBot({
      userId,
      userTag: user.tag,
      content: conteudo,
      messageId: msg.id,
    });
  } catch (err) {
    return interaction.editReply(`❌ Não foi possível enviar DM: ${err.message}`);
  }

  // Registra confirmação no canal de log
  try {
    const canal = await interaction.client.channels.fetch(CANAL_LOG_DM).catch(() => null);
    if (canal) {
      const confirm = new EmbedBuilder()
        .setColor(0x2ECC71)
        .setAuthor({
          name: `${interaction.user.tag} respondeu ${user.tag}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setDescription(conteudo.slice(0, 4000))
        .setFooter({ text: `ID do destinatário: ${userId}` })
        .setTimestamp(new Date());
      const msg = await canal.send({ embeds: [confirm] });
      await registrarMensagemBot({ message: msg, kind: "guild", meta: { tipo: "dm_reply_log" } });
    }
  } catch {}

  return interaction.editReply(`✅ Resposta enviada no PV de <@${userId}>.`);
}

module.exports = { onDM, abrirModalResposta, submitModalResposta };
