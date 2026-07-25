# Atualização v4 — Central Mappers (Bot HZ)

## O que mudou

### 🗂️ Cartão do usuário / Botão "Copiar formulário"
- Botão agora responde de forma **efêmera** com o formulário dentro de um bloco de código para copiar em um clique (mobile + desktop).
- Watcher do cartão passa a **monitorar todas as mensagens** do canal do usuário:
  - Mensagens de **terceiros** no cartão são **apagadas** automaticamente.
  - Formulário aceito mesmo com **imagens cortadas** — o que conta é ter os 4 prints (Mapeamento, Painel da família, Infocasa, Ticket). Até **2 vídeos ≥ 1 min** substituem imagens (máx. 6 mídias).
  - Se o formulário estiver errado, a mensagem é marcada com ❌ e **apagada junto com os anexos**, e o usuário recebe uma **DM privada** com o erro exato e o modelo correto do formulário para reenvio.

### 🚫 Sistema de Advertências
- Ao atingir **3/3 advertências**, o usuário é removido do cargo, do apelido e expulso do servidor.
- O bot passa a enviar no canal **📢┇informativos** o comando in-game **`/Mapper RG 0`** para remoção.
- Novo cadastro aprovado gera também **`/Mapper RG 1`** no mesmo canal para atribuir o cargo de Mapper.

### 📊 Painel "Desempenho | Setor Mappers"
- Novo layout: `Nick[RG]` na coluna esquerda, `Mapeamento` na coluna direita.
- Só aparece quem tem **≥ 3 mapeamentos**.
- O painel é **editado** in-place — não cria nova mensagem a cada atualização (persistência via tabela `painel_state`).

### 🛡️ Sistema de Segurança Avançado
Novo módulo `src/handlers/seguranca/` — todas as infrações resultam em:
1. Mensagem apagada
2. Timeout (padrão 1h)
3. DM para o usuário explicando o motivo
4. Log no canal **SEGURANCA_LOG** + tabela `security_events`

Módulos:
- **Anti-Spam** (mais de 6 msg em 5s)
- **Anti-Flood** (mesma mensagem 3× em 15s)
- **Anti-Link** (whitelist configurável)
- **Anti-Convite** (bloqueia `discord.gg/…`)
- **Anti-Menção em massa** (≥ 6 menções por mensagem)
- **Anti-Caps Lock** (≥ 75% em mensagem de 12+ chars)
- **Anti-Palavrões** + heurística **+18/pornografia**
- **Anti-Raid** — detecta múltiplas entradas suspeitas, expulsa contas novas, sobe o nível de verificação por 10 min e alerta admins
- **Anti-Nuke** — detecta exclusão em massa de canais/cargos e permissões perigosas:
  - **Restaura** canais/cargos deletados
  - **Reverte** permissões perigosas concedidas
  - **Bane** o executor após ≥ 3 ações em 20s
  - Alerta o canal de segurança + DM para os cargos configurados em `CARGOS_ADMINS_ALERTA`

### 🤖 Inteligência Artificial (Lovable AI Gateway • Gemini)
- **IA de moderação** — analisa texto **e imagens** enviadas nos canais. Classifica em `safe/low/medium/high/critical`. `critical` (pornografia, nazismo, ameaça, doxxing) resulta em **banimento** automático.
- **IA no PV** — quando o usuário abre DM com o bot (pedido de remoção, troca de servidor, dúvida do setor), a IA responde educadamente, mantém contexto da conversa (tabela `ai_conversations`) e recusa assuntos fora do setor. Todo o histórico continua sendo espelhado para os moderadores no canal de log de DM.

## 🗄️ Banco de dados
Migrações executadas (Supabase — projeto `jingfefihssragmwywej`):
- `security_events`
- `painel_state`
- `ai_conversations`

Todas com `service_role` habilitado; RLS ativado.

## ⚙️ Configuração (`.env`)
Veja `.env.example`. **Obrigatório** preencher antes de subir:
- `CANAL_INFORMATIVOS` — id do canal 📢┇informativos
- `CANAL_SEGURANCA_LOG` — id do canal de logs de segurança
- `CARGOS_ADMINS_ALERTA` — ids (separados por vírgula) dos cargos que recebem DM em invasão

`LOVABLE_API_KEY` já está registrada no Supabase Vault (secret existente).
