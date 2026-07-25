-- ============================================================
--  Novas tabelas: /mspv, /reset e forward de DMs
-- ============================================================

-- Log de mensagens enviadas pelo bot (para /reset opções 3 e 4)
CREATE TABLE IF NOT EXISTS public.bot_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('dm','guild')),
  target_user_id TEXT,
  meta JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bot_messages_kind_idx ON public.bot_messages (kind);
CREATE INDEX IF NOT EXISTS bot_messages_msg_idx  ON public.bot_messages (message_id);
GRANT ALL ON public.bot_messages TO service_role;
ALTER TABLE public.bot_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role manages bot_messages" ON public.bot_messages;
CREATE POLICY "service_role manages bot_messages" ON public.bot_messages
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Histórico de DMs (in = usuário → bot, out = bot → usuário)
CREATE TABLE IF NOT EXISTS public.dm_mensagens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_tag TEXT,
  content TEXT,
  message_id TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dm_mensagens_user_idx ON public.dm_mensagens (user_id);
CREATE INDEX IF NOT EXISTS dm_mensagens_dir_idx  ON public.dm_mensagens (direction);
GRANT ALL ON public.dm_mensagens TO service_role;
ALTER TABLE public.dm_mensagens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role manages dm_mensagens" ON public.dm_mensagens;
CREATE POLICY "service_role manages dm_mensagens" ON public.dm_mensagens
  FOR ALL TO service_role USING (true) WITH CHECK (true);
