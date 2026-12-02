ALTER TABLE public.team_benefit_month ADD COLUMN IF NOT EXISTS ausencias_override jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.team_payroll_defaults ADD COLUMN IF NOT EXISTS chave_pix text;