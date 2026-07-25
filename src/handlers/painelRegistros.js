const fs = require("fs");
const path = require("path");
const { construirPainelRegistros } = require("../components/painelRegistros");
const { listarTodosCadastros } = require("../database/db");

const DATA_DIR = path.join(__dirname, "..", "..", "data");
const REF_FILE = path.join(DATA_DIR, "painel_registros.json");

function _lerRef() {
  try {
    if (!fs.existsSync(REF_FILE)) return null;
    return JSON.parse(fs.readFileSync(REF_FILE, "utf8"));
  } catch { return null; }
}

function _salvarRef(ref) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(REF_FILE, JSON.stringify(ref, null, 2));
  } catch (e) {
    console.warn("[BOT HZ] Falha ao salvar ref do painel de registros:", e.message);
  }
}

function _filtrarPorServidor(cadastros, servidor) {
  if (!servidor) return cadastros;
  return (cadastros || []).filter(c => (c.servidor || "") === servidor);
}

async function postarPainelRegistros(channel, opts = {}) {
  const { servidor = null } = opts;
  const todos = await listarTodosCadastros().catch(() => []);
  const cadastros = _filtrarPorServidor(todos, servidor);
  const payload = construirPainelRegistros(cadastros, { servidor });
  const msg = await channel.send(payload);
  _salvarRef({ channelId: channel.id, messageId: msg.id, guildId: channel.guild?.id, servidor });
  try { await msg.pin().catch(() => {}); } catch {}
  return msg;
}

async function atualizarPainelRegistros(client) {
  const ref = _lerRef();
  if (!ref?.channelId || !ref?.messageId) return;
  try {
    const canal = await client.channels.fetch(ref.channelId).catch(() => null);
    if (!canal) return;
    const msg = await canal.messages.fetch(ref.messageId).catch(() => null);
    if (!msg) return;
    const todos = await listarTodosCadastros().catch(() => []);
    const cadastros = _filtrarPorServidor(todos, ref.servidor || null);
    await msg.edit(construirPainelRegistros(cadastros, { servidor: ref.servidor || null }));
  } catch (e) {
    console.warn("[BOT HZ] Falha ao atualizar painel de registros:", e.message);
  }
}

module.exports = { postarPainelRegistros, atualizarPainelRegistros };
