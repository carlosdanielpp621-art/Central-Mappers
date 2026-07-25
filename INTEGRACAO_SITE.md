# Integração Site ↔ Bot (Central Mappers)

## Como funciona
1. Usuário faz login em `index.html` via Supabase (`verify_site_login`).
2. Em `postagem.html`, envia descrição + 1–2 imagens.
   - Imagens vão para o bucket `site-mappers`.
   - Uma linha é criada em `public.site_postagens`.
3. O bot escuta INSERTs em `site_postagens` (Realtime) e publica
   um painel no canal **1522586233446989874** com rodapé
   *Horizonte Roleplay • Central Mappers* — mesmo estilo do `/mshz`.

## Credenciais padrão
- Nick: `Criarp`
- Senha: `criarp55`

Para criar novos usuários, rode no SQL Editor:
```sql
INSERT INTO public.site_users (nick, senha_hash, role)
VALUES ('NickNovo', crypt('senha-forte', gen_salt('bf')), 'user');
```

## Variáveis do bot (.env)
```
TOKEN=<token do bot>
SUPABASE_URL=https://jingfefihssragmwywej.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service role>
```

## Arquivos novos
- `src/handlers/siteWatcher.js` — escuta Realtime e publica no Discord.
- `supabase/schema_site.sql` — schema já aplicado em produção (referência).
- `src/events/ready.js` — agora chama `iniciarSiteWatcher(client)`.

## Site
- `supabase.js` — cria o cliente com URL + anon key.
- `script.js` — login (`doLogin`) + upload/postagem (`enviarPostagem`).
- `index.html` e `postagem.html` — integrados.
