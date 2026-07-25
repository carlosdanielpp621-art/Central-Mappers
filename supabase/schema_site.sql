-- ============================================================
--  Horizonte Roleplay • Site ↔ Bot (Central Mappers)
--  Novo schema para integração do site com o bot.
--  Já aplicado em produção via Lovable migrations em 24/07/2026.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- SITE_USERS ----------
CREATE TABLE IF NOT EXISTS public.site_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nick TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,          -- crypt(senha, gen_salt('bf'))
  role TEXT NOT NULL DEFAULT 'user',
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.site_users TO service_role;
ALTER TABLE public.site_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role manages site_users" ON public.site_users
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Função de login usada pelo site (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.verify_site_login(_nick text, _senha text)
RETURNS TABLE(id uuid, nick text, role text, ativo boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  SELECT u.id, u.nick, u.role, u.ativo
  FROM public.site_users u
  WHERE lower(u.nick) = lower(_nick)
    AND u.ativo = true
    AND u.senha_hash = crypt(_senha, u.senha_hash);
END; $$;
GRANT EXECUTE ON FUNCTION public.verify_site_login(text, text) TO anon, authenticated;

-- Usuário admin inicial (nick: Criarp / senha: criarp55)
INSERT INTO public.site_users (nick, senha_hash, role, ativo)
VALUES ('Criarp', crypt('criarp55', gen_salt('bf')), 'admin', true)
ON CONFLICT (nick) DO NOTHING;

-- Para criar mais usuários manualmente:
-- INSERT INTO public.site_users (nick, senha_hash, role)
-- VALUES ('OutroNick', crypt('senha-forte', gen_salt('bf')), 'user');

-- ---------- SITE_POSTAGENS ----------
CREATE TABLE IF NOT EXISTS public.site_postagens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.site_users(id) ON DELETE SET NULL,
  nick TEXT NOT NULL,
  descricao TEXT NOT NULL,
  imagens JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [{path,url,name}, ...]
  status TEXT NOT NULL DEFAULT 'pendente',      -- pendente | publicado
  discord_message_id TEXT,
  discord_channel_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.site_postagens TO anon, authenticated;
GRANT ALL ON public.site_postagens TO service_role;
ALTER TABLE public.site_postagens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon can insert postagens" ON public.site_postagens
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anon can read postagens" ON public.site_postagens
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "service_role manages site_postagens" ON public.site_postagens
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Realtime — o bot escuta INSERTs aqui
ALTER PUBLICATION supabase_realtime ADD TABLE public.site_postagens;

-- ---------- STORAGE ----------
-- Bucket "site-mappers" já existe e é PRIVADO.
-- Anon pode fazer upload e ler (o site usa signed URLs para o Discord).
CREATE POLICY "public read site-mappers" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'site-mappers');
CREATE POLICY "anon upload site-mappers" ON storage.objects
  FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'site-mappers');
