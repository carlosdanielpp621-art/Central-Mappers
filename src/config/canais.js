/**
 * IDs dos canais utilizados pelos comandos administrativos.
 * Podem ser sobrescritos pelo .env.
 */
module.exports = {
  RELATORIOS: process.env.CANAL_RELATORIOS || "1522034448701325342",
  AUSENCIAS: process.env.CANAL_AUSENCIAS || "1523303515907297430",
  COMUNICACAO: process.env.CANAL_COMUNICACAO || "1522585419227729990",
  INCLUSAO: process.env.CANAL_INCLUSAO || "1523304381083160757",
  REMOCAO: process.env.CANAL_REMOCAO || "1523304672390152223",
  PROMOCAO: process.env.CANAL_PROMOCAO || "1523316127827099810",
  REBAIXAMENTO: process.env.CANAL_REBAIXAMENTO || "1523316395243213050",
  BLACKLIST: process.env.CANAL_BLACKLIST || "1523313441190711366",
  // Sistema de Mapeamento Liberado
  MAPEAMENTO_LIBERAR:   process.env.CANAL_MAPEAMENTO_LIBERAR   || "1529896283672805498",
  MAPEAMENTO_LIBERADOS: process.env.CANAL_MAPEAMENTO_LIBERADOS || "1529897447197769929",
  MAPEAMENTO_ASSUMIDOS: process.env.CANAL_MAPEAMENTO_ASSUMIDOS || "1529898530075054212",
  // Cargo mencionado ao assumir um mapeamento
  CARGO_EQUIPE_MAPPERS: process.env.CARGO_EQUIPE_MAPPERS       || "1521888680388595912",

  // Sistema de Advertências
  ADVERTENCIAS_PAINEL:  process.env.CANAL_ADVERTENCIAS_PAINEL  || "1530282310803521616",
  ADVERTENCIAS_LOG:     process.env.CANAL_ADVERTENCIAS_LOG     || "1530282132814041148",

  // Painel de verificação de mapeamento
  VERIFICAR_MAPEAMENTO: process.env.CANAL_VERIFICAR_MAPEAMENTO || "1530283484650668062",

  // Canais /mods por servidor
  MODS_SERVIDOR_1:      process.env.CANAL_MODS_SERVIDOR_1      || "1522585864444579860",
  MODS_SERVIDOR_4:      process.env.CANAL_MODS_SERVIDOR_4      || "1530298895941370096",

  // === v4 ===
  // Canal 📢┇informativos — recebe o comando /Mapper RG nivel (0=remover, 1=cargo)
  INFORMATIVOS:         process.env.CANAL_INFORMATIVOS         || "TODO_PREENCHER_INFORMATIVOS",
  // Canal de logs de segurança (anti-raid / anti-nuke / IA / infrações)
  SEGURANCA_LOG:        process.env.CANAL_SEGURANCA_LOG        || process.env.CANAL_ADVERTENCIAS_LOG || "1530282132814041148",
  // Cargo(s) que recebem DM em caso de invasão/nuke (separar por vírgula)
  ADMINS_ALERTA:        (process.env.CARGOS_ADMINS_ALERTA || "").split(",").map(s => s.trim()).filter(Boolean),
  // Cargo Mapper — usado para promover via /Mapper RG 1
  CARGO_MAPPER:         process.env.CARGO_MAPPER               || "1521888680388595912",
};
