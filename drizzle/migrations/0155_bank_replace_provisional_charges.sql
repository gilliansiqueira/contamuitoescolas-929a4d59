-- Cobrança do Banco do Brasil: o extrato do próprio dia traz o valor líquido; o do dia seguinte traz o valor cheio
-- e a tarifa separada. Substitui a linha provisória pela definitiva somente com evidência completa.
CREATE OR REPLACE FUNCTION public.bank_replace_provisional_charges(_account uuid, _import uuid, _file_charges jsonb DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE m record; _old public.bank_transactions; _new public.bank_transactions; done integer := 0;
BEGIN
  IF _file_charges IS NOT NULL AND jsonb_typeof(_file_charges) <> 'array' THEN _file_charges := NULL; END IF;
  FOR m IN
    WITH tx AS (
      SELECT t.id, t.school_id, t.data, t.tipo, t.valor, t.import_id, t.descricao, i.periodo_fim
      FROM public.bank_transactions t JOIN public.bank_statement_imports i ON i.id = t.import_id
      WHERE t.account_id = _account AND NOT t.is_forecast AND t.movement_kind = 'normal'
        AND t.transfer_pair_id IS NULL AND t.manual_pair_id IS NULL
        AND t.data IN (SELECT x.data FROM public.bank_transactions x WHERE x.account_id = _account AND x.import_id = _import)
    ),
    charge AS (SELECT * FROM tx WHERE tipo = 'entrada' AND descricao ~* '^\s*cobran[cçÇ]a(\s+[0-9]+)?\s*$'),
    fee AS (SELECT * FROM tx WHERE tipo = 'saida' AND descricao ~* '^\s*d[eéÉ]bito\s+servi[cçÇ]o\s+cobran[cçÇ]a'),
    cand AS (
      SELECT o.id AS old_id, n.id AS new_id, o.school_id, o.data, o.valor AS old_valor, n.valor AS new_valor,
             count(*) OVER (PARTITION BY o.data) AS combos
      FROM charge o JOIN charge n ON n.data = o.data AND n.id <> o.id AND n.import_id <> o.import_id AND n.valor > o.valor
      WHERE o.periodo_fim = o.data AND n.periodo_fim > n.data
        AND (EXISTS (SELECT 1 FROM fee f WHERE f.data = o.data AND f.import_id <> o.import_id AND f.valor = n.valor - o.valor)
          OR (SELECT sum(f.valor) FROM fee f WHERE f.data = o.data AND f.import_id <> o.import_id) = n.valor - o.valor)
        AND (_file_charges IS NULL OR n.import_id <> _import OR NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(_file_charges) c
          WHERE c->>'data' = o.data AND round((c->>'valor')::numeric, 2) = o.valor))
    )
    SELECT * FROM cand WHERE combos = 1
  LOOP
    IF public.is_date_in_closed_month(m.school_id, m.data) THEN CONTINUE; END IF;
    IF EXISTS (SELECT 1 FROM public.bank_transaction_splits WHERE transaction_id = m.old_id)
       OR EXISTS (SELECT 1 FROM public.receipt_matches WHERE bank_transaction_id = m.old_id)
       OR EXISTS (SELECT 1 FROM public.erp_push_log WHERE bank_transaction_id = m.old_id)
       OR EXISTS (SELECT 1 FROM public.payable_acknowledgements WHERE bank_transaction_id = m.old_id) THEN CONTINUE; END IF;
    SELECT * INTO _old FROM public.bank_transactions WHERE id = m.old_id FOR UPDATE;
    SELECT * INTO _new FROM public.bank_transactions WHERE id = m.new_id FOR UPDATE;
    IF _old.id IS NULL OR _new.id IS NULL THEN CONTINUE; END IF;

    INSERT INTO public.bank_tx_dup_backup (id, school_id, account_id, import_id, data, descricao, valor, tipo, bank_ref, dedup_hash, transfer_pair_id,
      recon_status, recon_by, recon_by_email, recon_at, recon_note, created_at, movement_kind, descricao_editada, model_item_id, is_forecast,
      justification_reason_id, justification_note, justified_by, justified_at, manual_pair_id, recon_source, school_system_status,
      school_system_confirmed_at, school_system_confirmed_by, school_system_source, transfer_pair_waived, lolli_origin_upload_id, reason, removed_at)
    VALUES (_old.id, _old.school_id, _old.account_id, _old.import_id, _old.data, _old.descricao, _old.valor, _old.tipo, _old.bank_ref, _old.dedup_hash, _old.transfer_pair_id,
      _old.recon_status, _old.recon_by, _old.recon_by_email, _old.recon_at, _old.recon_note, _old.created_at, _old.movement_kind, _old.descricao_editada, _old.model_item_id, _old.is_forecast,
      _old.justification_reason_id, _old.justification_note, _old.justified_by, _old.justified_at, _old.manual_pair_id, _old.recon_source, _old.school_system_status,
      _old.school_system_confirmed_at, _old.school_system_confirmed_by, _old.school_system_source, _old.transfer_pair_waived, _old.lolli_origin_upload_id,
      'Cobrança provisória substituída pelo valor definitivo R$ ' || replace(to_char(_new.valor, 'FM999999990.00'), '.', ','), now());

    -- A conciliação feita na linha provisória passa para a definitiva (sem refazer o trabalho).
    IF _old.recon_status <> 'pendente' AND _new.recon_status = 'pendente' THEN
      UPDATE public.bank_transactions SET recon_status = _old.recon_status, recon_note = _old.recon_note,
        recon_source = coalesce(_new.recon_source, _old.recon_source),
        school_system_status = coalesce(_new.school_system_status, _old.school_system_status),
        school_system_confirmed_at = coalesce(_new.school_system_confirmed_at, _old.school_system_confirmed_at),
        school_system_confirmed_by = coalesce(_new.school_system_confirmed_by, _old.school_system_confirmed_by),
        school_system_source = coalesce(_new.school_system_source, _old.school_system_source),
        descricao_editada = coalesce(_new.descricao_editada, _old.descricao_editada)
      WHERE id = _new.id;
      -- Segundo passo: a guarda carimba quem mudou o status; aqui volta a constar quem conciliou de fato.
      UPDATE public.bank_transactions SET recon_by = _old.recon_by, recon_by_email = _old.recon_by_email, recon_at = _old.recon_at WHERE id = _new.id;
    END IF;

    UPDATE public.bank_reconciliation_history SET transaction_id = _new.id WHERE transaction_id = _old.id;
    UPDATE public.bank_tx_client_notes c SET bank_transaction_id = _new.id WHERE c.bank_transaction_id = _old.id
      AND NOT EXISTS (SELECT 1 FROM public.bank_tx_client_notes z WHERE z.bank_transaction_id = _new.id);
    UPDATE public.bank_tx_nibo_pending p SET transaction_id = _new.id WHERE p.transaction_id = _old.id
      AND NOT EXISTS (SELECT 1 FROM public.bank_tx_nibo_pending z WHERE z.transaction_id = _new.id);
    DELETE FROM public.bank_transactions WHERE id = _old.id;
    INSERT INTO public.bank_reconciliation_history (school_id, transaction_id, old_status, new_status, note, changed_by, changed_by_email)
    SELECT t.school_id, t.id, t.recon_status, t.recon_status,
      'Substituiu cobrança provisória de R$ ' || replace(to_char(_old.valor, 'FM999999990.00'), '.', ',') || ' (extrato do próprio dia, antes da tarifa de R$ '
        || replace(to_char(_new.valor - _old.valor, 'FM999999990.00'), '.', ',') || ')', NULL, 'sistema'
    FROM public.bank_transactions t WHERE t.id = _new.id;
    done := done + 1;
  END LOOP;
  RETURN done;
END $function$;

REVOKE ALL ON FUNCTION public.bank_replace_provisional_charges(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bank_replace_provisional_charges(uuid, uuid, jsonb) TO service_role;

-- Sinop (Banco do Brasil): acerta as 6 cobranças provisórias já gravadas, com cópia de segurança.
DO $$
DECLARE r record; total integer := 0;
BEGIN
  FOR r IN SELECT id FROM public.bank_statement_imports
           WHERE account_id = '9d9a8023-e4c4-4611-9c64-0cf186a43847' AND created_at >= '2026-11-20' ORDER BY created_at LOOP
    total := total + public.bank_replace_provisional_charges('9d9a8023-e4c4-4611-9c64-0cf186a43847', r.id);
  END LOOP;
  IF total <> 6 THEN RAISE EXCEPTION 'Esperava substituir 6 cobranças provisórias em Sinop, encontrei %.', total; END IF;
END $$;
