# BOT HZ — Horizonte Roleplay • Central Mappers

Bot Discord profissional para a equipe de Mappers do Horizonte Roleplay.

## ✨ Recursos

- **/painelcadastro** — publica o painel público de cadastro (com botão REGISTRE-SE, fluxo por select menus + modal).
- **/consultar** — pesquisa cadastros por nick/RG/discord.
- **/ausencia** — abre o formulário para solicitar ausência (Servidor, Nick, RG, Id do Cadastro, Motivo).
- **/painel** — painel administrativo com 5 ações (Inclusão, Remoção, Promoção, Rebaixamento, Blacklist), modos **Manual** e **Automático** (busca pelo ID do Cadastro).
- **/ms** — comunicação geral (título + descrição) enviada para o canal escolhido.
- Logs de auditoria completos (mensagens, membros, cargos, canais, moderação).

## 🛡️ Anti-duplicação de cadastro

Um usuário só consegue enviar **um cadastro por servidor** com as mesmas informações (Discord, Nick e RG). Se ele tentar novamente, o bot bloqueia com mensagem clara. Regra reforçada por índices únicos no Supabase e por checagem antes do INSERT.

## 🚀 Instalação

```bash
npm install
cp .env.example .env  # ou edite o .env
npm run deploy         # registra os slash commands
npm start
```

Node **18+**.

## 🗄️ Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Copie a URL do projeto e a **service_role key** (Settings → API).
3. Preencha no `.env`:
   ```
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...
   ```
4. Abra o **SQL Editor** e execute `supabase/schema.sql`. Isso cria as tabelas:
   - `cadastros` — cadastros de mappers (migrado do JSON local)
   - `absences` — solicitações de ausência
   - `user_profiles` — equipe ativa
   - `blacklist` — lista negra
   - `admin_actions` — histórico de inclusões/remoções/promoções/rebaixamentos
   - Políticas RLS liberando escrita apenas para a `service_role` (usada pelo bot).
   - Índices únicos que garantem 1 cadastro por (discord_id, servidor) e 1 por (servidor, nick, rg).

## 📡 Canais

Configuráveis em `.env` (padrão em `src/config/canais.js`):

| Env | Uso |
|-----|-----|
| `CANAL_RELATORIOS` | Cadastros de mapper |
| `CANAL_AUSENCIAS` | Solicitações de ausência |
| `CANAL_COMUNICACAO` | Aprovação/reprovação de ausência |
| `CANAL_INCLUSAO` | Notificações de inclusão |
| `CANAL_REMOCAO` | Notificações de remoção |
| `CANAL_PROMOCAO` | Notificações de promoção |
| `CANAL_REBAIXAMENTO` | Notificações de rebaixamento |
| `CANAL_BLACKLIST` | Notificações de blacklist |

## 🧩 Estrutura

```
src/
├─ commands/       ausencia, painel, ms, painelcadastro, consultar
├─ components/     embeds e painéis públicos
├─ config/         servidores.js, canais.js
├─ database/       supabase.js (client), db.js (cadastros)
├─ events/         interactionCreate, ready, auditLogs
├─ handlers/       ausencia/, painel/, ms/, cadastro (registro/aceitar/recusar)
└─ utils/          formatData, logger
supabase/
└─ schema.sql      migração completa (tabelas + índices + RLS)
```
