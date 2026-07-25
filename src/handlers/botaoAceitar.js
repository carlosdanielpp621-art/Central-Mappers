const { buscarPorId, atualizarCadastro } = require("../database/db");
const { construirEmbedRelatorio, botoesRelatorio } = require("../components/embedRelatorio");
const { construirCartaoUsuario } = require("../components/cartao");
const { atualizarPainelRegistros } = require("./painelRegistros");
const servidores = require("../config/servidores");
const TAGS = require("../config/tags");
const { PermissionFlagsBits, ChannelType, OverwriteType } = require("discord.js");

module.exports = async function botaoAceitar(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)) {
    return interaction.reply({ content: "❌ Você não tem permissão para aprovar cadastros.", ephemeral: true });
  }

  const id = Number(interaction.customId.split(":")[1]);
  const cadastro = await buscarPorId(id).catch(() => null);
  if (!cadastro) return interaction.reply({ content: "❌ Cadastro não encontrado.", ephemeral: true });
  if (cadastro.status !== "Pendente") {
    return interaction.reply({ content: `⚠️ Este cadastro já foi **${cadastro.status}**.`, ephemeral: true });
  }

  await interaction.deferUpdate();

  const cfg = servidores[cadastro.servidor];
  if (!cfg || !cfg.disponivel) {
    return interaction.followUp({
      content: `⚠️ O **${cadastro.servidor}** ainda não está disponível. Configure os IDs de cargo em \`src/config/servidores.js\`.`,
      ephemeral: true,
    });
  }

  const cargoId = cfg.cargos[cadastro.cargoNome];
  if (!cargoId) {
    return interaction.followUp({
      content: `⚠️ Cargo **${cadastro.cargoNome}** não configurado para **${cadastro.servidor}**.`,
      ephemeral: true,
    });
  }

  // 1) Atualiza o status no banco e o relatório IMEDIATAMENTE, antes das
  //    operações lentas (fetch de membro, aplicar cargo, criar canal, DM).
  let atualizado;
  try {
    atualizado = await atualizarCadastro(id, {
      status: "Aprovado",
      responsavelId: interaction.user.id,
    });
  } catch (e) {
    console.error("[BOT HZ] Erro ao atualizar cadastro:", e);
    return interaction.followUp({
      content: `❌ Erro ao atualizar cadastro: \`${e.message}\``,
      ephemeral: true,
    });
  }

  const embed = construirEmbedRelatorio(atualizado);
  const linha = botoesRelatorio(id, { desabilitar: true });
  await interaction.editReply({ embeds: [embed], components: [linha] });
  atualizarPainelRegistros(interaction.client).catch(() => {});

  // 2) Executa cargo/apelido/canal/DM em segundo plano — sem travar o relatório.
  (async () => {
    let canalCriadoId = null;
    try {
      const membro = await interaction.guild.members.fetch(cadastro.discordId);
      await membro.roles.add(cargoId, `Cadastro #${cadastro.codigo} aprovado por ${interaction.user.tag}`);

      // Tag automática do servidor (Servidor 1 / Servidor 4)
      try {
        const tagId = TAGS[cadastro.servidor];
        if (tagId && !membro.roles.cache.has(tagId)) {
          await membro.roles.add(tagId, `Tag do ${cadastro.servidor}`);
        }
      } catch (e) { console.warn("[BOT HZ] Falha ao aplicar tag do servidor:", e.message); }


      const superscriptMap = { 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵" };
      const serverNumber = cadastro.servidor.match(/(\d+)/)?.[1];
      const apelido = `ℍ${superscriptMap[serverNumber] || serverNumber || ""} ${cadastro.nick}`;

      const botMember = interaction.guild.members.me;
      const podeAlterarApelido = botMember?.permissions?.has(PermissionFlagsBits.ManageNicknames) && membro.manageable;

      if (podeAlterarApelido) {
        try { await membro.setNickname(apelido, `Cadastro #${cadastro.codigo} aprovado`); }
        catch (e) { console.warn("[BOT HZ] Não foi possível alterar o apelido:", e.message); }
      }

      if (cfg.categoria) {
        try {
          const categoria = await interaction.guild.channels.fetch(cfg.categoria).catch(() => null);
          if (categoria && categoria.type === ChannelType.GuildCategory && botMember?.permissions?.has(PermissionFlagsBits.ManageChannels)) {
            const canal = await interaction.guild.channels.create({
              name: `🔵┇${cadastro.nick}`,
              type: ChannelType.GuildText,
              parent: categoria.id,
              reason: `Canal do cadastro #${cadastro.codigo} (${cadastro.nick})`,
              permissionOverwrites: [
                { id: interaction.guild.roles.everyone.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
                { id: membro.id, type: OverwriteType.Member, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
              ],
            });
            canalCriadoId = canal.id;

            // Envia o painel "Cartão" dentro do canal do usuário
            try {
              const cartao = construirCartaoUsuario(atualizado, membro);
              const msg = await canal.send({ content: `<@${membro.id}>`, ...cartao });
              await msg.pin().catch(() => {});
            } catch (e) {
              console.warn("[BOT HZ] Falha ao enviar cartão:", e.message);
            }
          }
        } catch (e) { console.warn("[BOT HZ] Não foi possível criar o canal do usuário:", e.message); }
      }

      // Persiste o canal criado (se houver) e atualiza painel de novo.
      if (canalCriadoId) {
        try {
          await atualizarCadastro(id, { canalId: canalCriadoId });
          atualizarPainelRegistros(interaction.client).catch(() => {});
        } catch (e) {
          console.warn("[BOT HZ] Falha ao salvar canalId:", e.message);
        }
      }

      await membro.send(`✅ Seu cadastro **#${cadastro.codigo}** em **${cadastro.servidor}** foi **APROVADO** por ${interaction.user}. Bem-vindo(a)!`).catch(() => {});

      // 📢 Anuncia in-game o comando /Mapper RG 1 (dar cargo) no canal #informativos
      try {
        const CANAIS = require("../config/canais");
        const canalInf = await interaction.client.channels.fetch(CANAIS.INFORMATIVOS).catch(() => null);
        if (canalInf?.isTextBased?.()) {
          await canalInf.send({
            content: [
              "🎉 **Novo Mapper aprovado**",
              `👤 **${cadastro.nick}** (<@${cadastro.discordId}>)`,
              `🎮 Servidor: **${cadastro.servidor}** — 🆔 RG: **${cadastro.rg}**`,
              "",
              "Comando in-game para atribuir o cargo:",
              `\`/Mapper ${cadastro.rg} 1\``,
            ].join("\n"),
          });
        }
      } catch (e) { console.warn("[ACEITAR] anúncio /Mapper 1:", e.message); }
    } catch (e) {
      console.error("[BOT HZ] Erro ao aplicar cargo/apelido em segundo plano:", e);
      interaction.followUp({
        content: `⚠️ Cadastro aprovado, mas houve erro ao aplicar cargo/apelido: \`${e.message}\`. Verifique se o cargo do bot está acima do cargo alvo.`,
        ephemeral: true,
      }).catch(() => {});
    }
  })();
};
