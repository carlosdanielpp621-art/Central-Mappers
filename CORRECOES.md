# Correções aplicadas — BOT HZ

## /ms
- Removido o campo de **Título** do modal.
- Descrição agora aceita **até 8000 caracteres** (2 campos de 4000, limite máx. do Discord por campo).
- Embed publicado **sem título** e **sem imagem** do bot.
- Se a descrição ultrapassar 4000 caracteres, é dividida automaticamente em várias embeds.

## /mshz
- Removido o campo de **Título** do modal.
- Descrição aceita **até 8000 caracteres** (2 campos de 4000).
- Embed publicado **sem título** e **sem thumbnail/imagem do bot**.
- **Arquivos são enviados em uma mensagem separada, DEPOIS do painel** (não mais junto).
- Botão **"Confirmar leitura" removido**.
- Mantidas as opções de imagens (até 10) e arquivos (até 10).

## /mapeamento
- Nova opção **servidor** com os valores: `Servidor 1`, `Servidor 2`, `Servidor 3`, `Servidor 4`, `Servidor 5`.
- Filtro por servidor combinável com `id` e `nick`.
- Embed do mapeamento agora exibe o campo **🎮 Servidor**.
- Vídeos armazenados são listados em mensagem separada após o embed.

## /relatorio
- Nova opção **servidor** (choices).
- Relatório (Hoje / Semana / Mês) e Ranking filtráveis por servidor.
- Título/descrição das embeds indicam o servidor filtrado.

## /painelregistros
- Nova opção **servidor** (choices).
- O painel gerado só mostra cadastros do servidor escolhido (quando informado).
- Ao atualizar automaticamente, mantém o filtro.

## Ausência
- Comunicado público de ausência aprovada agora inclui **🌐 Servidor**.
- Modal já capturava o servidor; agora ele é exibido no anúncio.

## Cartão / Mapeamento no canal do usuário
- Limite mínimo **4 mídias** e máximo **6 mídias** por postagem.
- O usuário pode enviar **até 2 vídeos** (mínimo 1 minuto quando o Discord expõe a duração) no lugar de imagens.
- Todas as mídias (imagens + vídeos) são salvas no Supabase em `imagens_urls`.
- O embed no canal central mostra a contagem de imagens/vídeos, e os vídeos aparecem em mensagem separada.
- Texto do formulário atualizado com as novas regras.
