/**
 * Cliente Supabase (service role) — uso exclusivo server-side no bot.
 * Se as variáveis não estiverem configuradas, exporta null e o bot avisa.
 */
const { createClient } = require("@supabase/supabase-js");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase = null;
if (url && key) {
  supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  console.log("[BOT HZ] Supabase conectado.");
} else {
  console.warn("[BOT HZ] ⚠️ SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ausentes — funcionalidades de banco desativadas.");
}

function ensure() {
  if (!supabase) throw new Error("Supabase não configurado. Preencha SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.");
  return supabase;
}

module.exports = { supabase, ensure };
