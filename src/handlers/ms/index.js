/**
 * /ms — Comunicação geral.
 *  1) modal com Descrição (2 partes, até 8000 caracteres)
 *  2) select menu com canais de texto do servidor
 *  3) envia embed formatado — SEM título e SEM imagem
 */
const {
  EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ChannelType, MessageFlags,
} = require("discord.js");
const { registrarMensagemBot } = require("../../utils/botMessages");

// pendente por usuário
const pendentes = new Map();

function juntarDescricao(p1, p2) {
  const a = (p1 || "").trim();
  const b = (p2 || "").trim();
  if (a && b) return `${a}\n\n${b}`;
  return a || b;
}

async function submitModal(interaction) {
  let titulo = "";
  try { titulo = (interaction.fields.getTextInputValue("titulo") || "").trim(); } catch {}
  const p1 = interaction.fields.getTextInputValue("descricao");
  let p2 = "";
  try { p2 = interaction.fields.getTextInputValue("descricao2") || ""; } catch {}
  const descricao = juntarDescricao(p1, p2);
  if (!descricao) {
    return interaction.reply({ content: "⚠️ Descrição vazia.", flags: MessageFlags.Ephemeral });
  }
  pendentes.set(interaction.user.id, { titulo, descricao, ts: Date.now() });

  // Busca a lista de canais ao vivo (garante que canais recém-criados/renomeados aparecem).
  let colecao;
  try {
    colecao = await interaction.guild.channels.fetch();
  } catch {
    colecao = interaction.guild.channels.cache;
  }
  const canais = [...colecao.values()]
    .filter(c => c && c.type === ChannelType.GuildText && c.viewable)
    .sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0))
    .slice(0, 25);

  if (!canais.length) {
    return interaction.reply({ content: "❌ Nenhum canal de texto disponível.", flags: MessageFlags.Ephemeral });
  }

  const select = new StringSelectMenuBuilder()
    .setCustomId("ms:select")
    .setPlaceholder("Selecione o canal de destino")
    .addOptions(canais.map(c => ({ label: `#${c.name}`.slice(0, 90), value: c.id, description: c.id })));

  await interaction.reply({
    content: `📣 ${titulo ? `**${titulo.slice(0, 200)}**\n` : ""}Escolha o canal para publicar a comunicação:`,
    components: [new ActionRowBuilder().addComponents(select)],
    flags: MessageFlags.Ephemeral,
  });
}

/**
 * Envia a descrição em uma ou mais embeds, respeitando o limite do Discord
 * (4096 chars por description). SEM título e SEM imagem.
 */
function construirEmbedsDescricao(descricao, titulo) {
  const LIM = 4000;
  // Junta o título (até 4000 chars) ao início da descrição — o Discord limita
  // setTitle() a 256 chars, então usamos o corpo da embed.
  const conteudo = titulo
    ? `**${titulo}**\n\n${descricao}`
    : descricao;

  const partes = [];
  let restante = conteudo;
  while (restante.length > LIM) {
    let corte = restante.lastIndexOf("\n", LIM);
    if (corte < LIM * 0.5) corte = LIM;
    partes.push(restante.slice(0, corte));
    restante = restante.slice(corte).trimStart();
  }
  if (restante) partes.push(restante);

  return partes.map((p, i) => {
    const e = new EmbedBuilder().setColor(0x26A69A).setDescription(p);
    if (i === partes.length - 1) {
      e.setFooter({ text: "Horizonte Roleplay • Central Mappers" }).setTimestamp(new Date());
    }
    return e;
  });
}

async function submitSelect(interaction) {
  const dados = pendentes.get(interaction.user.id);
  if (!dados) {
    return interaction.update({ content: "⚠️ Sessão expirada. Use `/ms` novamente.", components: [] });
  }
  const canalId = interaction.values[0];
  const canal = interaction.guild.channels.cache.get(canalId)
    || await interaction.guild.channels.fetch(canalId).catch(() => null);
  if (!canal) {
    return interaction.update({ content: "❌ Canal não encontrado.", components: [] });
  }

  const embeds = construirEmbedsDescricao(dados.descricao, dados.titulo);
  for (let i = 0; i < embeds.length; i += 10) {
    const msg = await canal.send({ embeds: embeds.slice(i, i + 10) });
    await registrarMensagemBot({ message: msg, kind: "guild", meta: { tipo: "ms" } });
  }
  pendentes.delete(interaction.user.id);

  await interaction.update({
    content: `✅ Comunicação enviada em <#${canalId}>.`,
    components: [],
  });
}

module.exports = { submitModal, submitSelect };
