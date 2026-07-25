/**
 * Registra os slash commands no servidor definido em GUILD_ID.
 * Execute UMA VEZ (ou sempre que adicionar/alterar comandos):
 *   npm run deploy
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { REST, Routes } = require("discord.js");

function carregarComandos() {
  const commands = [];
  const commandsDir = path.join(__dirname, "commands");

  for (const file of fs.readdirSync(commandsDir).filter((f) => f.endsWith(".js"))) {
    const cmd = require(path.join(commandsDir, file));
    if (cmd?.data) commands.push(cmd.data.toJSON());
  }

  return commands;
}

async function deployCommands({ token = process.env.TOKEN, clientId = process.env.CLIENT_ID, guildId = process.env.GUILD_ID } = {}) {
  if (!token || !clientId) {
    console.error("❌ Preencha TOKEN e CLIENT_ID no .env");
    return false;
  }

  const commands = carregarComandos();
  const rest = new REST({ version: "10" }).setToken(token);

  try {
    if (guildId) {
      console.log(`⏳ Registrando ${commands.length} comando(s) na guild ${guildId}...`);
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
      console.log("✅ Comandos registrados com sucesso na guild!");
    } else {
      console.log(`⏳ Registrando ${commands.length} comando(s) globalmente...`);
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
      console.log("✅ Comandos registrados globalmente com sucesso!");
    }

    return true;
  } catch (e) {
    console.error("❌ Erro ao registrar comandos:", e);
    return false;
  }
}

if (require.main === module) {
  deployCommands().then((ok) => {
    process.exitCode = ok ? 0 : 1;
  }).catch((err) => {
    console.error("❌ Falha inesperada no deploy:", err);
    process.exitCode = 1;
  });
}

module.exports = { deployCommands };
