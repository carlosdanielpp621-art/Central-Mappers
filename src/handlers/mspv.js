const { EmbedBuilder, MessageFlags } = require("discord.js");
const { registrarMensagemBot } = require("../utils/botMessages");

async function submitModal(interaction) {
  const descricao = interaction.fields.getTextInputValue("descricao").trim();
  const userId    = interaction.fields.getTextInputValue("user_id").trim();

  if (!/^\d{5,32}$/.test(userId)) {
    return interaction.reply({
      content: "❌ ID de usuário inválido. Cole apenas o ID numérico do Discord.",
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  let user = null;
  try {
    user = await interaction.client.users.fetch(userId);
  } catch {
    return interaction.editReply("❌ Usuário não encontrado. Verifique o ID.");
  }

  // Divide descrições muito longas (>4000) em várias embeds (limite 4096/embed).
  const LIM = 4000;
  const partes = [];
  let restante = descricao;
  while (restante.length > LIM) {
    let corte = restante.lastIndexOf("\n", LIM);
    if (corte < LIM * 0.5) corte = LIM;
    partes.push(restante.slice(0, corte));
    restante = restante.slice(corte).trimStart();
  }
  if (restante) partes.push(restante);

  const embeds = partes.map((p, i) => {
    const e = new EmbedBuilder().setColor(0x26A69A).setDescription(p);
    if (i === partes.length - 1) {
      e.setFooter({ text: `Enviado por ${interaction.user.tag}` }).setTimestamp(new Date());
    }
    return e;
  });

  try {
    const dm = await user.createDM();
    for (let i = 0; i < embeds.length; i += 10) {
      const msg = await dm.send({ embeds: embeds.slice(i, i + 10) });
      await registrarMensagemBot({ message: msg, kind: "dm", targetUserId: userId });
    }
  } catch (err) {
    return interaction.editReply(`❌ Não foi possível enviar DM para <@${userId}>: ${err.message}`);
  }

  return interaction.editReply(`✅ Mensagem enviada no PV de <@${userId}>.`);
}

module.exports = { submitModal };
