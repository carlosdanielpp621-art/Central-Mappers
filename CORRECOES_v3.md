# Correções aplicadas nesta versão

## 1) Tag automática por servidor
- **Servidor 1** → cargo `1523314831392768072`
- **Servidor 4** → cargo `1530279714487271576`
- Aplicada ao aprovar novos cadastros em `src/handlers/botaoAceitar.js`.
- Backfill automático quando o bot fica online em `src/handlers/backfillTags.js`
  (percorre todos os cadastros aprovados e garante que a tag esteja aplicada).

## 2) Sistema de Advertências
- Painel automático em `1530282310803521616` (criado no `ready` se ainda não existir).
- Botões: **Aviso**, **Advertência**, **Remover advertência**.
- Fluxo **Aviso** (limite 2/2): seleciona usuário → escolhe nível → seleciona motivo
  entre as 9 opções fixas → registra e envia DM.
- Fluxo **Advertência** (limite 3/3): seleciona usuário → modal com motivo →
  escolhe nível → registra, envia DM e publica no canal `1530282132814041148`.
- Ao atingir **3/3**, o bot remove o cadastro (cargo, tag, apelido, expulsa)
  e publica no canal de log a linha `/tirarmapper <nick>` para execução em jogo.
- Motor de dados: tabela `advertencias` (`supabase/schema_advertencias.sql`).
- Remover advertência: seleciona o Mapper e remove a última advertência/aviso ativo.

## 3) `/ms` e `/mshz` — canais atualizados ao vivo
- `/mshz` já usa o seletor nativo do Discord (`addChannelOption`), então sempre
  mostra os canais atuais.
- `/ms` agora faz `guild.channels.fetch()` no momento em que o modal é enviado,
  garantindo que canais criados/renomeados aparecem imediatamente.

## 4) Painel de verificação de mapeamento (família VIP)
- Painel automático em `1530283484650668062` com botão **Verificar**.
- Formulário: Servidor (1 ou 4), ID da casa, data de vencimento da família VIP.
- Regra: cada casa aceita **2 mapeamentos** até o vencimento do VIP.
  Após o vencimento, o contador é reiniciado (nova janela liberada).
- Servidores 1 e 4 são independentes — o mesmo ID de casa nos dois é tratado
  como casas diferentes.
- Motor de dados: tabela `mapeamento_verificacao`
  (`supabase/schema_verificacao_mapeamento.sql`).

## 5) `/mods` (novo)
- Uso: `/mods servidor:<Servidor 1|Servidor 4> arquivo:<anexo>`
- Após rodar o comando, abre modal com **Descrição** (até 1000 caracteres).
- Publicação por servidor:
  - Servidor 1 → `1522585864444579860`
  - Servidor 4 → `1530298895941370096`

## Migrações Supabase
Rode no SQL Editor do seu projeto:
1. `supabase/schema_advertencias.sql`
2. `supabase/schema_verificacao_mapeamento.sql`
