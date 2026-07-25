const { Events } = require("discord.js");
const mapeamentoWatcher = require("../handlers/mapeamentoWatcher");
const dm = require("../handlers/dm");
const seguranca = require("../handlers/seguranca");

module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    try {
      if (message.partial) {
        try { await message.fetch(); }
        catch (e) { console.warn("[BOT HZ] fetch partial msg falhou:", e.message); return; }
      }
      if (message.author?.bot) return;

      // DMs → forward para canal de log + IA
      if (!message.guild || message.channel?.type === 1 /* DM */) {
        await dm.onDM(message);
        return;
      }

      // 1) Segurança: se a mensagem for bloqueada (spam, link, palavrão, IA…),
      //    para o pipeline aqui — a punição já foi aplicada.
      const bloqueada = await seguranca.processarMensagem(message).catch(err => {
        console.warn("[SEG] pipeline falhou:", err.message); return false;
      });
      if (bloqueada) return;

      // 2) Watcher de mapeamento (cartão do usuário)
      await mapeamentoWatcher.execute(message);
    } catch (err) {
      console.error("[BOT HZ] messageCreate erro:", err);
    }
  },
};
