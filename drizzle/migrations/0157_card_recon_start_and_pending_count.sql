CREATE OR REPLACE FUNCTION public.card_recon_start() RETURNS date LANGUAGE sql IMMUTABLE AS $$ SELECT DATE '2026-12-18' $$;
REVOKE ALL ON FUNCTION public.card_recon_start() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.card_recon_start() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public._card_refresh_coverage(_school uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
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
  WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.adquirente = 'Stone' AND coalesce(r.situacao, 'Pago') = 'Pago'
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
END $fn$;

CREATE OR REPLACE FUNCTION public.recon_pending_items(_school uuid, _until date, _from date DEFAULT DATE '2026-09-01')
RETURNS TABLE(kind text, transaction_id uuid, card_row_id uuid, data text, descricao text, valor numeric, tipo text, account_name text, justified boolean, reason_id uuid, note text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH cards AS (
    SELECT r.id, r.coverage_group_id AS gid, r.liquido, r.bandeira, r.forma, r.parcela, r.data_venda, st.status, st.reason_id, st.note
    FROM public.card_sheet_rows r
    LEFT JOIN public.card_row_settlements st ON st.school_id = r.school_id AND st.adquirente = r.adquirente AND st.card_key = r.card_key
    WHERE r.school_id = _school AND r.coverage_group_id IS NOT NULL AND r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda'
  ),
  open_groups AS (SELECT DISTINCT gid FROM cards WHERE status IS DISTINCT FROM 'baixado'),
  tx AS (
    SELECT b.id, b.data, coalesce(nullif(b.descricao_editada, ''), b.descricao) AS descricao, b.descricao AS original, b.valor, b.tipo, a.nome AS acc,
      b.justification_reason_id, b.justification_note, c.group_id AS gid
    FROM public.bank_transactions b
    LEFT JOIN public.bank_accounts a ON a.id = b.account_id
    LEFT JOIN public.card_deposit_coverage c ON c.bank_transaction_id = b.id
    WHERE b.school_id = _school AND b.recon_status = 'pendente' AND coalesce(b.is_forecast, false) = false
      AND b.data >= _from::text AND b.data <= _until::text
  ),
  has_sheet AS (SELECT EXISTS (SELECT 1 FROM public.card_sheet_rows r WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.adquirente = 'Stone') AS ok)
  SELECT CASE WHEN tx.gid IS NULL AND tx.tipo = 'entrada' AND tx.data >= public.card_recon_start()::text AND (SELECT ok FROM has_sheet) AND public.card_like(tx.original) THEN 'sem_planilha' ELSE 'lancamento' END,
    tx.id, NULL::uuid, tx.data, tx.descricao, tx.valor, tx.tipo, tx.acc, tx.justification_reason_id IS NOT NULL, tx.justification_reason_id, tx.justification_note
  FROM tx WHERE tx.gid IS NULL OR tx.gid NOT IN (SELECT gid FROM open_groups)
  UNION ALL
  SELECT 'cartao', dep.id, c.id, dep.data,
    'Cartão a baixar — ' || concat_ws(' ', c.bandeira, c.forma, c.parcela) || coalesce(' · venda ' || to_char(c.data_venda, 'DD/MM'), '') || ' · ' || dep.descricao,
    c.liquido, 'entrada', dep.acc, (c.status = 'justificado' OR dep.justification_reason_id IS NOT NULL),
    coalesce(c.reason_id, dep.justification_reason_id), coalesce(c.note, dep.justification_note)
  FROM cards c
  JOIN LATERAL (SELECT tx.* FROM tx WHERE tx.gid = c.gid ORDER BY tx.id LIMIT 1) dep ON true
  WHERE c.status IS DISTINCT FROM 'baixado'
$$;

CREATE OR REPLACE FUNCTION public.card_coverage_summary(_school uuid)
RETURNS TABLE(transaction_id uuid, group_id uuid, nivel text, cards_total integer, cards_open integer, cards_unjustified integer, open_valor numeric, diferenca numeric, sem_planilha boolean, sobra_planilha numeric, sobra_banco numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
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
       AND coalesce(r.situacao, 'Pago') = 'Pago' AND r.coverage_group_id IS NULL AND r.data_pagamento = p.data::date),
    (SELECT round(sum(b.valor), 2) FROM public.bank_transactions b WHERE b.school_id = _school AND b.tipo = 'entrada' AND b.data = p.data AND NOT coalesce(b.is_forecast, false)
       AND b.transfer_pair_id IS NULL AND coalesce(b.movement_kind, 'normal') = 'normal' AND public.card_like(b.descricao)
       AND NOT EXISTS (SELECT 1 FROM public.card_deposit_coverage c WHERE c.bank_transaction_id = b.id))
  FROM public.recon_pending_items(_school, DATE '2999-12-31', public.card_recon_start()) p WHERE p.kind = 'sem_planilha';
END $$;

CREATE OR REPLACE FUNCTION public.ensure_daily_tasks(_school_id uuid, _day date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_count integer; v_has boolean; v_pend integer; v_unjust integer;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso restrito à equipe autorizada.';
  END IF;
  INSERT INTO public.daily_task_checklist (school_id, day, task_key, label, sort_order, check_kind, due_time)
  SELECT _school_id, _day, t.task_key, t.label, t.sort_order, t.check_kind, t.due_time
  FROM public.daily_task_templates t
  WHERE t.active
    AND (t.school_ids IS NULL OR _school_id = ANY(t.school_ids))
    AND (NOT t.weekdays_only OR extract(isodow FROM _day) BETWEEN 1 AND 5)
  ON CONFLICT (school_id, day, task_key) DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  v_has := EXISTS (SELECT 1 FROM public.bank_transactions b WHERE b.school_id = _school_id AND NOT b.is_forecast AND b.data <= _day::text);
  IF v_has THEN
    SELECT count(*), count(*) FILTER (WHERE NOT p.justified)
      INTO v_pend, v_unjust
    FROM public.recon_pending_items(_school_id, _day) p;
    IF v_pend = 0 THEN
      UPDATE public.daily_task_checklist SET status = 'completed', source = 'auto', completed_at = now(), updated_at = now()
      WHERE school_id = _school_id AND day = _day AND task_key = 'conciliacao' AND status IN ('open', 'done_with_pending');
    ELSIF v_unjust = 0 THEN
      UPDATE public.daily_task_checklist SET status = 'done_with_pending', source = 'auto', completed_at = now(), updated_at = now()
      WHERE school_id = _school_id AND day = _day AND task_key = 'conciliacao' AND status = 'open';
    END IF;
  END IF;
  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_management_daily_status(_day date)
 RETURNS TABLE(school_id uuid, ref_day date, recon_required bigint, reconciled bigint, recon_pending bigint, statement_received boolean, reconciled_today bigint, imports_today bigint, last_activity timestamp with time zone, statement_today boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_all boolean; v_ref date; v_start timestamptz; v_end timestamptz;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  v_all := public.can_oversee_team();
  v_ref := _day - CASE extract(isodow FROM _day)::int WHEN 1 THEN 3 WHEN 7 THEN 2 ELSE 1 END;
  v_start := (_day::timestamp) AT TIME ZONE 'America/Sao_Paulo';
  v_end := ((_day + 1)::timestamp) AT TIME ZONE 'America/Sao_Paulo';
  RETURN QUERY SELECT s.id, v_ref,
    COALESCE(bt.req, 0) - COALESCE(bt.pend_old, 0) + COALESCE(bt.pend, 0), COALESCE(bt.ok, 0), COALESCE(bt.pend, 0),
    NOT EXISTS (SELECT 1 FROM public.bank_accounts a WHERE a.school_id = s.id AND a.ativa AND NOT COALESCE(a.extrato_esporadico, false))
    OR EXISTS (SELECT 1 FROM public.bank_statement_imports i JOIN public.bank_accounts a ON a.id = i.account_id
      WHERE i.school_id = s.id AND i.periodo_fim >= v_ref::text AND a.ativa AND NOT COALESCE(a.extrato_esporadico, false)),
    (SELECT count(*) FROM public.bank_reconciliation_history h WHERE h.school_id = s.id AND h.new_status = 'conciliado' AND h.changed_at >= v_start AND h.changed_at < v_end),
    (SELECT count(*) FROM public.bank_statement_imports i WHERE i.school_id = s.id AND i.created_at >= v_start AND i.created_at < v_end),
    GREATEST(
      (SELECT max(h.changed_at) FROM public.bank_reconciliation_history h WHERE h.school_id = s.id AND h.changed_at < v_end),
      (SELECT max(i.created_at) FROM public.bank_statement_imports i WHERE i.school_id = s.id AND i.created_at < v_end),
      (SELECT max(a.created_at) FROM public.audit_log a WHERE a.school_id = s.id AND a.created_at < v_end)),
    NOT EXISTS (SELECT 1 FROM public.bank_accounts a WHERE a.school_id = s.id AND a.ativa AND NOT COALESCE(a.extrato_esporadico, false))
    OR EXISTS (SELECT 1 FROM public.bank_statement_imports i JOIN public.bank_accounts a ON a.id = i.account_id
      WHERE i.school_id = s.id AND i.created_at >= v_start AND i.created_at < v_end AND a.ativa AND NOT COALESCE(a.extrato_esporadico, false))
  FROM (SELECT * FROM public.schools WHERE public.can_see_school(id)) s
  LEFT JOIN public.school_management_settings sms ON sms.school_id = s.id
  LEFT JOIN LATERAL (SELECT count(*) FILTER (WHERE b.recon_status <> 'nao_aplica') AS req,
      count(*) FILTER (WHERE b.recon_status = 'conciliado') AS ok,
      count(*) FILTER (WHERE b.recon_status = 'pendente') AS pend_old,
      CASE WHEN EXISTS (SELECT 1 FROM public.school_features f WHERE f.school_id = s.id AND f.feature_key = 'recon_ignorar_pendencias' AND f.enabled) THEN 0 ELSE (SELECT count(*) FROM public.recon_pending_items(s.id, v_ref, v_ref) p) END AS pend
    FROM public.bank_transactions b WHERE b.school_id = s.id AND b.data = v_ref::text AND NOT EXISTS (SELECT 1 FROM public.school_features f WHERE f.school_id = s.id AND f.feature_key = 'recon_ignorar_pendencias' AND f.enabled) AND COALESCE(b.is_forecast, false) = false) bt ON true
  WHERE COALESCE(sms.is_active, true) AND NOT public.is_demo_school(s.id) AND (v_all OR sms.responsible_user_id = auth.uid() OR sms.responsible_user_id IN (SELECT ts.member_id FROM public.team_supervision ts WHERE ts.supervisor_id = auth.uid()) OR (NOT EXISTS (SELECT 1 FROM public.profiles pz WHERE pz.user_id = auth.uid() AND pz.admin_scope = 'all') AND public.user_has_school_access(auth.uid(), s.id)));
END; $function$;

CREATE OR REPLACE FUNCTION public.get_management_portfolio(_month text)
 RETURNS TABLE(school_id uuid, school_name text, responsible_user_id uuid, responsible_email text, closing_due_day integer, data_updated_through text, last_activity_at timestamp with time zone, reconciliation_percent numeric, reconciliation_pending bigint, closing_percent numeric, checklist_pending bigint, report_delivered boolean, period_closed boolean, waiting_for_client boolean, review_complete boolean, next_action text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_all boolean;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  IF _month !~ '^[0-9]{4}-[0-9]{2}$' THEN RAISE EXCEPTION 'Período inválido.'; END IF;
  v_all := public.can_oversee_team();
  RETURN QUERY SELECT s.id, s.nome, sms.responsible_user_id, rp.email, COALESCE(sms.closing_due_day, 10),
    GREATEST(fe.last_date, re.last_date, bt.last_date),
    la.last_activity,
    CASE WHEN COALESCE(bt.recon_required, 0) = 0 THEN NULL ELSE round((COALESCE(bt.reconciled, 0)::numeric / bt.recon_required::numeric) * 100, 1) END,
    COALESCE(bt.recon_pending, 0),
    CASE WHEN COALESCE(cl.applicable, 0) = 0 THEN NULL ELSE round((COALESCE(cl.completed, 0)::numeric / cl.applicable::numeric) * 100, 1) END,
    COALESCE(cl.pending, 0), (rd.id IS NOT NULL),
    EXISTS (SELECT 1 FROM public.period_closures pc WHERE pc.school_id = s.id AND pc.month = _month AND pc.status = 'closed'),
    COALESCE(mc.waiting_for_client, false), COALESCE(mc.review_complete, false), mc.next_action
  FROM (SELECT * FROM public.schools WHERE public.can_see_school(id)) s
  LEFT JOIN public.school_management_settings sms ON sms.school_id = s.id
  LEFT JOIN public.profiles rp ON rp.user_id = sms.responsible_user_id
  LEFT JOIN public.monthly_closing_cycles mc ON mc.school_id = s.id AND mc.month = _month
  LEFT JOIN public.report_deliveries rd ON rd.school_id = s.id AND rd.month = _month
  LEFT JOIN LATERAL (SELECT max(f.data) AS last_date FROM public.financial_entries f WHERE f.school_id = s.id AND left(f.data, 7) <= _month) fe ON true
  LEFT JOIN LATERAL (SELECT max(r.data) AS last_date FROM public.realized_entries r WHERE r.school_id = s.id AND left(r.data, 7) <= _month) re ON true
  LEFT JOIN LATERAL (SELECT max(b.data) AS last_date, count(*) FILTER (WHERE b.recon_status <> 'nao_aplica') AS recon_required,
    count(*) FILTER (WHERE b.recon_status = 'conciliado') AS reconciled, count(*) FILTER (WHERE b.recon_status = 'pendente') - count(*) FILTER (WHERE b.recon_status = 'pendente' AND NOT COALESCE(b.is_forecast, false))
      + (SELECT count(*) FROM public.recon_pending_items(s.id, (to_date(_month || '-01', 'YYYY-MM-DD') + interval '1 month - 1 day')::date, to_date(_month || '-01', 'YYYY-MM-DD')) p) AS recon_pending
    FROM public.bank_transactions b WHERE b.school_id = s.id AND left(b.data, 7) = _month) bt ON true
  LEFT JOIN LATERAL (SELECT count(*) FILTER (WHERE c.status <> 'not_applicable') AS applicable,
    count(*) FILTER (WHERE c.status = 'completed') AS completed, count(*) FILTER (WHERE c.status = 'open') AS pending
    FROM public.monthly_closing_checklist c WHERE c.school_id = s.id AND c.month = _month) cl ON true
  LEFT JOIN LATERAL (
    SELECT max(t.ts) AS last_activity FROM (
      SELECT max(f.created_at) AS ts FROM public.financial_entries f WHERE f.school_id = s.id
      UNION ALL SELECT max(f.imported_at) FROM public.financial_entries f WHERE f.school_id = s.id
      UNION ALL SELECT max(r.created_at) FROM public.realized_entries r WHERE r.school_id = s.id
      UNION ALL SELECT max(b.created_at) FROM public.bank_transactions b WHERE b.school_id = s.id
      UNION ALL SELECT max(i.created_at) FROM public.bank_statement_imports i WHERE i.school_id = s.id
      UNION ALL SELECT max(h.changed_at) FROM public.bank_reconciliation_history h WHERE h.school_id = s.id
      UNION ALL SELECT max(a.created_at) FROM public.audit_log a WHERE a.school_id = s.id
      UNION ALL SELECT max(c.completed_at) FROM public.monthly_closing_checklist c WHERE c.school_id = s.id AND c.completed_by IS NOT NULL AND c.status = 'completed'
    ) t
  ) la ON true
  WHERE COALESCE(sms.is_active, true) AND NOT public.is_demo_school(s.id) AND (v_all OR sms.responsible_user_id = auth.uid() OR sms.responsible_user_id IN (SELECT ts.member_id FROM public.team_supervision ts WHERE ts.supervisor_id = auth.uid()) OR (NOT EXISTS (SELECT 1 FROM public.profiles pz WHERE pz.user_id = auth.uid() AND pz.admin_scope = 'all') AND public.user_has_school_access(auth.uid(), s.id)))
  ORDER BY s.nome;
END; $function$;

CREATE OR REPLACE FUNCTION public.close_recon_day(_school_id uuid, _day date)
 RETURNS TABLE(ok boolean, transaction_id uuid, account_name text, data text, descricao text, valor numeric, tipo text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE n int;
BEGIN
  IF NOT public.is_admin() OR NOT (public.is_super_admin() OR public.user_has_school_access(auth.uid(), _school_id)
     OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.admin_scope = 'all')) THEN
    RAISE EXCEPTION 'Acesso restrito à equipe autorizada.';
  END IF;
  SELECT count(*) INTO n FROM public.recon_pending_items(_school_id, _day, DATE '2026-10-01') p WHERE NOT p.justified;
  IF n > 0 THEN
    RETURN QUERY SELECT false, p.transaction_id, p.account_name, p.data,
        CASE WHEN p.kind = 'sem_planilha' THEN 'Falta a planilha de recebimentos — ' || p.descricao ELSE p.descricao END, p.valor, p.tipo
      FROM public.recon_pending_items(_school_id, _day, DATE '2026-10-01') p WHERE NOT p.justified
     ORDER BY p.data, p.valor;
    RETURN;
  END IF;
  INSERT INTO public.bank_recon_day_closures (school_id, dia, closed_by, closed_by_email)
  VALUES (_school_id, _day, auth.uid(), (SELECT email FROM public.profiles WHERE user_id = auth.uid()))
  ON CONFLICT (school_id, dia) DO UPDATE SET closed_by = EXCLUDED.closed_by, closed_by_email = EXCLUDED.closed_by_email, closed_at = now();
  RETURN QUERY SELECT true, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::numeric, NULL::text;
END; $function$;

CREATE OR REPLACE FUNCTION public.get_management_reconciliation_backlog(_day date)
 RETURNS TABLE(transaction_id uuid, school_id uuid, data text, descricao text, valor numeric, tipo text, account_name text, reason_name text, justification_note text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_all boolean;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  v_all := public.can_oversee_team();
  RETURN QUERY SELECT p.transaction_id, sc.id, p.data, p.descricao, p.valor, p.tipo, p.account_name, r.nome, p.note
  FROM (SELECT s.id FROM public.schools s
        LEFT JOIN public.school_management_settings sms ON sms.school_id = s.id
        WHERE public.can_see_school(s.id)
          AND NOT EXISTS (SELECT 1 FROM public.school_features f WHERE f.school_id = s.id AND f.feature_key = 'recon_ignorar_pendencias' AND f.enabled)
          AND COALESCE(sms.is_active, true) AND (v_all OR sms.responsible_user_id = auth.uid() OR sms.responsible_user_id IN (SELECT ts.member_id FROM public.team_supervision ts WHERE ts.supervisor_id = auth.uid()) OR (NOT EXISTS (SELECT 1 FROM public.profiles pz WHERE pz.user_id = auth.uid() AND pz.admin_scope = 'all') AND public.user_has_school_access(auth.uid(), s.id)))
        OFFSET 0) sc
  CROSS JOIN LATERAL public.recon_pending_items(sc.id, _day - 1) p
  LEFT JOIN public.recon_justification_reasons r ON r.id = p.reason_id
  ORDER BY p.data, p.valor;
END; $function$;

DO $$
DECLARE s uuid;
BEGIN
  FOR s IN SELECT DISTINCT school_id FROM public.card_sheet_rows WHERE source_kind = 'recebimento' AND adquirente = 'Stone' LOOP
    PERFORM public._card_refresh_coverage(s);
  END LOOP;
END $$;

-- conferência: sem depósitos cobertos (o processo começa em 18/12), a contagem nova tem que ser idêntica à antiga em toda empresa
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT s.id, s.nome,
      (SELECT count(*) FROM public.bank_transactions b WHERE b.school_id = s.id AND b.recon_status = 'pendente' AND NOT coalesce(b.is_forecast, false) AND b.data >= '2026-09-01' AND b.data <= '2026-12-17') AS antes,
      (SELECT count(*) FROM public.recon_pending_items(s.id, DATE '2026-12-17')) AS depois
    FROM public.schools s LOOP
    IF r.antes <> r.depois THEN RAISE EXCEPTION 'Contagem de pendências mudou em %: % -> %', r.nome, r.antes, r.depois; END IF;
  END LOOP;
END $$;
