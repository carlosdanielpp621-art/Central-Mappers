/**
 * Camada de dados — cadastros de mapper + mapeamentos.
 * Backend: Supabase.
 */
const { ensure } = require("./supabase");

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    codigo: row.codigo,
    servidor: row.servidor,
    nick: row.nick,
    rg: row.rg,
    cargoNome: row.cargo_nome,
    discordId: row.discord_id,
    discordTag: row.discord_tag,
    numero: row.numero,
    idade: row.idade,
    level: row.level,
    org: row.org,
    status: row.status,
    responsavelId: row.responsavel_id,
    canalId: row.canal_id,
    criadoEm: row.created_at,
    atualizadoEm: row.updated_at,
  };
}

async function jaExisteCadastro({ discordId, servidor, nick, rg }) {
  const sb = ensure();
  const { data: sameUser, error: e1 } = await sb
    .from("cadastros")
    .select("id, codigo, status, nick, rg")
    .eq("discord_id", discordId)
    .eq("servidor", servidor)
    .limit(1);
  if (e1) throw e1;
  if (sameUser && sameUser.length) return { motivo: "discord_servidor", cadastro: sameUser[0] };

  const { data: sameInfo, error: e2 } = await sb
    .from("cadastros")
    .select("id, codigo, discord_id")
    .eq("servidor", servidor)
    .ilike("nick", nick)
    .eq("rg", String(rg))
    .limit(1);
  if (e2) throw e2;
  if (sameInfo && sameInfo.length) return { motivo: "nick_rg", cadastro: sameInfo[0] };

  return null;
}

async function criarCadastro(dados) {
  const sb = ensure();
  const { data, error } = await sb
    .from("cadastros")
    .insert({
      servidor: dados.servidor,
      nick: dados.nick,
      rg: String(dados.rg),
      cargo_nome: dados.cargoNome,
      discord_id: dados.discordId,
      discord_tag: dados.discordTag,
      numero: dados.numero,
      idade: dados.idade,
      level: dados.level,
      org: dados.org,
    })
    .select()
    .single();
  if (error) throw error;
  return mapRow(data);
}

async function atualizarCadastro(codigo, patch) {
  const sb = ensure();
  const dbPatch = {};
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.responsavelId !== undefined) dbPatch.responsavel_id = patch.responsavelId;
  if (patch.canalId !== undefined) dbPatch.canal_id = patch.canalId;

  const executarUpdate = async (payload) => sb
    .from("cadastros")
    .update(payload)
    .eq("codigo", Number(codigo))
    .select()
    .single();

  let { data, error } = await executarUpdate(dbPatch);

  // Compatibilidade com bancos que ainda não rodaram o ALTER TABLE canal_id.
  // Assim o botão Aceitar continua funcionando e apenas deixa de salvar o ID do canal.
  if (error && dbPatch.canal_id !== undefined) {
    const msg = String(error.message || "").toLowerCase();
    const columnMissing = msg.includes("canal_id") || msg.includes("schema cache") || msg.includes("column");
    if (columnMissing) {
      const fallbackPatch = { ...dbPatch };
      delete fallbackPatch.canal_id;
      ({ data, error } = await executarUpdate(fallbackPatch));
    }
  }

  if (error) throw error;
  return mapRow(data);
}

async function buscarPorId(codigo) {
  const sb = ensure();
  const num = Number(codigo);
  if (!Number.isFinite(num)) return null;
  const { data, error } = await sb
    .from("cadastros")
    .select("*")
    .eq("codigo", num)
    .maybeSingle();
  if (error) throw error;
  return mapRow(data);
}

async function buscarPorCanal(canalId) {
  const sb = ensure();
  if (!canalId) return null;
  const { data, error } = await sb
    .from("cadastros")
    .select("*")
    .eq("canal_id", canalId)
    .maybeSingle();
  if (error) throw error;
  return mapRow(data);
}

async function listarCadastrosAprovados() {
  const sb = ensure();
  const { data, error } = await sb
    .from("cadastros")
    .select("*")
    .eq("status", "Aprovado");
  if (error) throw error;
  return (data || []).map(mapRow);
}

