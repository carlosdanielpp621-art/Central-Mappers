// ============================================================
//  Handler: site → Discord (canal Central Mappers)
//  Escuta INSERT em public.site_postagens via Realtime e
//  publica um painel no canal, no mesmo estilo do /mshz.
// ============================================================
const { EmbedBuilder } = require("discord.js");
const { supabase } = require("../database/supabase");

const CANAL_CENTRAL_MAPPERS = "1522586233446989874";
const RODAPE = "Horizonte Roleplay • Central Mappers";
const COR = 0x1E90FF;

async function publicarPostagem(client, row) {
  try {
    const canal = await client.channels.fetch(CANAL_CENTRAL_MAPPERS).catch(() => null);
    if (!canal || !canal.isTextBased?.()) {
      console.warn("[SITE] Canal Central Mappers não encontrado.");
      return;
    }

    const descricao = String(row.descricao || "").trim();
    const imagens = Array.isArray(row.imagens) ? row.imagens : [];

    // Quebra descrição em até 4000 chars por embed (limite do Discord)
    const LIM = 4000;
    const partes = [];
    let resto = descricao;
    while (resto && resto.length > LIM) {
      let corte = resto.lastIndexOf("\n", LIM);
      if (corte < LIM * 0.5) corte = LIM;
      partes.push(resto.slice(0, corte));
      resto = resto.slice(corte).trimStart();
    }
    if (resto) partes.push(resto);
    if (!partes.length) partes.push("");

    const principal = new EmbedBuilder()
      .setColor(COR)
      .setFooter({ text: RODAPE })
      .setTimestamp(new Date());
    if (partes[0]) principal.setDescription(partes[0]);

    const embeds = [principal];
    for (let i = 1; i < partes.length; i++) {
      embeds.push(new EmbedBuilder().setColor(COR).setDescription(partes[i]));
    }

    // Primeira imagem no painel principal; segunda como embed extra com mesma URL agrupadora
    const urls = imagens.map(i => i.url).filter(Boolean);
    if (urls[0]) principal.setImage(urls[0]);
    if (urls.length > 1) {
      const AGRUPADOR = `https://horizonte.rp/site/${row.id}`;
      principal.setURL(AGRUPADOR);
      for (let i = 1; i < urls.length; i++) {
        embeds.push(new EmbedBuilder().setURL(AGRUPADOR).setImage(urls[i]));
      }
    }

    // Publica painel (até 10 embeds por mensagem)
    let firstMsgId = null;
    for (let i = 0; i < embeds.length; i += 10) {
      const msg = await canal.send({ embeds: embeds.slice(i, i + 10) });
      if (!firstMsgId) firstMsgId = msg.id;
    }

    // Marca no banco que já foi publicado
    if (supabase && firstMsgId) {
      await supabase
        .from("site_postagens")
        .update({
          status: "publicado",
          discord_message_id: firstMsgId,
          discord_channel_id: CANAL_CENTRAL_MAPPERS,
        })
        .eq("id", row.id);
    }

    console.log(`[SITE] Postagem ${row.id} publicada (${urls.length} imagem(ns)).`);
  } catch (err) {
    console.error("[SITE] Erro ao publicar postagem:", err);
  }
}

function iniciarSiteWatcher(client) {
  if (!supabase) {
    console.warn("[SITE] Supabase ausente — watcher desabilitado.");
    return;
  }

  const channel = supabase
    .channel("site_postagens_watcher")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "site_postagens" },
      (payload) => {
        const row = payload.new;
        if (!row || row.status === "publicado") return;
        publicarPostagem(client, row);
      },
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        console.log("[SITE] Realtime conectado — aguardando postagens do site.");
      }
    });

  // Fallback: a cada 30s pega pendentes (caso o Realtime caia)
  setInterval(async () => {
    try {
      const { data, error } = await supabase
        .from("site_postagens")
        .select("*")
        .eq("status", "pendente")
        .order("created_at", { ascending: true })
        .limit(5);
      if (error) throw error;
      for (const row of data || []) {
        await publicarPostagem(client, row);
      }
    } catch (err) {
      console.error("[SITE] Erro no fallback poll:", err.message);
    }
  }, 30_000);

  return channel;
}

module.exports = { iniciarSiteWatcher, publicarPostagem };
