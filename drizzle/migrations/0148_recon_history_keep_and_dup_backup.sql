SET LOCAL lock_timeout = '20s';
LOCK TABLE public.bank_transactions, public.bank_reconciliation_history IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE public.bank_reconciliation_history ADD COLUMN IF NOT EXISTS tx_data text, ADD COLUMN IF NOT EXISTS tx_valor numeric, ADD COLUMN IF NOT EXISTS tx_descricao text, ADD COLUMN IF NOT EXISTS tx_account_id uuid;
UPDATE public.bank_reconciliation_history h SET tx_data=t.data::text, tx_valor=t.valor, tx_descricao=t.descricao, tx_account_id=t.account_id FROM public.bank_transactions t WHERE t.id=h.transaction_id AND h.tx_data IS NULL;
ALTER TABLE public.bank_reconciliation_history ALTER COLUMN transaction_id DROP NOT NULL;
ALTER TABLE public.bank_reconciliation_history DROP CONSTRAINT IF EXISTS bank_reconciliation_history_transaction_id_fkey;
ALTER TABLE public.bank_reconciliation_history ADD CONSTRAINT bank_reconciliation_history_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.bank_transactions(id) ON DELETE SET NULL;
CREATE OR REPLACE FUNCTION public.bank_recon_history_fill_tx() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.transaction_id IS NOT NULL AND NEW.tx_data IS NULL THEN
    SELECT data::text, valor, descricao, account_id INTO NEW.tx_data, NEW.tx_valor, NEW.tx_descricao, NEW.tx_account_id FROM public.bank_transactions WHERE id=NEW.transaction_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_bank_recon_history_fill_tx ON public.bank_reconciliation_history;
CREATE TRIGGER trg_bank_recon_history_fill_tx BEFORE INSERT ON public.bank_reconciliation_history FOR EACH ROW EXECUTE FUNCTION public.bank_recon_history_fill_tx();
CREATE TABLE IF NOT EXISTS public.bank_tx_dup_backup (LIKE public.bank_transactions, removed_at timestamptz DEFAULT now(), reason text);
ALTER TABLE public.bank_tx_dup_backup ENABLE ROW LEVEL SECURITY;
CREATE POLICY "super admin reads dup backup" ON public.bank_tx_dup_backup FOR SELECT TO authenticated USING (public.is_super_admin());