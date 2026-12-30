DROP FUNCTION IF EXISTS public.card_group_cards(uuid, uuid, date);

CREATE FUNCTION public.card_group_cards(_school uuid, _group uuid, _day date DEFAULT NULL::date)
 RETURNS TABLE(id uuid, data_venda date, data_pagamento date, bandeira text, forma text, parcela text, nsu text, categoria text, situacao text, terminal text, bruto numeric, liquido numeric, precisa_baixa boolean, status text, reason_id uuid, note text, settled_by_email text, settled_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  RETURN QUERY
  SELECT r.id, r.data_venda, r.data_pagamento, r.bandeira, r.forma, r.parcela, r.nsu, r.categoria, r.situacao, r.terminal, r.bruto, r.liquido,
    (r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda'), coalesce(st.status, 'aberto'), st.reason_id, st.note, st.settled_by_email, st.settled_at
  FROM public.card_sheet_rows r
  LEFT JOIN public.card_row_settlements st ON st.school_id = r.school_id AND st.adquirente = r.adquirente AND st.card_key = r.card_key
  WHERE r.school_id = _school AND r.source_kind = 'recebimento'
    AND ((_group IS NOT NULL AND r.coverage_group_id = _group)
      OR (_group IS NULL AND _day IS NOT NULL AND r.coverage_group_id IS NULL AND r.adquirente = 'Stone' AND r.data_pagamento = _day))
  ORDER BY r.terminal, r.bandeira, r.forma, r.liquido DESC, r.id;
END $function$;

REVOKE ALL ON FUNCTION public.card_group_cards(uuid, uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.card_group_cards(uuid, uuid, date) TO authenticated, service_role;