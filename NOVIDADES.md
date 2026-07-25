# Novidades

## v2.1

### `/relatorio`
- Continua **visível apenas para quem executa** (resposta ephemeral).

### `/mspv` (novo)
- Abre um formulário com:
  - **Descrição** — até 4000 caracteres
  - **ID do usuário** — destinatário
- Envia a mensagem diretamente no **PV** do usuário.
- Requer permissão *Gerenciar Mensagens*.

### `/reset opcao:<1|2|3|4> senha:<criarp55>` (novo)
- **Somente administradores**. Senha obrigatória: `criarp55`.
- Opção **1** — apaga **todos os cadastros** do Supabase.
- Opção **2** — apaga **todos os mapeamentos** (registros + imagens) do Supabase.
- Opção **3** — apaga **todas as mensagens do bot no PV dos usuários** (rastreadas em `bot_messages`).
- Opção **4** — apaga **todas as mensagens enviadas pelo bot em canais** (rastreadas em `bot_messages`).
- Senha incorreta → o comando não executa.

### Forward de DMs
- Qualquer mensagem enviada no **PV do bot** é reencaminhada para o canal
  **`1525885595015053424`** (configurável via `CANAL_LOG_DM`).
- Mostra: nome do usuário, ID, conteúdo, data/horário, anexos.
- Botão **Responder** abre um modal e envia a resposta direto no PV do usuário.
- Todo o histórico é salvo em `dm_mensagens`.

## Novas tabelas no Supabase
Rode `supabase/schema_extra.sql` uma vez no SQL Editor:
- `bot_messages` — log de mensagens enviadas pelo bot (para o /reset).
- `dm_mensagens` — histórico de DMs (in/out).

## Deploy
Depois de atualizar os arquivos:
```
npm install
npm run deploy   # registra os novos slash commands
npm start
```
