CREATE TABLE public.sicoob_description_backfill_stage (data text NOT NULL, tipo text NOT NULL, valor numeric NOT NULL, descricao text NOT NULL);
ALTER TABLE public.sicoob_description_backfill_stage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sicoob_description_backfill_stage FROM anon, authenticated;
COMMENT ON TABLE public.sicoob_description_backfill_stage IS 'Private one-off staging for owner-authorized Praia da Costa Sicoob PDF descriptions; no app access.';