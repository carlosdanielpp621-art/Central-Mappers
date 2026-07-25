const {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require("discord.js");
const { buscar, buscarPorId, removerCadastro } = require("../database/db");
const { atualizarPainelRegistros } = require("../handlers/painelRegistros");
const servidores = require("../config/servidores");

const pendentes = new Map(); // key -> {codigo, motivo}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("removercadastro")
    .setDescription("Remove um cadastro: apaga o cartão, tira apelido/cargo, expulsa e limpa do banco.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption(o => o.setName("cadastro").setDescription("ID do cadastro (ex: 1, 2, 3...)"))
    .addStringOption(o => o.setName("nick").setDescription("Nick do usuário"))
    .addStringOption(o => o.setName("rg").setDescription("RG do usuário"))
    .addUserOption  (o => o.setName("discord").setDescription("Usuário do Discord"))
    .addStringOption(o => o.setName("motivo").setDescription("Motivo (opcional)").setMaxLength(300)),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({ content: "❌ Sem permissão.", flags: MessageFlags.Ephemeral });
    }

    const codigo  = interaction.options.getString("cadastro");
    const nick    = interaction.options.getString("nick");
    const rg      = interaction.options.getString("rg");
    const discord = interaction.options.getUser("discord");
    const motivo  = interaction.options.getString("motivo") || "Removido por um administrador";

    if (!codigo && !nick && !rg && !discord) {
      return interaction.reply({
        content: "⚠️ Informe pelo menos uma opção: **cadastro**, **nick**, **rg** ou **discord**.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    let alvo = null;
    try {
      if (codigo) alvo = await buscarPorId(codigo);
      if (!alvo) {
        const lista = await buscar({ codigo, nick, rg, discordId: discord?.id });
        if (lista.length > 1) {
          return interaction.editReply(`⚠️ ${lista.length} cadastros encontrados. Refine (use o ID do cadastro).`);
        }
        alvo = lista[0];
      }
    } catch (e) {
      return interaction.editReply(`❌ Erro na consulta: \`${e.message}\``);
    }
    if (!alvo) return interaction.editReply("🔍 Nenhum cadastro encontrado.");

    const key = `rc:${interaction.id}`;
    pendentes.set(key, { codigo: alvo.codigo, motivo });
    setTimeout(() => pendentes.delete(key), 60_000);

    const preview = new EmbedBuilder()
      .setColor(0xE74C3C)
      .setTitle("⚠️ Confirmar remoção de cadastro")
      .setDescription(
        `Isto irá:\n` +
        `• 🗑️ Apagar o **cartão/canal** do usuário\n` +
        `• 🎭 Remover **apelido** e o **cargo** do servidor\n` +
        `• 🚪 **Expulsar** o usuário do servidor\n` +
        `• 💾 Remover o cadastro do **banco de dados**\n\n` +
        `**Cadastro:** #${alvo.codigo}\n` +
        `**Nick:** ${alvo.nick}\n` +
        `**RG:** ${alvo.rg}\n` +
        `**Servidor:** ${alvo.servidor}\n` +
        `**Discord:** <@${alvo.discordId}>\n` +
        `**Motivo:** ${motivo}`
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`rc:ok:${key}`).setStyle(ButtonStyle.Danger).setLabel("Remover").setEmoji("🗑️"),
      new ButtonBuilder().setCustomId(`rc:no:${key}`).setStyle(ButtonStyle.Secondary).setLabel("Cancelar"),
    );

    return interaction.editReply({ embeds: [preview], components: [row] });
  },

  pendentes,
  async confirmar(interaction) {
    const key = interaction.customId.split(":").slice(2).join(":");
    const pend = pendentes.get(key);
    if (!pend) {
      return interaction.reply({ content: "⌛ Confirmação expirada. Rode `/removercadastro` de novo.", flags: MessageFlags.Ephemeral });
    }
    pendentes.delete(key);
    await interaction.deferUpdate();

    const cadastro = await buscarPorId(pend.codigo).catch(() => null);
    if (!cadastro) {
      return interaction.editReply({ content: "❌ Cadastro não existe mais.", embeds: [], components: [] });
    }

    const guild = interaction.guild;
    const erros = [];

    // 1) Apaga canal (cartão)
    if (cadastro.canalId) {
      try {
        const canal = await guild.channels.fetch(cadastro.canalId).catch(() => null);
        if (canal) await canal.delete(`Remoção do cadastro #${cadastro.codigo} por ${interaction.user.tag}`);
      } catch (e) { erros.push(`canal: ${e.message}`); }
    }

    // 2) Remove cargo / apelido / kick
    try {
      const membro = await guild.members.fetch(cadastro.discordId).catch(() => null);
      if (membro) {
        const cfg = servidores[cadastro.servidor];
        const cargoId = cfg?.cargos?.[cadastro.cargoNome];
        if (cargoId && membro.roles.cache.has(cargoId)) {
          await membro.roles.remove(cargoId, `Remoção cadastro #${cadastro.codigo}`).catch(e => erros.push(`cargo: ${e.message}`));
        }
        if (membro.manageable && membro.nickname) {
          await membro.setNickname(null, `Remoção cadastro #${cadastro.codigo}`).catch(e => erros.push(`apelido: ${e.message}`));
        }
        await membro.send(`⚠️ Seu cadastro **#${cadastro.codigo}** em **${cadastro.servidor}** foi **removido**.\nMotivo: ${pend.motivo}`).catch(() => {});
        if (membro.kickable) {
          await membro.kick(`Cadastro #${cadastro.codigo} removido: ${pend.motivo}`).catch(e => erros.push(`kick: ${e.message}`));
        } else {
          erros.push("kick: bot não pode expulsar este membro");
        }
      }
    } catch (e) { erros.push(`membro: ${e.message}`); }

    // 3) Remove do banco
    try { await removerCadastro(cadastro.codigo); }
    catch (e) { erros.push(`db: ${e.message}`); }

    atualizarPainelRegistros(interaction.client).catch(() => {});

    const ok = new EmbedBuilder()
      .setColor(erros.length ? 0xF1C40F : 0x2ECC71)
      .setTitle(erros.length ? "⚠️ Remoção concluída com avisos" : "✅ Cadastro removido")
      .setDescription(
        `Cadastro **#${cadastro.codigo}** (${cadastro.nick}) removido.\n` +
        (erros.length ? `\n**Avisos:**\n• ${erros.join("\n• ")}` : "")
      );
    return interaction.editReply({ embeds: [ok], components: [] });
  },

  async cancelar(interaction) {
    const key = interaction.customId.split(":").slice(2).join(":");
    pendentes.delete(key);
    await interaction.update({ content: "❎ Remoção cancelada.", embeds: [], components: [] });
  },
};
