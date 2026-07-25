/**
 * Formata data no padrão dd/mm/aaaa, HH:MM
 */
function formatarDataHora(date = new Date()) {
  const dia  = String(date.getDate()).padStart(2, "0");
  const mes  = String(date.getMonth() + 1).padStart(2, "0");
  const ano  = date.getFullYear();
  const hora = String(date.getHours()).padStart(2, "0");
  const min  = String(date.getMinutes()).padStart(2, "0");
  return `${dia}/${mes}/${ano}, ${hora}:${min}`;
}

/**
 * Formata data no padrão dd/mm/aaaa, HH:MM:SS (com segundos)
 */
function formatarDataHoraSegundos(date = new Date()) {
  const dia  = String(date.getDate()).padStart(2, "0");
  const mes  = String(date.getMonth() + 1).padStart(2, "0");
  const ano  = date.getFullYear();
  const hora = String(date.getHours()).padStart(2, "0");
  const min  = String(date.getMinutes()).padStart(2, "0");
  const seg  = String(date.getSeconds()).padStart(2, "0");
  return `${dia}/${mes}/${ano}, ${hora}:${min}:${seg}`;
}

module.exports = { formatarDataHora, formatarDataHoraSegundos };
