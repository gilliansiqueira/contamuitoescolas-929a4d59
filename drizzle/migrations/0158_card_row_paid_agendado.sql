-- Linha da planilha conta como paga: 'Pago' (ou sem situação) ou 'Agendado' com pagamento que já chegou.
-- A Stone só troca 'Agendado' por 'Pago' depois; a planilha baixada no dia do depósito ainda vem 'Agendado'.
CREATE OR REPLACE FUNCTION public.card_row_paid(_situacao text, _pagamento date) RETURNS boolean
LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  SELECT coalesce(_situacao, 'Pago') = 'Pago'
    OR (_situacao = 'Agendado' AND _pagamento IS NOT NULL AND _pagamento <= (now() AT TIME ZONE 'America/Sao_Paulo')::date)
$$;
REVOKE ALL ON FUNCTION public.card_row_paid(text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.card_row_paid(text, date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public._card_refresh_coverage(_school uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE k text; n integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('card_cov'), hashtext(_school::text));
  DELETE FROM public.card_deposit_coverage WHERE school_id = _school;
  UPDATE public.card_sheet_rows SET coverage_group_id = NULL WHERE school_id = _school AND coverage_group_id IS NOT NULL;
  CREATE TEMP TABLE IF NOT EXISTS _cc_rows (id uuid, d date, terminal text, band text, prod text, v numeric, gid uuid) ON COMMIT DROP;
  CREATE TEMP TABLE IF NOT EXISTS _cc_deps (id uuid, d date, v numeric, gid uuid) ON COMMIT DROP;
  TRUNCATE _cc_rows, _cc_deps;
  INSERT INTO _cc_rows
  SELECT DISTINCT ON (r.card_key) r.id, r.data_pagamento, coalesce(r.terminal, ''), lower(coalesce(r.bandeira, '')), lower(coalesce(r.forma, '')), r.liquido, NULL::uuid
  FROM public.card_sheet_rows r
  WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.adquirente = 'Stone' AND public.card_row_paid(r.situacao, r.data_pagamento)
    AND r.data_pagamento >= public.card_recon_start() AND r.liquido IS NOT NULL AND r.liquido <> 0
  ORDER BY r.card_key, r.imported_at DESC, r.id;
  INSERT INTO _cc_deps
  SELECT b.id, b.data::date, b.valor, NULL::uuid
  FROM public.bank_transactions b JOIN public.bank_accounts a ON a.id = b.account_id
  WHERE b.school_id = _school AND b.tipo = 'entrada' AND NOT coalesce(b.is_forecast, false) AND b.transfer_pair_id IS NULL
    AND coalesce(b.movement_kind, 'normal') = 'normal' AND NOT coalesce(a.is_virtual, false)
    AND b.data >= public.card_recon_start()::text AND b.data ~ '^\d{4}-\d{2}-\d{2}$' AND public.card_like(b.descricao);

  FOREACH k IN ARRAY ARRAY['terminal || ''|'' || band || ''|'' || prod', 'terminal || ''|'' || prod', 'terminal || ''|'' || band', 'terminal', 'prod', '''dia'''] LOOP
    EXECUTE format($q$
      WITH g AS (SELECT d, %1$s AS k, round(sum(v), 2) AS s FROM _cc_rows WHERE gid IS NULL GROUP BY 1, 2 HAVING sum(v) > 0),
      c AS (SELECT g.d, g.k, g.s, p.id AS dep, p.v AS pv, count(*) OVER (PARTITION BY g.d, g.k) AS ng, count(*) OVER (PARTITION BY p.id) AS nd
            FROM g JOIN _cc_deps p ON p.gid IS NULL AND p.d = g.d AND abs(p.v - g.s) <= 0.05),
      pick AS MATERIALIZED (SELECT d, k, s, dep, pv, gen_random_uuid() AS gid FROM c WHERE ng = 1 AND nd = 1),
      u1 AS (UPDATE _cc_rows r SET gid = pick.gid FROM pick WHERE r.gid IS NULL AND r.d = pick.d AND (%1$s) = pick.k RETURNING 1),
      u2 AS (UPDATE _cc_deps p SET gid = pick.gid FROM pick WHERE p.id = pick.dep RETURNING 1)
      INSERT INTO public.card_deposit_coverage (school_id, bank_transaction_id, group_id, dia, nivel, total_planilha, total_banco, diferenca)
      SELECT %2$L::uuid, pick.dep, pick.gid, pick.d, %3$L, pick.s, pick.pv, round(pick.pv - pick.s, 2) FROM pick
    $q$, k, _school, k);
  END LOOP;

  -- vários depósitos do dia somados = cartões restantes do dia
  WITH g AS (SELECT d, round(sum(v), 2) AS s FROM _cc_rows WHERE gid IS NULL GROUP BY 1 HAVING sum(v) > 0),
  dd AS (SELECT d, round(sum(v), 2) AS s, count(*) AS n FROM _cc_deps WHERE gid IS NULL GROUP BY 1),
  pick AS MATERIALIZED (SELECT g.d, g.s, dd.s AS ds, gen_random_uuid() AS gid FROM g JOIN dd USING (d) WHERE dd.n >= 2 AND abs(g.s - dd.s) <= 0.05 + 0.01 * dd.n),
  u1 AS (UPDATE _cc_rows r SET gid = pick.gid FROM pick WHERE r.gid IS NULL AND r.d = pick.d RETURNING 1),
  u2 AS (UPDATE _cc_deps p SET gid = pick.gid FROM pick WHERE p.gid IS NULL AND p.d = pick.d RETURNING p.id, pick.gid AS g2, pick.d AS d2, pick.s AS s2, pick.ds AS ds2)
  INSERT INTO public.card_deposit_coverage (school_id, bank_transaction_id, group_id, dia, nivel, total_planilha, total_banco, diferenca)
  SELECT _school, u2.id, u2.g2, u2.d2, 'dia_varios', u2.s2, u2.ds2, round(u2.ds2 - u2.s2, 2) FROM u2;

  UPDATE public.card_sheet_rows r SET coverage_group_id = t.gid FROM _cc_rows t WHERE r.id = t.id AND t.gid IS NOT NULL;
  SELECT count(*) INTO n FROM public.card_deposit_coverage WHERE school_id = _school;
  PERFORM public._card_sync_deposit_status(_school);
  RETURN n;
END $function$;

CREATE OR REPLACE FUNCTION public.card_coverage_summary(_school uuid)
 RETURNS TABLE(transaction_id uuid, group_id uuid, nivel text, cards_total integer, cards_open integer, cards_unjustified integer, open_valor numeric, diferenca numeric, sem_planilha boolean, sobra_planilha numeric, sobra_banco numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  RETURN QUERY
  WITH g AS (
    SELECT r.coverage_group_id AS gid, count(*)::int AS total,
      count(*) FILTER (WHERE st.status IS DISTINCT FROM 'baixado')::int AS abertos,
      count(*) FILTER (WHERE st.status IS NULL OR st.status = 'aberto')::int AS semjust,
      coalesce(sum(r.liquido) FILTER (WHERE st.status IS DISTINCT FROM 'baixado'), 0) AS aberto_valor
    FROM public.card_sheet_rows r
    LEFT JOIN public.card_row_settlements st ON st.school_id = r.school_id AND st.adquirente = r.adquirente AND st.card_key = r.card_key
    WHERE r.school_id = _school AND r.coverage_group_id IS NOT NULL AND r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda'
    GROUP BY 1)
  SELECT c.bank_transaction_id, c.group_id, c.nivel, coalesce(g.total, 0), coalesce(g.abertos, 0), coalesce(g.semjust, 0), coalesce(g.aberto_valor, 0), c.diferenca, false, NULL::numeric, NULL::numeric
  FROM public.card_deposit_coverage c LEFT JOIN g ON g.gid = c.group_id WHERE c.school_id = _school
  UNION ALL
  SELECT p.transaction_id, NULL::uuid, NULL::text, 0, 0, 0, 0::numeric, NULL::numeric, true,
    (SELECT round(sum(r.liquido), 2) FROM public.card_sheet_rows r WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.adquirente = 'Stone'
       AND public.card_row_paid(r.situacao, r.data_pagamento) AND r.coverage_group_id IS NULL AND r.data_pagamento = p.data::date),
    (SELECT round(sum(b.valor), 2) FROM public.bank_transactions b WHERE b.school_id = _school AND b.tipo = 'entrada' AND b.data = p.data AND NOT coalesce(b.is_forecast, false)
       AND b.transfer_pair_id IS NULL AND coalesce(b.movement_kind, 'normal') = 'normal' AND public.card_like(b.descricao)
       AND NOT EXISTS (SELECT 1 FROM public.card_deposit_coverage c WHERE c.bank_transaction_id = b.id))
  FROM public.recon_pending_items(_school, DATE '2999-12-31', public.card_recon_start()) p WHERE p.kind = 'sem_planilha';
END $function$;

-- Depósito sem ligação: devolve todas as linhas Stone do dia (a tela separa as que ainda não contam como pagas e explica o motivo).
CREATE OR REPLACE FUNCTION public.card_group_cards(_school uuid, _group uuid, _day date DEFAULT NULL::date)
 RETURNS TABLE(id uuid, data_venda date, data_pagamento date, bandeira text, forma text, parcela text, categoria text, situacao text, terminal text, bruto numeric, liquido numeric, precisa_baixa boolean, status text, reason_id uuid, note text, settled_by_email text, settled_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  RETURN QUERY
  SELECT r.id, r.data_venda, r.data_pagamento, r.bandeira, r.forma, r.parcela, r.categoria, r.situacao, r.terminal, r.bruto, r.liquido,
    (r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda'), coalesce(st.status, 'aberto'), st.reason_id, st.note, st.settled_by_email, st.settled_at
  FROM public.card_sheet_rows r
  LEFT JOIN public.card_row_settlements st ON st.school_id = r.school_id AND st.adquirente = r.adquirente AND st.card_key = r.card_key
  WHERE r.school_id = _school AND r.source_kind = 'recebimento'
    AND ((_group IS NOT NULL AND r.coverage_group_id = _group)
      OR (_group IS NULL AND _day IS NOT NULL AND r.coverage_group_id IS NULL AND r.adquirente = 'Stone' AND r.data_pagamento = _day))
  ORDER BY r.terminal, r.bandeira, r.forma, r.liquido DESC, r.id;
END $function$;

DO $$
DECLARE s uuid;
BEGIN
  FOR s IN SELECT DISTINCT school_id FROM public.card_sheet_rows WHERE source_kind = 'recebimento' AND adquirente = 'Stone' LOOP
    PERFORM public._card_refresh_coverage(s);
  END LOOP;
END $$;

-- conferência: nada anterior a 18/12 pode mudar
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT s.id, s.nome,
      (SELECT count(*) FROM public.bank_transactions b WHERE b.school_id = s.id AND b.recon_status = 'pendente' AND NOT coalesce(b.is_forecast, false) AND b.data >= '2026-09-01' AND b.data <= '2026-12-17') AS antes,
      (SELECT count(*) FROM public.recon_pending_items(s.id, DATE '2026-12-17')) AS depois
    FROM public.schools s LOOP
    IF r.antes <> r.depois THEN RAISE EXCEPTION 'Contagem de pendências mudou em %: % -> %', r.nome, r.antes, r.depois; END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.card_deposit_coverage WHERE dia < public.card_recon_start()) THEN RAISE EXCEPTION 'Ligação anterior ao início do processo'; END IF;
END $$;