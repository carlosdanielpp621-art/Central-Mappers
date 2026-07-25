-- Sistema de Advertências (avisos + advertências) para o Setor Mappers.
-- Rode este SQL no Supabase (SQL Editor).
CREATE TABLE IF NOT EXISTS public.advertencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discord_id TEXT NOT NULL,
  nick TEXT,
  rg TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('aviso','advertencia')),
  nivel INTEGER NOT NULL, -- para aviso: 1..2 ; para advertencia: 1..3
  motivo TEXT NOT NULL,
  aplicado_por_id TEXT NOT NULL,
  aplicado_por_tag TEXT,
  removido BOOLEAN NOT NULL DEFAULT FALSE,
  removido_por_id TEXT,
  removido_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS advertencias_discord_id_idx ON public.advertencias (discord_id);
CREATE INDEX IF NOT EXISTS advertencias_tipo_idx ON public.advertencias (tipo);