async function listarTodosCadastros() {
  const sb = ensure();
  const { data, error } = await sb
    .from("cadastros")
    .select("*")
    .order("codigo", { ascending: true });
  if (error) throw error;
  return (data || []).map(mapRow);
}

async function buscar({ codigo, nick, rg, discordId }) {
  const sb = ensure();
  let q = sb.from("cadastros").select("*").order("codigo", { ascending: true });
  if (codigo !== undefined && codigo !== null && String(codigo).trim() !== "") {
    const num = Number(codigo);
    q = q.eq("codigo", Number.isFinite(num) ? num : -1);
  }
  if (nick) q = q.ilike("nick", nick);
  if (rg) q = q.eq("rg", String(rg));
  if (discordId) q = q.eq("discord_id", discordId);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []).map(mapRow);
}

// ============ MAPEAMENTOS ============

async function registrarMapeamento(m) {
  const sb = ensure();
  const { data, error } = await sb
    .from("mapeamentos")
    .insert({
      cadastro_id: m.cadastroId,
      cadastro_codigo: m.cadastroCodigo,
      discord_id: m.discordId,
      discord_tag: m.discordTag,
      servidor: m.servidor,
      nick: m.nick,
      rg: m.rg,
      casa_id: m.casaId,
      responsavel_casa: m.responsavelCasa,
      alteracao: m.alteracao,
      data_horario: m.dataHorario,
      mapper_responsavel: m.mapperResponsavel,
      primeira_imagem_url: m.primeiraImagemUrl,
      mensagem_id: m.mensagemId,
      canal_id: m.canalId,
      imagens_urls: Array.isArray(m.imagensUrls) ? m.imagensUrls : (m.primeiraImagemUrl ? [m.primeiraImagemUrl] : []),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

function _agrupar(rows) {
  const map = new Map();
  for (const r of rows || []) {
    const chave = `${r.discord_id}|${r.rg}`;
    const atual = map.get(chave) || { discordId: r.discord_id, nick: r.nick, rg: r.rg, codigo: r.cadastro_codigo, total: 0 };
    atual.total += 1;
    map.set(chave, atual);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

async function estatisticasMapeamentos(servidor) {
  const sb = ensure();
  const agora = new Date();
  const inicioDia = new Date(agora); inicioDia.setHours(0, 0, 0, 0);
  const inicioSemana = new Date(agora); inicioSemana.setDate(agora.getDate() - 6); inicioSemana.setHours(0, 0, 0, 0);
  const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1, 0, 0, 0, 0);

  const carregar = async (desde) => {
    let q = sb
      .from("mapeamentos")
      .select("cadastro_codigo, discord_id, nick, rg, servidor, created_at")
      .gte("created_at", desde.toISOString());
    if (servidor) q = q.eq("servidor", servidor);
    const { data, error } = await q;
    if (error) throw error;
    return _agrupar(data);
  };

  const [dia, semana, mes] = await Promise.all([
    carregar(inicioDia),
    carregar(inicioSemana),
    carregar(inicioMes),
  ]);
  return { dia, semana, mes };
}

async function rankingMapeamentos(servidor) {
  const sb = ensure();
  let q = sb.from("mapeamentos").select("cadastro_codigo, discord_id, nick, rg, servidor");
  if (servidor) q = q.eq("servidor", servidor);
  const { data, error } = await q;
  if (error) throw error;
  return _agrupar(data);
}


module.exports = {
  jaExisteCadastro, criarCadastro, atualizarCadastro,
  buscarPorId, buscarPorCanal, buscar, listarCadastrosAprovados, listarTodosCadastros,
  registrarMapeamento, estatisticasMapeamentos, rankingMapeamentos,
};

// ============ REMOÇÃO DE CADASTRO ============

async function removerCadastro(codigo) {
  const sb = ensure();
  const num = Number(codigo);
  if (!Number.isFinite(num)) throw new Error("Código inválido.");
  const { data, error } = await sb
    .from("cadastros")
    .delete()
    .eq("codigo", num)
    .select()
    .maybeSingle();
  if (error) throw error;
  return mapRow(data);
}
module.exports.removerCadastro = removerCadastro;

// ============ CONSULTAS AUXILIARES DE MAPEAMENTOS ============

async function listarMapeamentosPorCasa(casaId, servidor) {
  const sb = ensure();
  if (!casaId) return [];
  let q = sb.from("mapeamentos").select("*").ilike("casa_id", String(casaId).trim());
  if (servidor) q = q.eq("servidor", servidor);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}

async function listarMapeamentosPorNick(nick, servidor) {
  const sb = ensure();
  if (!nick) return [];
  let q = sb.from("mapeamentos").select("*").ilike("nick", String(nick).trim());
  if (servidor) q = q.eq("servidor", servidor);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}

async function listarMapeamentosPorServidor(servidor) {
  const sb = ensure();
  if (!servidor) return [];
  const { data, error } = await sb
    .from("mapeamentos")
    .select("*")
    .eq("servidor", servidor)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

module.exports.listarMapeamentosPorCasa = listarMapeamentosPorCasa;
module.exports.listarMapeamentosPorNick = listarMapeamentosPorNick;
module.exports.listarMapeamentosPorServidor = listarMapeamentosPorServidor;

// ============================================================
//  MAPEAMENTOS LIBERADOS (sistema de liberação/assumir)
// ============================================================

async function criarMapeamentoLiberado(dados) {
  const sb = ensure();
  const { data, error } = await sb
    .from("mapeamentos_liberados")
    .insert({
      servidor: dados.servidor,
      responsavel_casa: dados.responsavelCasa,
      casa_id: String(dados.casaId),
      ticket_link: dados.ticketLink,
      liberado_por_id: dados.liberadoPorId,
      liberado_por_tag: dados.liberadoPorTag,
      status: "Pendente",
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function buscarMapeamentoLiberado(id) {
  const sb = ensure();
  if (!id) return null;
  const { data, error } = await sb
    .from("mapeamentos_liberados")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function atualizarMensagensMapeamentoLiberado(id, patch) {
  const sb = ensure();
  if (!id) return null;
  const dbPatch = {};
  if (patch.canalLiberadoId    !== undefined) dbPatch.canal_liberado_id    = patch.canalLiberadoId;
  if (patch.mensagemLiberadoId !== undefined) dbPatch.mensagem_liberado_id = patch.mensagemLiberadoId;
  if (patch.canalAssumidoId    !== undefined) dbPatch.canal_assumido_id    = patch.canalAssumidoId;
  if (patch.mensagemAssumidoId !== undefined) dbPatch.mensagem_assumido_id = patch.mensagemAssumidoId;
  if (!Object.keys(dbPatch).length) return null;
  const { data, error } = await sb
    .from("mapeamentos_liberados")
    .update(dbPatch)
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function assumirMapeamentoLiberado(id, dados) {
  const sb = ensure();
  // Atualiza SÓ se ainda estiver pendente (evita corrida entre dois cliques)
  const { data, error } = await sb
    .from("mapeamentos_liberados")
    .update({
      status: "Assumido",
      assumido_por_id: dados.assumidoPorId,
      assumido_por_tag: dados.assumidoPorTag,
      assumido_por_nick: dados.assumidoPorNick,
      assumido_em: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "Pendente")
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    // Já foi assumido — devolve o estado atual
    const atual = await buscarMapeamentoLiberado(id);
    const e = new Error("Este mapeamento já foi assumido.");
    e.jaAssumido = true;
    e.atual = atual;
    throw e;
  }
  return data;
}
// helper para o handler salvar IDs de mensagem após enviar
assumirMapeamentoLiberado.__salvarMensagem = atualizarMensagensMapeamentoLiberado;

module.exports.criarMapeamentoLiberado = criarMapeamentoLiberado;
module.exports.buscarMapeamentoLiberado = buscarMapeamentoLiberado;
module.exports.assumirMapeamentoLiberado = assumirMapeamentoLiberado;
module.exports.atualizarMensagensMapeamentoLiberado = atualizarMensagensMapeamentoLiberado;

