require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client, Collection, GatewayIntentBits, Partials } = require("discord.js");

const lockFile = path.join(__dirname, "..", ".bot.lock");

function acquireSingleInstanceLock() {
  try {
    if (fs.existsSync(lockFile)) {
      const pid = fs.readFileSync(lockFile, "utf8").trim();
      if (pid) {
        try {
          process.kill(Number(pid), 0);
          console.error(`❌ Outra instância do bot já está rodando (PID ${pid}).`);
          process.exit(1);
        } catch {
          fs.unlinkSync(lockFile);
        }
      }
    }
    fs.writeFileSync(lockFile, String(process.pid));
    const cleanup = () => { try { fs.unlinkSync(lockFile); } catch {} };
    process.once("exit", cleanup);
    process.once("SIGINT", () => process.exit(0));
    process.once("SIGTERM", () => process.exit(0));
  } catch (err) {
    console.error("❌ Falha ao criar lock da instância:", err);
    process.exit(1);
  }
}

acquireSingleInstanceLock();

if (!process.env.TOKEN) {
  console.error("❌ TOKEN ausente no .env — copie .env.example para .env e preencha.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildIntegrations,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.DirectMessageReactions,
    GatewayIntentBits.DirectMessageTyping,
  ],
  partials: [
    Partials.Channel,
    Partials.GuildMember,
    Partials.User,
    Partials.Message,
    Partials.Reaction,
    Partials.ThreadMember,
    Partials.GuildScheduledEvent,
  ],
});

// Comandos
client.commands = new Collection();
const commandsDir = path.join(__dirname, "commands");
for (const file of fs.readdirSync(commandsDir).filter(f => f.endsWith(".js"))) {
  const cmd = require(path.join(commandsDir, file));
  if (cmd?.data?.name) client.commands.set(cmd.data.name, cmd);
}

// Eventos
const eventsDir = path.join(__dirname, "events");
for (const file of fs.readdirSync(eventsDir).filter(f => f.endsWith(".js"))) {
  const evt = require(path.join(eventsDir, file));
  if (evt.once) client.once(evt.name, (...args) => evt.execute(...args));
  else          client.on  (evt.name, (...args) => evt.execute(...args));
}

process.on("unhandledRejection", err => console.error("[BOT HZ] unhandledRejection:", err));
process.on("uncaughtException",  err => console.error("[BOT HZ] uncaughtException:",  err));

client.login(process.env.TOKEN);
