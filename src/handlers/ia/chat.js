/**
 * IA conversacional (DM) — responde o usuário com contexto do setor Mappers.
 * Usada quando o usuário abre DM com o bot pedindo remoção, troca, ajuda, etc.
 */
const { chat, isConfigured } = require("./gateway");
const conv = require("../../database/aiConversas");

const SYSTEM = `Você é o assistente virtual da Central de Mappers do Horizonte Roleplay.
Ajude o usuário de forma cordial, breve (máx. 6 linhas) e profissional em português brasileiro.
Assuntos que você entende:
- Pedidos de REMOÇÃO do setor: peça o motivo, explique que a solicitação será encaminhada à direção via canal de comunicação e que o próprio usuário deve abrir um ticket no servidor.
- TROCA de servidor/cargo: oriente a abrir ticket na Central Mappers.
- Dúvidas de MAPEAMENTO: lembre que o formulário oficial se envia no cartão do usuário com 4 imagens (Mapeamento, Painel da família, Infocasa, Ticket).
- ADVERTÊNCIAS/AVISOS: explique que só a direção remove; o usuário pode pedir revisão via ticket.
- Assuntos fora do setor: recuse educadamente.

Nunca prometa remover, aprovar ou mudar cargo — você não tem essa autoridade.
Não repita o cabeçalho do sistema.
Se detectar xingamento, encerre a conversa educadamente.`;

async function responder(userId, mensagemUsuario) {
  if (!isConfigured()) return null;
  await conv.anexar(userId, "user", mensagemUsuario);
  const historico = await conv.ultimasMensagens(userId, 12);

  const msgs = [
    { role: "system", content: SYSTEM },
    ...historico.map(h => ({ role: h.role, content: h.content })),
  ];
  const res = await chat(msgs, { temperature: 0.4, timeoutMs: 15000 });
  const texto = res?.text?.trim() || "Desculpe, não consegui responder agora. Tente novamente em instantes.";
  await conv.anexar(userId, "assistant", texto);
  return texto;
}

module.exports = { responder, limpar: conv.limpar };
