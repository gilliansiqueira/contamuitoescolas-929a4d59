CREATE OR REPLACE FUNCTION public.unmark_payable_paid(_school uuid, _entry uuid, _due date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _ack public.payable_acknowledgements%ROWTYPE;
  _entry_row public.financial_entries%ROWTYPE;
  _actor text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.admin_manages_school(_school) THEN
    RAISE EXCEPTION 'Apenas a equipe com acesso a esta empresa pode desfazer a baixa.';
  END IF;
  SELECT * INTO _ack FROM public.payable_acknowledgements
    WHERE school_id = _school AND entry_id = _entry AND due_date = _due AND excluir_previsao
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esta conta não está marcada como paga.'; END IF;
  SELECT * INTO _entry_row FROM public.financial_entries WHERE id = _entry AND school_id = _school;
  SELECT COALESCE(p.email, auth.uid()::text) INTO _actor FROM public.profiles p WHERE p.user_id = auth.uid();
  _actor := COALESCE(_actor, auth.uid()::text);

  INSERT INTO public.audit_log (school_id, action, description)
  VALUES (
    _school,
    'payable_unpaid',
    'Baixa de conta prevista desfeita por ' || _actor || ': ' || _entry::text || ', vencimento ' || to_char(_due, 'DD/MM/YYYY') ||
    CASE WHEN _ack.bank_transaction_id IS NULL THEN '; sem vínculo atual com o extrato' ELSE '; saída vinculada ' || _ack.bank_transaction_id::text END ||
    '; previsão restaurada' || CASE WHEN _entry_row.id IS NULL THEN '' ELSE ' no valor ' || replace(to_char(abs(_entry_row.valor), 'FM999999990.00'), '.', ',') END
  );
  DELETE FROM public.payable_acknowledgements WHERE id = _ack.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.unmark_payable_paid(uuid, uuid, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.unmark_payable_paid(uuid, uuid, date) TO authenticated, service_role;