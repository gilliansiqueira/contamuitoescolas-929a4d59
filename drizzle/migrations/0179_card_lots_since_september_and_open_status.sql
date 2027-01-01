CREATE OR REPLACE FUNCTION public.card_recon_start() RETURNS date LANGUAGE sql IMMUTABLE AS $$ SELECT DATE '2026-09-01' $$;

CREATE OR REPLACE FUNCTION public.card_settle_required_from() RETURNS date LANGUAGE sql IMMUTABLE AS $$ SELECT DATE '2026-12-18' $$;

-- Antes de card_settle_required_from() o depósito só participa dos lotes enquanto está pendente (ou foi conciliado pelas próprias baixas).
CREATE OR REPLACE FUNCTION public.card_lot_active(_data text, _recon_status text, _recon_source text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT _data >= '2026-12-18' OR _recon_status = 'pendente' OR coalesce(_recon_source, '') = 'planilha_cartao'
$$;

CREATE OR REPLACE FUNCTION public.card_deposit_acquirer(_d text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN coalesce(_d, '') ~* 'stone' THEN 'Stone' WHEN coalesce(_d, '') ~* '(redecard|\mrede\M)' THEN 'Rede' END
$$;

GRANT EXECUTE ON FUNCTION public.card_settle_required_from() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.card_lot_active(text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.card_deposit_acquirer(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public._card_refresh_coverage(_school uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE k text; n integer; pass integer; flt text; hav text; sfx text;
  today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('card_cov'), hashtext(_school::text));
  DELETE FROM public.card_deposit_coverage WHERE school_id = _school;
  UPDATE public.card_sheet_rows SET coverage_group_id = NULL WHERE school_id = _school AND coverage_group_id IS NOT NULL;
  CREATE TEMP TABLE IF NOT EXISTS _cc_rows2 (id uuid, d date, terminal text, band text, prod text, v numeric, gid uuid, ab boolean) ON COMMIT DROP;
  CREATE TEMP TABLE IF NOT EXISTS _cc_deps (id uuid, d date, v numeric, gid uuid) ON COMMIT DROP;
  TRUNCATE _cc_rows2, _cc_deps;
  -- última versão de cada cartão; 'Aberto' com data já vencida entra só na segunda passada (ab = true)
  INSERT INTO _cc_rows2
  SELECT x.id, x.data_pagamento, x.adquirente || '|' || coalesce(x.terminal, ''), lower(coalesce(x.bandeira, '')), lower(coalesce(x.forma, '')), x.liquido, NULL::uuid,
    NOT public.card_row_paid(x.situacao, x.data_pagamento)
  FROM (
    SELECT DISTINCT ON (r.adquirente, r.card_key) r.id, r.data_pagamento, r.adquirente, r.terminal, r.bandeira, r.forma, r.liquido, r.situacao
    FROM public.card_sheet_rows r
    WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.adquirente IN ('Stone', 'Rede')
      AND r.data_pagamento >= public.card_recon_start() AND r.liquido IS NOT NULL AND r.liquido <> 0
      AND (public.card_row_paid(r.situacao, r.data_pagamento) OR (r.situacao = 'Aberto' AND r.data_pagamento <= today))
    ORDER BY r.adquirente, r.card_key, r.imported_at DESC, r.id
  ) x;
  INSERT INTO _cc_deps
  SELECT b.id, b.data::date, b.valor, NULL::uuid
  FROM public.bank_transactions b JOIN public.bank_accounts a ON a.id = b.account_id
  WHERE b.school_id = _school AND b.tipo = 'entrada' AND NOT coalesce(b.is_forecast, false) AND b.transfer_pair_id IS NULL
    AND coalesce(b.movement_kind, 'normal') = 'normal' AND NOT coalesce(a.is_virtual, false)
    AND b.data >= public.card_recon_start()::text AND b.data ~ '^\d{4}-\d{2}-\d{2}$' AND public.card_like(b.descricao)
    AND public.card_lot_active(b.data, b.recon_status, b.recon_source);

  -- passada 1: só recebimentos pagos; passada 2: o que sobrou, exigindo ao menos um 'Aberto' no grupo (confirmado pelo extrato)
  FOR pass IN 1..2 LOOP
    flt := CASE pass WHEN 1 THEN 'NOT ab' ELSE 'true' END;
    hav := CASE pass WHEN 1 THEN 'true' ELSE 'bool_or(ab)' END;
    sfx := CASE pass WHEN 1 THEN '' ELSE '_aberto' END;
    FOREACH k IN ARRAY ARRAY['terminal || ''|'' || band || ''|'' || prod', 'terminal || ''|'' || prod', 'terminal || ''|'' || band', 'terminal', 'split_part(terminal, ''|'', 1) || ''|'' || prod', 'split_part(terminal, ''|'', 1)'] LOOP
      EXECUTE format($q$
        WITH g AS (SELECT d, %1$s AS k, round(sum(v), 2) AS s FROM _cc_rows2 WHERE gid IS NULL AND (%4$s) GROUP BY 1, 2 HAVING sum(v) > 0 AND (%5$s)),
        c AS (SELECT g.d, g.k, g.s, p.id AS dep, p.v AS pv, count(*) OVER (PARTITION BY g.d, g.k) AS ng, count(*) OVER (PARTITION BY p.id) AS nd
              FROM g JOIN _cc_deps p ON p.gid IS NULL AND p.d = g.d AND abs(p.v - g.s) <= 0.05),
        pick AS MATERIALIZED (SELECT d, k, s, dep, pv, gen_random_uuid() AS gid FROM c WHERE ng = 1 AND nd = 1),
        u1 AS (UPDATE _cc_rows2 r SET gid = pick.gid FROM pick WHERE r.gid IS NULL AND (%4$s) AND r.d = pick.d AND (%1$s) = pick.k RETURNING 1),
        u2 AS (UPDATE _cc_deps p SET gid = pick.gid FROM pick WHERE p.id = pick.dep RETURNING 1)
        INSERT INTO public.card_deposit_coverage (school_id, bank_transaction_id, group_id, dia, nivel, total_planilha, total_banco, diferenca)
        SELECT %2$L::uuid, pick.dep, pick.gid, pick.d, %3$L, pick.s, pick.pv, round(pick.pv - pick.s, 2) FROM pick
      $q$, k, _school, k || sfx, flt, hav);
    END LOOP;

    -- vários depósitos do dia somados = cartões restantes do dia
    EXECUTE format($q$
      WITH g AS (SELECT d, round(sum(v), 2) AS s FROM _cc_rows2 WHERE gid IS NULL AND (%2$s) GROUP BY 1 HAVING sum(v) > 0 AND count(DISTINCT split_part(terminal, '|', 1)) = 1 AND (%3$s)),
      dd AS (SELECT d, round(sum(v), 2) AS s, count(*) AS n FROM _cc_deps WHERE gid IS NULL GROUP BY 1),
      pick AS MATERIALIZED (SELECT g.d, g.s, dd.s AS ds, gen_random_uuid() AS gid FROM g JOIN dd USING (d) WHERE dd.n >= 2 AND abs(g.s - dd.s) <= 0.05 + 0.01 * dd.n),
      u1 AS (UPDATE _cc_rows2 r SET gid = pick.gid FROM pick WHERE r.gid IS NULL AND (%2$s) AND r.d = pick.d RETURNING 1),
      u2 AS (UPDATE _cc_deps p SET gid = pick.gid FROM pick WHERE p.gid IS NULL AND p.d = pick.d RETURNING p.id, pick.gid AS g2, pick.d AS d2, pick.s AS s2, pick.ds AS ds2)
      INSERT INTO public.card_deposit_coverage (school_id, bank_transaction_id, group_id, dia, nivel, total_planilha, total_banco, diferenca)
      SELECT %1$L::uuid, u2.id, u2.g2, u2.d2, %4$L, u2.s2, u2.ds2, round(u2.ds2 - u2.s2, 2) FROM u2
    $q$, _school, flt, hav, 'dia_varios' || sfx);
  END LOOP;

  UPDATE public.card_sheet_rows r SET coverage_group_id = t.gid FROM _cc_rows2 t WHERE r.id = t.id AND t.gid IS NOT NULL;
  SELECT count(*) INTO n FROM public.card_deposit_coverage WHERE school_id = _school;
  PERFORM public._card_sync_deposit_status(_school);
  RETURN n;
END $function$;

CREATE OR REPLACE FUNCTION public.card_cov_stmt_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s uuid;
BEGIN
  FOR s IN EXECUTE format('SELECT DISTINCT school_id FROM %I %s', TG_ARGV[0], coalesce(TG_ARGV[1], '')) LOOP
    IF EXISTS (SELECT 1 FROM public.card_sheet_rows r WHERE r.school_id = s AND r.source_kind = 'recebimento' AND r.adquirente IN ('Stone', 'Rede'))
       OR EXISTS (SELECT 1 FROM public.card_deposit_coverage c WHERE c.school_id = s) THEN
      BEGIN
        PERFORM public._card_refresh_coverage(s);
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'card coverage refresh failed for %: %', s, SQLERRM;
      END;
    END IF;
  END LOOP;
  RETURN NULL;
END $function$;

CREATE OR REPLACE FUNCTION public.recon_pending_items(_school uuid, _until date, _from date DEFAULT '2026-09-01'::date)
 RETURNS TABLE(kind text, transaction_id uuid, card_row_id uuid, data text, descricao text, valor numeric, tipo text, account_name text, justified boolean, reason_id uuid, note text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    -- antes de card_settle_required_from() o depósito conciliado do jeito antigo não volta como lote
    WHERE b.school_id = _school AND (b.recon_status = 'pendente' OR (c.group_id IN (SELECT gid FROM open_groups) AND b.data >= public.card_settle_required_from()::text))
      AND coalesce(b.is_forecast, false) = false
      AND b.data >= _from::text AND b.data <= _until::text
  ),
  has_sheet AS (SELECT EXISTS (SELECT 1 FROM public.card_sheet_rows r WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.adquirente IN ('Stone', 'Rede')) AS ok)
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
$function$;

CREATE OR REPLACE FUNCTION public.card_coverage_summary(_school uuid)
 RETURNS TABLE(transaction_id uuid, group_id uuid, nivel text, cards_total integer, cards_open integer, cards_unjustified integer, open_valor numeric, diferenca numeric, sem_planilha boolean, sobra_planilha numeric, sobra_banco numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
 RETURN QUERY WITH g AS (
 SELECT r.coverage_group_id AS gid,count(*)::int AS total,count(*) FILTER(WHERE st.status IS DISTINCT FROM 'baixado')::int AS abertos,
 count(*) FILTER(WHERE st.status IS NULL OR st.status='aberto')::int AS semjust,coalesce(sum(r.liquido) FILTER(WHERE st.status IS DISTINCT FROM 'baixado'),0) AS aberto_valor
 FROM public.card_sheet_rows r LEFT JOIN public.card_row_settlements st ON st.school_id=r.school_id AND st.adquirente=r.adquirente AND st.card_key=r.card_key
 WHERE r.school_id=_school AND r.coverage_group_id IS NOT NULL AND r.liquido>0 AND coalesce(r.categoria,'Venda')='Venda' GROUP BY 1)
 SELECT c.bank_transaction_id,c.group_id,c.nivel,coalesce(g.total,0),coalesce(g.abertos,0),coalesce(g.semjust,0),coalesce(g.aberto_valor,0),c.diferenca,false,NULL::numeric,NULL::numeric
 FROM public.card_deposit_coverage c JOIN public.bank_transactions bt ON bt.id=c.bank_transaction_id LEFT JOIN g ON g.gid=c.group_id
 WHERE c.school_id=_school AND public.card_lot_active(bt.data,bt.recon_status,bt.recon_source)
 UNION ALL
 SELECT p.transaction_id,NULL::uuid,NULL::text,0,0,0,0::numeric,NULL::numeric,true,
 (SELECT round(sum(r.liquido),2) FROM public.card_sheet_rows r WHERE r.school_id=_school AND r.source_kind='recebimento' AND r.adquirente IN('Stone','Rede') AND public.card_row_paid(r.situacao,r.data_pagamento) AND r.coverage_group_id IS NULL AND r.data_pagamento=p.data::date),
 (SELECT round(sum(b.valor),2) FROM public.bank_transactions b WHERE b.school_id=_school AND b.tipo='entrada' AND b.data=p.data AND NOT coalesce(b.is_forecast,false) AND b.transfer_pair_id IS NULL AND coalesce(b.movement_kind,'normal')='normal' AND public.card_like(b.descricao) AND NOT EXISTS(SELECT 1 FROM public.card_deposit_coverage c WHERE c.bank_transaction_id=b.id))
 FROM public.recon_pending_items(_school,DATE '2999-12-31',public.card_recon_start()) p WHERE p.kind='sem_planilha';
END $function$;

CREATE OR REPLACE FUNCTION public.card_pending_cards(_school uuid, _until date)
 RETURNS TABLE(id uuid, group_id uuid, deposit_id uuid, deposit_date text, account_name text, account_id uuid, adquirente text, final_cartao text, nsu text, data_venda date, data_pagamento date, bandeira text, forma text, parcela text, categoria text, situacao text, terminal text, bruto numeric, liquido numeric, precisa_baixa boolean, status text, reason_id uuid, note text, settled_by_email text, settled_at timestamp with time zone, lot_total numeric, lot_settled numeric, lot_open numeric, lot_cards integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
 RETURN QUERY WITH cards AS (
 SELECT r.*, coalesce(st.status, 'aberto') AS st_status, st.reason_id AS st_reason, st.note AS st_note,
 st.settled_by_email AS st_email, st.settled_at AS st_at
 FROM public.card_sheet_rows r LEFT JOIN public.card_row_settlements st
 ON st.school_id=r.school_id AND st.adquirente=r.adquirente AND st.card_key=r.card_key
 WHERE r.school_id=_school AND r.coverage_group_id IS NOT NULL AND r.liquido>0 AND coalesce(r.categoria,'Venda')='Venda'
 ), lots AS (
 SELECT c.coverage_group_id AS gid, sum(c.liquido) AS total,
 coalesce(sum(c.liquido) FILTER(WHERE c.st_status='baixado'),0) AS settled,
 coalesce(sum(c.liquido) FILTER(WHERE c.st_status<>'baixado'),0) AS opened, count(*)::int AS n FROM cards c GROUP BY 1
 )
 SELECT c.id,c.coverage_group_id,dep.id,dep.data,dep.acc,dep.account_id,c.adquirente,
 CASE WHEN c.adquirente='Rede' THEN right(regexp_replace(coalesce(public.card_text(public.card_raw_get(c.raw,'NUMERO DO CARTAO')),''),'[^0-9]','','g'),4) ELSE NULL END,
 c.nsu,c.data_venda,c.data_pagamento,c.bandeira,c.forma,c.parcela,c.categoria,c.situacao,c.terminal,c.bruto,c.liquido,true,
 c.st_status,c.st_reason,c.st_note,c.st_email,c.st_at,l.total,l.settled,l.opened,l.n
 FROM cards c JOIN lots l ON l.gid=c.coverage_group_id
 JOIN LATERAL (SELECT b.id,b.data,b.account_id, string_agg(a.nome, ' / ') OVER () AS acc
 FROM public.card_deposit_coverage cv JOIN public.bank_transactions b ON b.id=cv.bank_transaction_id
 JOIN public.bank_accounts a ON a.id=b.account_id
 WHERE cv.school_id=_school AND cv.group_id=c.coverage_group_id AND b.data<=_until::text
 AND public.card_lot_active(b.data,b.recon_status,b.recon_source)
 ORDER BY b.id LIMIT 1) dep ON true ORDER BY dep.data,c.coverage_group_id,c.id;
END $function$;

-- Por que um depósito de cartão pendente não está detalhado (só apresentação; nunca entra em cálculo financeiro).
CREATE OR REPLACE FUNCTION public.card_deposit_detail(_school uuid, _data text, _descricao text)
 RETURNS TABLE(status text, sent_at timestamp with time zone, diff numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH acq AS (SELECT public.card_deposit_acquirer(_descricao) AS a, CASE WHEN _data ~ '^\d{4}-\d{2}-\d{2}$' THEN _data::date END AS d),
  rws AS (
    SELECT DISTINCT ON (r.adquirente, coalesce(r.card_key, r.id::text)) r.adquirente, r.situacao, r.coverage_group_id, r.liquido, r.imported_at, r.data_pagamento
    FROM public.card_sheet_rows r, acq
    WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.data_pagamento = acq.d AND (acq.a IS NULL OR r.adquirente = acq.a)
    ORDER BY r.adquirente, coalesce(r.card_key, r.id::text), r.imported_at DESC, r.id
  ),
  agg AS (
    SELECT count(*) AS n, count(*) FILTER (WHERE adquirente IN ('Stone', 'Rede')) AS sr,
      count(*) FILTER (WHERE adquirente IN ('Stone', 'Rede') AND coverage_group_id IS NULL AND NOT public.card_row_paid(situacao, data_pagamento)) AS ab,
      coalesce(sum(liquido) FILTER (WHERE adquirente IN ('Stone', 'Rede') AND coverage_group_id IS NULL), 0) AS free, max(imported_at) AS sent
    FROM rws
  ),
  bank AS (
    SELECT coalesce(sum(b.valor), 0) AS v
    FROM public.bank_transactions b JOIN public.bank_accounts a2 ON a2.id = b.account_id, acq
    WHERE b.school_id = _school AND b.data = _data AND b.tipo = 'entrada' AND NOT coalesce(b.is_forecast, false) AND b.transfer_pair_id IS NULL
      AND coalesce(b.movement_kind, 'normal') = 'normal' AND NOT coalesce(a2.is_virtual, false) AND public.card_like(b.descricao)
      AND public.card_deposit_acquirer(b.descricao) IS NOT DISTINCT FROM acq.a
      AND NOT EXISTS (SELECT 1 FROM public.card_deposit_coverage c WHERE c.bank_transaction_id = b.id)
  )
  SELECT CASE WHEN agg.n = 0 THEN 'sem_planilha' WHEN agg.sr = 0 THEN 'outra_maquininha' WHEN agg.ab > 0 THEN 'planilha_aberta' ELSE 'nao_fecha' END,
    agg.sent,
    CASE WHEN agg.sr > 0 THEN round(bank.v - agg.free, 2) END
  FROM agg, bank
$function$;
REVOKE ALL ON FUNCTION public.card_deposit_detail(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_deposit_detail(uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.get_management_reconciliation_backlog_v3(_day date)
 RETURNS TABLE(transaction_id uuid, school_id uuid, data text, descricao text, valor numeric, tipo text, account_name text, reason_name text, justification_note text, kind text, card_row_id uuid, group_id uuid, nsu text, final_cartao text, adquirente text, lot_total numeric, lot_settled numeric, lot_nivel text, card_detail_status text, card_detail_sent_at timestamp with time zone, card_detail_diff numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_all boolean;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
 v_all := public.can_oversee_team();
 RETURN QUERY SELECT p.transaction_id,sc.id,p.data,p.descricao,p.valor,p.tipo,p.account_name,j.nome,p.note,
 p.kind,p.card_row_id,r.coverage_group_id,r.nsu,
 CASE WHEN r.adquirente='Rede' THEN right(regexp_replace(coalesce(public.card_text(public.card_raw_get(r.raw,'NUMERO DO CARTAO')),''),'[^0-9]','','g'),4) ELSE NULL END,
 r.adquirente,l.total,l.settled,
 CASE WHEN p.card_row_id IS NOT NULL THEN (SELECT cv.nivel FROM public.card_deposit_coverage cv WHERE cv.bank_transaction_id=p.transaction_id) END,
 d.status,d.sent_at,d.diff
 FROM (SELECT s.id FROM public.schools s LEFT JOIN public.school_management_settings sms ON sms.school_id=s.id
 WHERE public.can_see_school(s.id)
 AND NOT EXISTS(SELECT 1 FROM public.school_features f WHERE f.school_id=s.id AND f.feature_key='recon_ignorar_pendencias' AND f.enabled)
 AND coalesce(sms.is_active,true) AND (v_all OR sms.responsible_user_id=auth.uid()
 OR sms.responsible_user_id IN(SELECT ts.member_id FROM public.team_supervision ts WHERE ts.supervisor_id=auth.uid())
 OR (NOT EXISTS(SELECT 1 FROM public.profiles pz WHERE pz.user_id=auth.uid() AND pz.admin_scope='all') AND public.user_has_school_access(auth.uid(),s.id))) OFFSET 0) sc
 CROSS JOIN LATERAL public.recon_pending_items(sc.id,_day-1) p
 LEFT JOIN public.recon_justification_reasons j ON j.id=p.reason_id
 LEFT JOIN public.card_sheet_rows r ON r.id=p.card_row_id AND r.school_id=sc.id
 LEFT JOIN LATERAL (SELECT sum(x.liquido) AS total,coalesce(sum(x.liquido) FILTER(WHERE st.status='baixado'),0) AS settled
 FROM public.card_sheet_rows x LEFT JOIN public.card_row_settlements st ON st.school_id=x.school_id AND st.adquirente=x.adquirente AND st.card_key=x.card_key
 WHERE x.school_id=sc.id AND x.coverage_group_id=r.coverage_group_id AND x.liquido>0 AND coalesce(x.categoria,'Venda')='Venda') l ON true
 LEFT JOIN LATERAL (SELECT b.data AS bdata, b.descricao AS bdesc FROM public.bank_transactions b JOIN public.bank_accounts ba ON ba.id=b.account_id
 WHERE p.card_row_id IS NULL AND p.tipo='entrada' AND b.id=p.transaction_id AND b.transfer_pair_id IS NULL AND coalesce(b.movement_kind,'normal')='normal'
 AND NOT coalesce(ba.is_virtual,false) AND public.card_like(b.descricao)
 AND NOT EXISTS(SELECT 1 FROM public.card_deposit_coverage cv WHERE cv.bank_transaction_id=b.id)) cd ON true
 LEFT JOIN LATERAL public.card_deposit_detail(sc.id,cd.bdata,cd.bdesc) d ON cd.bdata IS NOT NULL
 ORDER BY p.data,p.valor,p.transaction_id,p.card_row_id;
END $function$;
REVOKE ALL ON FUNCTION public.get_management_reconciliation_backlog_v3(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_management_reconciliation_backlog_v3(date) TO authenticated, service_role;