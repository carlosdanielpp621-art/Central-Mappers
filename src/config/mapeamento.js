/**
 * Configuração do sistema de Mapeamento (cartão do usuário).
 */
module.exports = {
  // Canal onde os relatórios de Mapeamento aprovados são publicados
  CANAL_MAPEAMENTOS: process.env.CANAL_MAPEAMENTOS || "1523314577507483738",
  // Canal onde o painel semanal de desempenho dos mappers é publicado
  CANAL_DESEMPENHO: process.env.CANAL_DESEMPENHO || "1530261183603675186",
  // Horários (fuso America/Sao_Paulo) para as mensagens automáticas
  HORA_BOM_DIA: 6,      // 06:00
  HORA_BOA_NOITE: 23,   // 23:00
};
