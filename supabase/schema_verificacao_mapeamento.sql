-- Registros do painel de verificação de mapeamento (família VIP).
-- Cada casa (servidor + casa_id) só pode receber 2 mapeamentos até o vencimento
-- da família VIP. Após o vencimento, o contador é reiniciado.
CREATE TABLE IF NOT EXISTS public.mapeamento_verificacao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  servidor TEXT NOT NULL,
  casa_id TEXT NOT NULL,
  vip_expira_em DATE NOT NULL,
  registrado_por_id TEXT,
  registrado_por_tag TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS map_verif_servidor_casa_idx
  ON public.mapeamento_verificacao (servidor, casa_id);
