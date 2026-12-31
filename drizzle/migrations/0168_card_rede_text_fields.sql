CREATE OR REPLACE FUNCTION public.card_sheet_rows_normalize() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE vl numeric; vb numeric; d date; t text; q text; old jsonb; cur jsonb;
BEGIN
  IF NEW.adquirente = 'Stone' AND NEW.source_kind = 'recebimento' AND NEW.raw IS NOT NULL AND public.card_raw_get(NEW.raw, 'STONECODE') IS NOT NULL THEN
    old := jsonb_build_object('liquido', NEW.liquido, 'bruto', NEW.bruto, 'taxa', NEW.taxa, 'bandeira', NEW.bandeira, 'forma', NEW.forma, 'parcela', NEW.parcela, 'nsu', NEW.nsu, 'data_venda', NEW.data_venda, 'data_pagamento', NEW.data_pagamento);
    vl := public.card_money(public.card_raw_get(NEW.raw, 'VALOR LIQUIDO'));
    vb := public.card_money(public.card_raw_get(NEW.raw, 'VALOR BRUTO'));
    IF vl IS NOT NULL THEN NEW.liquido := vl; END IF;
    IF vb IS NOT NULL THEN NEW.bruto := vb; END IF;
    IF vl IS NOT NULL AND vb IS NOT NULL THEN NEW.taxa := round(vb - vl, 2); END IF;
    NEW.bandeira := coalesce(public.card_text(public.card_raw_get(NEW.raw, 'BANDEIRA')), NEW.bandeira);
    NEW.forma := coalesce(public.card_text(public.card_raw_get(NEW.raw, 'PRODUTO')), NEW.forma);
    t := public.card_text(public.card_raw_get(NEW.raw, 'N DA PARCELA'));
    q := public.card_text(public.card_raw_get(NEW.raw, 'QTD DE PARCELAS'));
    IF t IS NOT NULL THEN NEW.parcela := t || coalesce('/' || q, ''); END IF;
    NEW.nsu := public.card_text(public.card_raw_get(NEW.raw, 'STONE ID'));
    d := public.card_date(public.card_raw_get(NEW.raw, 'DATA DA VENDA'));
    IF d IS NOT NULL THEN NEW.data_venda := d; END IF;
    d := public.card_date(public.card_raw_get(NEW.raw, 'DATA DE VENCIMENTO'));
    IF d IS NOT NULL THEN NEW.data_pagamento := d; END IF;
    NEW.situacao := public.card_text(public.card_raw_get(NEW.raw, 'ULTIMO STATUS'));
    NEW.categoria := public.card_text(public.card_raw_get(NEW.raw, 'CATEGORIA'));
    NEW.terminal := public.card_text(public.card_raw_get(NEW.raw, 'STONECODE'));
    cur := jsonb_build_object('liquido', NEW.liquido, 'bruto', NEW.bruto, 'taxa', NEW.taxa, 'bandeira', NEW.bandeira, 'forma', NEW.forma, 'parcela', NEW.parcela, 'nsu', NEW.nsu, 'data_venda', NEW.data_venda, 'data_pagamento', NEW.data_pagamento);
    IF NEW.original_cols IS NULL AND cur IS DISTINCT FROM old THEN NEW.original_cols := old; END IF;
  END IF;
  IF NEW.adquirente = 'Rede' AND NEW.source_kind = 'recebimento' THEN
    NEW.nsu := coalesce(public.card_text(public.card_raw_get(NEW.raw, 'NSU/CV')), NEW.nsu);
    NEW.terminal := coalesce(public.card_text(public.card_raw_get(NEW.raw, 'estabelecimento')), NEW.terminal);
    NEW.situacao := CASE lower(public.card_text(public.card_raw_get(NEW.raw, 'status'))) WHEN 'paga' THEN 'Pago' WHEN 'pago' THEN 'Pago' ELSE 'Aberto' END;
    NEW.categoria := 'Venda';
  END IF;
  NEW.card_key := CASE WHEN NEW.adquirente = 'Stone' AND coalesce(NEW.nsu, '') <> '' AND NEW.terminal IS NOT NULL
    THEN concat_ws('|', 'S', NEW.nsu, NEW.parcela, NEW.categoria, NEW.data_pagamento::text, NEW.liquido::text) WHEN NEW.adquirente = 'Rede' AND coalesce(NEW.nsu, '') <> '' AND NEW.terminal IS NOT NULL
    THEN concat_ws('|', 'R', NEW.terminal, NEW.nsu, NEW.parcela, NEW.data_pagamento::text, NEW.liquido::text) ELSE NEW.row_key END;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.card_like(_d text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT coalesce(_d, '') ~* '(stone|redecard|rede cart|receb[ií]vel de cart|recebimento vendas|\mcr\s*(cmp|compras|cp)\M|domicilio cartao|antecip|\m(visa|master|mastercard|mstd|elo|amex|maestro|hipercard)\M)'
$$;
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
  SELECT DISTINCT ON (r.adquirente, r.card_key) r.id, r.data_pagamento, r.adquirente || '|' || coalesce(r.terminal, ''), lower(coalesce(r.bandeira, '')), lower(coalesce(r.forma, '')), r.liquido, NULL::uuid
  FROM public.card_sheet_rows r
  WHERE r.school_id = _school AND r.source_kind = 'recebimento' AND r.adquirente IN ('Stone', 'Rede') AND public.card_row_paid(r.situacao, r.data_pagamento)
    AND r.data_pagamento >= public.card_recon_start() AND r.liquido IS NOT NULL AND r.liquido <> 0
  ORDER BY r.adquirente, r.card_key, r.imported_at DESC, r.id;
  INSERT INTO _cc_deps
  SELECT b.id, b.data::date, b.valor, NULL::uuid
  FROM public.bank_transactions b JOIN public.bank_accounts a ON a.id = b.account_id
  WHERE b.school_id = _school AND b.tipo = 'entrada' AND NOT coalesce(b.is_forecast, false) AND b.transfer_pair_id IS NULL
    AND coalesce(b.movement_kind, 'normal') = 'normal' AND NOT coalesce(a.is_virtual, false)
    AND b.data >= public.card_recon_start()::text AND b.data ~ '^\d{4}-\d{2}-\d{2}$' AND public.card_like(b.descricao);

  FOREACH k IN ARRAY ARRAY['terminal || ''|'' || band || ''|'' || prod', 'terminal || ''|'' || prod', 'terminal || ''|'' || band', 'terminal', 'split_part(terminal, ''|'', 1) || ''|'' || prod', 'split_part(terminal, ''|'', 1)'] LOOP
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
  WITH g AS (SELECT d, round(sum(v), 2) AS s FROM _cc_rows WHERE gid IS NULL GROUP BY 1 HAVING sum(v) > 0 AND count(DISTINCT split_part(terminal, '|', 1)) = 1),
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

CREATE OR REPLACE FUNCTION public.card_group_cards(_school uuid, _group uuid, _day date DEFAULT NULL::date)
 RETURNS TABLE(id uuid, data_venda date, data_pagamento date, bandeira text, forma text, parcela text, nsu text, categoria text, situacao text, terminal text, bruto numeric, liquido numeric, precisa_baixa boolean, status text, reason_id uuid, note text, settled_by_email text, settled_at timestamp with time zone)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public AS $$
BEGIN
 IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
 RETURN QUERY SELECT r.id,r.data_venda,r.data_pagamento,r.bandeira,r.forma,r.parcela,r.nsu,r.categoria,r.situacao,r.terminal,r.bruto,r.liquido,
 (r.liquido>0 AND coalesce(r.categoria,'Venda')='Venda'),coalesce(st.status,'aberto'),st.reason_id,st.note,st.settled_by_email,st.settled_at
 FROM public.card_sheet_rows r LEFT JOIN public.card_row_settlements st ON st.school_id=r.school_id AND st.adquirente=r.adquirente AND st.card_key=r.card_key
 WHERE r.school_id=_school AND r.source_kind='recebimento' AND ((_group IS NOT NULL AND r.coverage_group_id=_group)
 OR (_group IS NULL AND _day IS NOT NULL AND r.coverage_group_id IS NULL AND r.adquirente IN('Stone','Rede') AND r.data_pagamento=_day))
 ORDER BY r.terminal,r.bandeira,r.forma,r.liquido DESC,r.id;
END $$;

CREATE OR REPLACE FUNCTION public.card_pending_cards(_school uuid, _until date)
RETURNS TABLE(id uuid, group_id uuid, deposit_id uuid, deposit_date text, account_name text, account_id uuid,
 adquirente text, final_cartao text, nsu text, data_venda date, data_pagamento date, bandeira text, forma text, parcela text,
 categoria text, situacao text, terminal text, bruto numeric, liquido numeric, precisa_baixa boolean,
 status text, reason_id uuid, note text, settled_by_email text, settled_at timestamptz,
 lot_total numeric, lot_settled numeric, lot_open numeric, lot_cards integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public AS $$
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
 CASE WHEN c.adquirente='Rede' THEN right(regexp_replace(coalesce(public.card_text(public.card_raw_get(c.raw,'número do cartão')),''),'[^0-9]','','g'),4) ELSE NULL END,
 c.nsu,c.data_venda,c.data_pagamento,c.bandeira,c.forma,c.parcela,c.categoria,c.situacao,c.terminal,c.bruto,c.liquido,true,
 c.st_status,c.st_reason,c.st_note,c.st_email,c.st_at,l.total,l.settled,l.opened,l.n
 FROM cards c JOIN lots l ON l.gid=c.coverage_group_id
 JOIN LATERAL (SELECT b.id,b.data,b.account_id, string_agg(a.nome, ' / ') OVER () AS acc
 FROM public.card_deposit_coverage cv JOIN public.bank_transactions b ON b.id=cv.bank_transaction_id
 JOIN public.bank_accounts a ON a.id=b.account_id
 WHERE cv.school_id=_school AND cv.group_id=c.coverage_group_id AND b.data<=_until::text
 ORDER BY b.id LIMIT 1) dep ON true ORDER BY dep.data,c.coverage_group_id,c.id;
END $$;
REVOKE ALL ON FUNCTION public.card_pending_cards(uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.card_pending_cards(uuid,date) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.get_management_reconciliation_backlog_v2(_day date)
RETURNS TABLE(transaction_id uuid, school_id uuid, data text, descricao text, valor numeric, tipo text, account_name text,
 reason_name text, justification_note text, kind text, card_row_id uuid, group_id uuid, nsu text, final_cartao text,
 adquirente text, lot_total numeric, lot_settled numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public AS $$
DECLARE v_all boolean;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
 v_all := public.can_oversee_team();
 RETURN QUERY SELECT p.transaction_id,sc.id,p.data,p.descricao,p.valor,p.tipo,p.account_name,j.nome,p.note,
 p.kind,p.card_row_id,r.coverage_group_id,r.nsu,
 CASE WHEN r.adquirente='Rede' THEN right(regexp_replace(coalesce(public.card_text(public.card_raw_get(r.raw,'número do cartão')),''),'[^0-9]','','g'),4) ELSE NULL END,
 r.adquirente,l.total,l.settled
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
 ORDER BY p.data,p.valor,p.transaction_id,p.card_row_id;
END $$;
REVOKE ALL ON FUNCTION public.get_management_reconciliation_backlog_v2(date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_management_reconciliation_backlog_v2(date) TO authenticated,service_role;
