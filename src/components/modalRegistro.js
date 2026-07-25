const {
  ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, StringSelectMenuBuilder,
} = require("discord.js");

/**
 * O Discord NÃO permite Select Menus dentro de Modals.
 * Solução: usamos dois Select Menus (Servidor + Cargo + ORG/CORP)
 * antes de abrir o Modal, e o Modal coleta apenas os campos de texto.
 *
 * Fluxo:
 *  1) Botão REGISTRE-SE → mensagem efêmera com Select "Servidor"
 *  2) Select Servidor → Select "Cargo"
 *  3) Select Cargo    → Select "ORG/CORP"
 *  4) Select ORG/CORP → abre o Modal com Nick, RG, Número, Idade, Level
 *  5) Submit do Modal → posta o relatório
 */

function selectServidor() {
  const select = new StringSelectMenuBuilder()
    .setCustomId("select_servidor")
    .setPlaceholder("Selecione o Servidor")
    .addOptions(
      { label: "Servidor 1", value: "Servidor 1" },
      { label: "Servidor 2", value: "Servidor 2" },
      { label: "Servidor 3", value: "Servidor 3" },
      { label: "Servidor 4", value: "Servidor 4" },
      { label: "Servidor 5", value: "Servidor 5" },
    );
  return new ActionRowBuilder().addComponents(select);
}

function selectCargo(servidor) {
  const select = new StringSelectMenuBuilder()
    .setCustomId(`select_cargo:${servidor}`)
    .setPlaceholder("Selecione o Cargo")
    .addOptions(
      { label: "Mapper(a)", value: "Mapper(a)" },
      { label: "Aprendiz",  value: "Aprendiz"  },
    );
  return new ActionRowBuilder().addComponents(select);
}

function selectOrg(servidor, cargo) {
  const select = new StringSelectMenuBuilder()
    .setCustomId(`select_org:${servidor}:${cargo}`)
    .setPlaceholder("Selecione ORG / CORP")
    .addOptions(
      { label: "Organização", value: "Organização" },
      { label: "Corporação",  value: "Corporação"  },
      { label: "Civil",       value: "Civil"       },
    );
  return new ActionRowBuilder().addComponents(select);
}

function construirModal(servidor, cargo, org) {
  const modal = new ModalBuilder()
    .setCustomId(`modal_cadastro:${servidor}:${cargo}:${org}`)
    .setTitle("📝 Cadastro de Mapper");

  const nick   = new TextInputBuilder().setCustomId("nick").setLabel("Nick").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(32);
  const rg     = new TextInputBuilder().setCustomId("rg").setLabel("RG").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(20);
  const numero = new TextInputBuilder().setCustomId("numero").setLabel("Número").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(20);
  const idade  = new TextInputBuilder().setCustomId("idade").setLabel("Idade").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(3);
  const level  = new TextInputBuilder().setCustomId("level").setLabel("Level").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(10);

  modal.addComponents(
    new ActionRowBuilder().addComponents(nick),
    new ActionRowBuilder().addComponents(rg),
    new ActionRowBuilder().addComponents(numero),
    new ActionRowBuilder().addComponents(idade),
    new ActionRowBuilder().addComponents(level),
  );
  return modal;
}

module.exports = { selectServidor, selectCargo, selectOrg, construirModal };
