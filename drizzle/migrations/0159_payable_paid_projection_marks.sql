ALTER TABLE public.payable_acknowledgements
  ADD COLUMN IF NOT EXISTS excluir_previsao boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.payable_acknowledgements.excluir_previsao IS 'Quando verdadeiro, a previsão paga confirmada pela equipe sai dos cálculos projetados; registros antigos permanecem falso.';

ALTER TABLE public.payable_acknowledgements
  DROP CONSTRAINT payable_acknowledgements_bank_transaction_id_fkey,
  ADD CONSTRAINT payable_acknowledgements_bank_transaction_id_fkey
  FOREIGN KEY (bank_transaction_id) REFERENCES public.bank_transactions(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS payable_ack_paid_bank_tx_unique
  ON public.payable_acknowledgements (bank_transaction_id)
  WHERE excluir_previsao AND bank_transaction_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.mark_payables_paid(_school uuid, _items jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _item jsonb;
  _entry public.financial_entries%ROWTYPE;
  _tx public.bank_transactions%ROWTYPE;
  _entry_id uuid;
  _due date;
  _tx_id uuid;
  _note text;
  _actor text;
  _count integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.admin_manages_school(_school) THEN
    RAISE EXCEPTION 'Apenas a equipe com acesso a esta empresa pode marcar contas como pagas.';
  END IF;
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 OR jsonb_array_length(_items) > 200 THEN
    RAISE EXCEPTION 'Selecione entre 1 e 200 contas.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM (
      SELECT nullif(x->>'bankTransactionId','')::uuid AS tx_id, count(*) AS n
      FROM jsonb_array_elements(_items) x
      WHERE nullif(x->>'bankTransactionId','') IS NOT NULL
      GROUP BY 1 HAVING count(*) > 1
    ) d
  ) THEN
    RAISE EXCEPTION 'A mesma saída do extrato não pode quitar duas contas.';
  END IF;

  SELECT COALESCE(p.email, auth.uid()::text) INTO _actor FROM public.profiles p WHERE p.user_id = auth.uid();
  _actor := COALESCE(_actor, auth.uid()::text);

  FOR _item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    _entry_id := (_item->>'entryId')::uuid;
    _due := (_item->>'dueDate')::date;
    _tx_id := nullif(_item->>'bankTransactionId','')::uuid;
    _note := nullif(btrim(_item->>'note'),'');

    SELECT * INTO _entry FROM public.financial_entries
      WHERE id = _entry_id AND school_id = _school AND origem = 'contas_pagar'
        AND tipo = 'saida' AND tipo_registro = 'projetado'
      FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Uma das contas selecionadas não é mais uma previsão válida. Atualize a tela.'; END IF;
    IF _tx_id IS NULL AND _note IS NULL THEN
      RAISE EXCEPTION 'Informe o motivo para marcar uma conta sem localizar o pagamento no extrato.';
    END IF;

    IF _tx_id IS NOT NULL THEN
      SELECT * INTO _tx FROM public.bank_transactions
        WHERE id = _tx_id AND school_id = _school AND tipo = 'saida' AND NOT is_forecast;
      IF NOT FOUND THEN RAISE EXCEPTION 'A saída escolhida não pertence a esta empresa ou não é realizada.'; END IF;
      IF _tx.data < _due - 7 OR _tx.data > _due + 3 THEN
        RAISE EXCEPTION 'A saída escolhida está fora do período de conferência da conta.';
      END IF;
      IF abs(abs(_tx.valor) - abs(_entry.valor)) > greatest(20, abs(_entry.valor) * 0.03) THEN
        RAISE EXCEPTION 'O valor da saída escolhida difere demais da conta prevista.';
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.payable_acknowledgements a
        WHERE a.excluir_previsao AND a.bank_transaction_id = _tx_id
          AND (a.entry_id, a.due_date) <> (_entry_id, _due)
      ) THEN
        RAISE EXCEPTION 'Esta saída do extrato já foi usada para quitar outra conta.';
      END IF;
    END IF;

    INSERT INTO public.payable_acknowledgements
      (school_id, entry_id, due_date, acknowledged_by, acknowledged_at, kind, note, bank_transaction_id, excluir_previsao)
    VALUES
      (_school, _entry_id, _due, auth.uid(), now(), 'pago', _note, _tx_id, true)
    ON CONFLICT (entry_id, due_date) DO UPDATE SET
      school_id = EXCLUDED.school_id,
      acknowledged_by = EXCLUDED.acknowledged_by,
      acknowledged_at = EXCLUDED.acknowledged_at,
      kind = 'pago',
      note = EXCLUDED.note,
      bank_transaction_id = EXCLUDED.bank_transaction_id,
      excluir_previsao = true;

    INSERT INTO public.audit_log (school_id, action, description)
    VALUES (
      _school,
      'payable_paid',
      'Conta prevista marcada como paga por ' || _actor || ': ' || _entry_id::text || ', vencimento ' || to_char(_due, 'DD/MM/YYYY') || ', valor ' || replace(to_char(abs(_entry.valor), 'FM999999990.00'), '.', ',') ||
      CASE WHEN _tx_id IS NULL THEN '; sem vínculo com o extrato; motivo: ' || _note
           ELSE '; saída do extrato ' || _tx_id::text || ' de ' || to_char(_tx.data, 'DD/MM/YYYY') || ', valor ' || replace(to_char(abs(_tx.valor), 'FM999999990.00'), '.', ',') || '; ' || COALESCE(_tx.descricao, '') END
    );
    _count := _count + 1;
  END LOOP;
  RETURN _count;
END;
$$;

CREATE OR REPLACE FUNCTION public.unmark_payable_paid(_school uuid, _entry uuid, _due date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _ack public.payable_acknowledgements%ROWTYPE;
  _entry public.financial_entries%ROWTYPE;
  _actor text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.admin_manages_school(_school) THEN
    RAISE EXCEPTION 'Apenas a equipe com acesso a esta empresa pode desfazer a baixa.';
  END IF;
  SELECT * INTO _ack FROM public.payable_acknowledgements
    WHERE school_id = _school AND entry_id = _entry AND due_date = _due AND excluir_previsao
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esta conta não está marcada como paga.'; END IF;
  SELECT * INTO _entry FROM public.financial_entries WHERE id = _entry AND school_id = _school;
  SELECT COALESCE(p.email, auth.uid()::text) INTO _actor FROM public.profiles p WHERE p.user_id = auth.uid();
  _actor := COALESCE(_actor, auth.uid()::text);

  INSERT INTO public.audit_log (school_id, action, description)
  VALUES (
    _school,
    'payable_unpaid',
    'Baixa de conta prevista desfeita por ' || _actor || ': ' || _entry::text || ', vencimento ' || to_char(_due, 'DD/MM/YYYY') ||
    CASE WHEN _ack.bank_transaction_id IS NULL THEN '; sem vínculo atual com o extrato' ELSE '; saída vinculada ' || _ack.bank_transaction_id::text END ||
    '; previsão restaurada' || CASE WHEN _entry.id IS NULL THEN '' ELSE ' no valor ' || replace(to_char(abs(_entry.valor), 'FM999999990.00'), '.', ',') END
  );
  DELETE FROM public.payable_acknowledgements WHERE id = _ack.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.mark_payables_paid(uuid, jsonb) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.unmark_payable_paid(uuid, uuid, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mark_payables_paid(uuid, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.unmark_payable_paid(uuid, uuid, date) TO authenticated, service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.payable_acknowledgements WHERE excluir_previsao) THEN
    RAISE EXCEPTION 'A nova marcação não pode começar ativa em registros antigos.';
  END IF;
END;
$$;