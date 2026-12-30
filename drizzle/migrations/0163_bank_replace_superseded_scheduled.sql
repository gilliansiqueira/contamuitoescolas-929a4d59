CREATE OR REPLACE FUNCTION public.bank_replace_superseded_scheduled(_account uuid, _import uuid, _file_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE m record; _old public.bank_transactions; _new public.bank_transactions; done integer := 0;
  _today text := to_char((now() AT TIME ZONE 'America/Sao_Paulo')::date, 'YYYY-MM-DD'); _first text;
BEGIN
  IF _file_rows IS NULL OR jsonb_typeof(_file_rows) <> 'array' THEN RETURN 0; END IF;
  SELECT min(r->>'data') INTO _first FROM jsonb_array_elements(_file_rows) r WHERE r->>'data' < _today;
  IF _first IS NULL THEN RETURN 0; END IF;
  FOR m IN
    WITH norm AS (
      SELECT t.id, t.school_id, t.data, t.tipo, t.valor, t.import_id, t.recon_status, t.movement_kind, t.is_forecast,
             t.transfer_pair_id, t.manual_pair_id,
             btrim(regexp_replace(regexp_replace(lower(coalesce(t.descricao, '')), '[^a-z0-9 ]', ' ', 'g'), '\s+', ' ', 'g')) AS txt,
             to_char((i.created_at AT TIME ZONE 'America/Sao_Paulo')::date, 'YYYY-MM-DD') AS sent_day
      FROM public.bank_transactions t JOIN public.bank_statement_imports i ON i.id = t.import_id
      WHERE t.account_id = _account AND t.data >= _first AND t.data < _today
    ),
    cand AS (
      SELECT o.id AS old_id, n.id AS new_id, o.school_id, o.data, count(*) OVER (PARTITION BY o.id) AS combos
      FROM norm o JOIN norm n ON n.import_id = _import AND n.data = o.data AND n.tipo = o.tipo AND n.id <> o.id
      WHERE o.import_id <> _import AND NOT o.is_forecast AND o.movement_kind = 'normal' AND o.recon_status = 'pendente'
        AND o.transfer_pair_id IS NULL AND o.manual_pair_id IS NULL
        AND o.data > o.sent_day
        AND o.txt <> '' AND n.txt <> '' AND (o.txt = n.txt OR n.txt LIKE o.txt || ' %' OR o.txt LIKE n.txt || ' %')
        AND n.valor <> o.valor AND abs(n.valor - o.valor) * 10 <= o.valor
        AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_file_rows) r
          WHERE r->>'data' = o.data AND r->>'tipo' = o.tipo AND round((r->>'valor')::numeric, 2) = o.valor)
    )
    SELECT * FROM cand WHERE combos = 1
  LOOP
    IF public.is_date_in_closed_month(m.school_id, m.data) THEN CONTINUE; END IF;
    IF EXISTS (SELECT 1 FROM public.bank_transaction_splits WHERE transaction_id = m.old_id)
       OR EXISTS (SELECT 1 FROM public.receipt_matches WHERE bank_transaction_id = m.old_id)
       OR EXISTS (SELECT 1 FROM public.erp_push_log WHERE bank_transaction_id = m.old_id)
       OR EXISTS (SELECT 1 FROM public.card_deposit_coverage WHERE bank_transaction_id = m.old_id)
       OR EXISTS (SELECT 1 FROM public.payable_acknowledgements WHERE bank_transaction_id = m.old_id) THEN CONTINUE; END IF;
    SELECT * INTO _old FROM public.bank_transactions WHERE id = m.old_id FOR UPDATE;
    SELECT * INTO _new FROM public.bank_transactions WHERE id = m.new_id FOR UPDATE;
    IF _old.id IS NULL OR _new.id IS NULL OR _old.recon_status <> 'pendente' THEN CONTINUE; END IF;

    INSERT INTO public.bank_tx_dup_backup
    SELECT (jsonb_populate_record(NULL::public.bank_tx_dup_backup, to_jsonb(_old) || jsonb_build_object('removed_at', now(),
      'reason', 'Lançamento agendado substituído pelo valor definitivo R$ ' || replace(to_char(_new.valor, 'FM999999990.00'), '.', ',')))).*;

    UPDATE public.bank_reconciliation_history SET transaction_id = _new.id WHERE transaction_id = _old.id;
    UPDATE public.bank_tx_client_notes c SET bank_transaction_id = _new.id WHERE c.bank_transaction_id = _old.id
      AND NOT EXISTS (SELECT 1 FROM public.bank_tx_client_notes z WHERE z.bank_transaction_id = _new.id);
    UPDATE public.bank_tx_nibo_pending p SET transaction_id = _new.id WHERE p.transaction_id = _old.id
      AND NOT EXISTS (SELECT 1 FROM public.bank_tx_nibo_pending z WHERE z.transaction_id = _new.id);
    DELETE FROM public.bank_transactions WHERE id = _old.id;
    INSERT INTO public.bank_reconciliation_history (school_id, transaction_id, old_status, new_status, note, changed_by, changed_by_email)
    VALUES (_new.school_id, _new.id, _new.recon_status, _new.recon_status,
      'Substituiu lançamento agendado de R$ ' || replace(to_char(_old.valor, 'FM999999990.00'), '.', ',') || ' (valor provisório do banco)', NULL, 'sistema');
    done := done + 1;
  END LOOP;
  RETURN done;
END $function$;

REVOKE ALL ON FUNCTION public.bank_replace_superseded_scheduled(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bank_replace_superseded_scheduled(uuid, uuid, jsonb) TO service_role;