-- ===== helpers =====
CREATE OR REPLACE FUNCTION public.card_norm_key(_k text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT btrim(regexp_replace(upper(translate(coalesce(_k,''),'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')),'[^A-Z0-9]+',' ','g'))
$$;

CREATE OR REPLACE FUNCTION public.card_raw_get(_raw jsonb, _key text) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT e.value FROM jsonb_each(_raw) e WHERE public.card_norm_key(e.key) = _key AND jsonb_typeof(e.value) <> 'null' LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.card_text(_j jsonb) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT nullif(btrim(_j #>> '{}'), '')
$$;

CREATE OR REPLACE FUNCTION public.card_money(_j jsonb) RETURNS numeric LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s text; neg boolean;
BEGIN
  IF _j IS NULL OR jsonb_typeof(_j) = 'null' THEN RETURN NULL; END IF;
  IF jsonb_typeof(_j) = 'number' THEN RETURN (_j #>> '{}')::numeric; END IF;
  s := regexp_replace(_j #>> '{}', '[R$\s]', '', 'g');
  neg := s LIKE '-%' OR s ~ '^\(.*\)$';
  s := regexp_replace(s, '[()\-]', '', 'g');
  IF s = '' THEN RETURN NULL; END IF;
  IF position(',' in s) > 0 THEN s := replace(replace(s, '.', ''), ',', '.'); END IF;
  IF s !~ '^[0-9]*\.?[0-9]+$' THEN RETURN NULL; END IF;
  RETURN CASE WHEN neg THEN -s::numeric ELSE s::numeric END;
END $$;

CREATE OR REPLACE FUNCTION public.card_date(_j jsonb) RETURNS date LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s text; n numeric;
BEGIN
  IF _j IS NULL OR jsonb_typeof(_j) = 'null' THEN RETURN NULL; END IF;
  s := btrim(_j #>> '{}');
  IF jsonb_typeof(_j) = 'number' THEN
    n := s::numeric;
    IF n BETWEEN 20000 AND 80000 THEN RETURN DATE '1899-12-30' + floor(n)::int; END IF;
    RETURN NULL;
  END IF;
  IF s ~ '^\d{1,2}/\d{1,2}/\d{4}' THEN RETURN to_date(substring(s from '^\d{1,2}/\d{1,2}/\d{4}'), 'DD/MM/YYYY'); END IF;
  IF s ~ '^\d{4}-\d{2}-\d{2}' THEN RETURN left(s, 10)::date; END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.card_like(_d text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(_d, '') ~* '(stone|receb[ií]vel de cart|recebimento vendas|\mcr\s*(cmp|compras|cp)\M|domicilio cartao|antecip|\m(visa|master|mastercard|mstd|elo|amex|maestro|hipercard)\M)'
$$;

-- ===== colunas novas nas linhas das planilhas =====
ALTER TABLE public.card_sheet_rows
  ADD COLUMN IF NOT EXISTS situacao text,
  ADD COLUMN IF NOT EXISTS categoria text,
  ADD COLUMN IF NOT EXISTS terminal text,
  ADD COLUMN IF NOT EXISTS card_key text,
  ADD COLUMN IF NOT EXISTS coverage_group_id uuid,
  ADD COLUMN IF NOT EXISTS original_cols jsonb;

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
  NEW.card_key := CASE WHEN NEW.adquirente = 'Stone' AND coalesce(NEW.nsu, '') <> '' AND NEW.terminal IS NOT NULL
    THEN concat_ws('|', 'S', NEW.nsu, NEW.parcela, NEW.categoria, NEW.data_pagamento::text, NEW.liquido::text) ELSE NEW.row_key END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS card_sheet_rows_normalize ON public.card_sheet_rows;
CREATE TRIGGER card_sheet_rows_normalize BEFORE INSERT OR UPDATE OF raw ON public.card_sheet_rows FOR EACH ROW EXECUTE FUNCTION public.card_sheet_rows_normalize();

-- relê todas as linhas pelo conteúdo original (corrige as planilhas com colunas trocadas)
UPDATE public.card_sheet_rows SET raw = raw;

UPDATE public.card_sheet_imports i SET total_liquido = x.l, total_bruto = x.b
FROM (SELECT origem_upload_id, round(sum(coalesce(liquido,0)),2) l, round(sum(coalesce(bruto,0)),2) b FROM public.card_sheet_rows GROUP BY 1 HAVING bool_or(original_cols IS NOT NULL)) x
WHERE x.origem_upload_id = i.id;

CREATE INDEX IF NOT EXISTS card_sheet_rows_group_idx ON public.card_sheet_rows (coverage_group_id) WHERE coverage_group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS card_sheet_rows_school_pay_idx ON public.card_sheet_rows (school_id, data_pagamento);

-- ===== tabelas novas =====
CREATE TABLE public.card_deposit_coverage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  bank_transaction_id uuid NOT NULL UNIQUE REFERENCES public.bank_transactions(id) ON DELETE CASCADE,
  group_id uuid NOT NULL,
  dia date NOT NULL,
  nivel text NOT NULL,
  total_planilha numeric NOT NULL,
  total_banco numeric NOT NULL,
  diferenca numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX card_deposit_coverage_school_idx ON public.card_deposit_coverage (school_id, dia);
CREATE INDEX card_deposit_coverage_group_idx ON public.card_deposit_coverage (group_id);
GRANT SELECT ON public.card_deposit_coverage TO authenticated;
GRANT ALL ON public.card_deposit_coverage TO service_role;
ALTER TABLE public.card_deposit_coverage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "equipe lê cobertura de cartão" ON public.card_deposit_coverage FOR SELECT TO authenticated USING ((select public.is_admin()));
CREATE POLICY "restrita cobertura de cartão" ON public.card_deposit_coverage AS RESTRICTIVE FOR ALL TO authenticated USING (public.can_see_school(school_id)) WITH CHECK (public.can_see_school(school_id));

CREATE TABLE public.card_row_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  adquirente text NOT NULL,
  card_key text NOT NULL,
  status text NOT NULL CHECK (status IN ('baixado','justificado','aberto')),
  reason_id uuid REFERENCES public.recon_justification_reasons(id),
  note text,
  settled_by uuid,
  settled_by_email text,
  settled_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, adquirente, card_key)
);
CREATE INDEX card_row_settlements_reason_idx ON public.card_row_settlements (reason_id);
GRANT SELECT ON public.card_row_settlements TO authenticated;
GRANT ALL ON public.card_row_settlements TO service_role;
ALTER TABLE public.card_row_settlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "equipe lê baixas de cartão" ON public.card_row_settlements FOR SELECT TO authenticated USING ((select public.is_admin()));
CREATE POLICY "restrita baixas de cartão" ON public.card_row_settlements AS RESTRICTIVE FOR ALL TO authenticated USING (public.can_see_school(school_id)) WITH CHECK (public.can_see_school(school_id));

-- ===== acesso da equipe =====
CREATE OR REPLACE FUNCTION public._card_team_ok(_school uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_admin() AND public.can_see_school(_school) AND (public.is_super_admin() OR public.user_has_school_access(auth.uid(), _school)
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.admin_scope = 'all'))
$$;

-- ===== situação do depósito segue as baixas =====
CREATE OR REPLACE FUNCTION public._card_sync_deposit_status(_school uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  -- volta a pendente o que foi conciliado pelas baixas e deixou de estar coberto ou tem cartão reaberto
  UPDATE public.bank_transactions b SET recon_status = 'pendente', recon_source = NULL, recon_note = NULL, school_system_status = NULL
  WHERE b.school_id = _school AND b.recon_status = 'conciliado' AND b.recon_source = 'planilha_cartao'
    AND (NOT EXISTS (SELECT 1 FROM public.card_deposit_coverage c WHERE c.bank_transaction_id = b.id)
      OR EXISTS (SELECT 1 FROM public.card_deposit_coverage c JOIN public.card_sheet_rows r ON r.coverage_group_id = c.group_id
        LEFT JOIN public.card_row_settlements st ON st.school_id = r.school_id AND st.adquirente = r.adquirente AND st.card_key = r.card_key
        WHERE c.bank_transaction_id = b.id AND r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda' AND st.status IS DISTINCT FROM 'baixado'));
  -- concilia o depósito quando todos os cartões dele foram baixados
  UPDATE public.bank_transactions b SET recon_status = 'conciliado', recon_source = 'planilha_cartao',
    recon_note = 'Cartões baixados pela planilha da maquininha', school_system_status = 'baixado',
    school_system_confirmed_at = now(), school_system_confirmed_by = auth.uid(), school_system_source = 'planilha_cartao'
  FROM public.card_deposit_coverage c
  WHERE c.school_id = _school AND c.bank_transaction_id = b.id AND b.recon_status = 'pendente'
    AND EXISTS (SELECT 1 FROM public.card_sheet_rows r WHERE r.coverage_group_id = c.group_id AND r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda')
    AND NOT EXISTS (SELECT 1 FROM public.card_sheet_rows r
      LEFT JOIN public.card_row_settlements st ON st.school_id = r.school_id AND st.adquirente = r.adquirente AND st.card_key = r.card_key
      WHERE r.coverage_group_id = c.group_id AND r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda' AND st.status IS DISTINCT FROM 'baixado');
END $$;

-- ===== ligação depósito × cartões =====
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
    AND r.data_pagamento >= DATE '2026-10-01' AND r.liquido IS NOT NULL AND r.liquido <> 0
  ORDER BY r.card_key, r.imported_at DESC, r.id;
  INSERT INTO _cc_deps
  SELECT b.id, b.data::date, b.valor, NULL::uuid
  FROM public.bank_transactions b JOIN public.bank_accounts a ON a.id = b.account_id
  WHERE b.school_id = _school AND b.tipo = 'entrada' AND NOT coalesce(b.is_forecast, false) AND b.transfer_pair_id IS NULL
    AND coalesce(b.movement_kind, 'normal') = 'normal' AND NOT coalesce(a.is_virtual, false)
    AND b.data >= '2026-10-01' AND b.data ~ '^\d{4}-\d{2}-\d{2}$' AND public.card_like(b.descricao);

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

CREATE OR REPLACE FUNCTION public.card_refresh_coverage(_school uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  RETURN public._card_refresh_coverage(_school);
END $$;

CREATE OR REPLACE FUNCTION public.card_cov_stmt_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s uuid;
BEGIN
  FOR s IN EXECUTE format('SELECT DISTINCT school_id FROM %I %s', TG_ARGV[0], coalesce(TG_ARGV[1], '')) LOOP
    IF EXISTS (SELECT 1 FROM public.card_sheet_rows r WHERE r.school_id = s AND r.source_kind = 'recebimento' AND r.adquirente = 'Stone')
       OR EXISTS (SELECT 1 FROM public.card_deposit_coverage c WHERE c.school_id = s) THEN
      BEGIN
        PERFORM public._card_refresh_coverage(s);
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'card coverage refresh failed for %: %', s, SQLERRM;
      END;
    END IF;
  END LOOP;
  RETURN NULL;
END $$;

CREATE TRIGGER card_cov_rows_ins AFTER INSERT ON public.card_sheet_rows REFERENCING NEW TABLE AS nt FOR EACH STATEMENT EXECUTE FUNCTION public.card_cov_stmt_trigger('nt', 'WHERE source_kind = ''recebimento''');
CREATE TRIGGER card_cov_rows_del AFTER DELETE ON public.card_sheet_rows REFERENCING OLD TABLE AS ot FOR EACH STATEMENT EXECUTE FUNCTION public.card_cov_stmt_trigger('ot', 'WHERE source_kind = ''recebimento''');
CREATE TRIGGER card_cov_tx_ins AFTER INSERT ON public.bank_transactions REFERENCING NEW TABLE AS nt FOR EACH STATEMENT EXECUTE FUNCTION public.card_cov_stmt_trigger('nt', 'WHERE tipo = ''entrada''');
CREATE TRIGGER card_cov_tx_del AFTER DELETE ON public.bank_transactions REFERENCING OLD TABLE AS ot FOR EACH STATEMENT EXECUTE FUNCTION public.card_cov_stmt_trigger('ot', 'WHERE tipo = ''entrada''');

-- ===== contagem única de pendências =====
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
  SELECT CASE WHEN tx.gid IS NULL AND tx.tipo = 'entrada' AND tx.data >= '2026-10-01' AND (SELECT ok FROM has_sheet) AND public.card_like(tx.original) THEN 'sem_planilha' ELSE 'lancamento' END,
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

-- ===== leitura para a tela =====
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
  FROM public.recon_pending_items(_school, DATE '2999-12-31', DATE '2026-10-01') p WHERE p.kind = 'sem_planilha';
END $$;

CREATE OR REPLACE FUNCTION public.card_group_cards(_school uuid, _group uuid, _day date DEFAULT NULL)
RETURNS TABLE(id uuid, data_venda date, data_pagamento date, bandeira text, forma text, parcela text, categoria text, situacao text, terminal text, bruto numeric, liquido numeric, precisa_baixa boolean, status text, reason_id uuid, note text, settled_by_email text, settled_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  RETURN QUERY
  SELECT r.id, r.data_venda, r.data_pagamento, r.bandeira, r.forma, r.parcela, r.categoria, r.situacao, r.terminal, r.bruto, r.liquido,
    (r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda'), coalesce(st.status, 'aberto'), st.reason_id, st.note, st.settled_by_email, st.settled_at
  FROM public.card_sheet_rows r
  LEFT JOIN public.card_row_settlements st ON st.school_id = r.school_id AND st.adquirente = r.adquirente AND st.card_key = r.card_key
  WHERE r.school_id = _school AND r.source_kind = 'recebimento'
    AND ((_group IS NOT NULL AND r.coverage_group_id = _group)
      OR (_group IS NULL AND _day IS NOT NULL AND r.coverage_group_id IS NULL AND r.adquirente = 'Stone' AND r.data_pagamento = _day AND coalesce(r.situacao, 'Pago') = 'Pago'))
  ORDER BY r.terminal, r.bandeira, r.forma, r.liquido DESC, r.id;
END $$;

CREATE OR REPLACE FUNCTION public.card_settle(_school uuid, _row_ids uuid[], _action text, _reason uuid DEFAULT NULL, _note text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer; st text;
BEGIN
  IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  IF _action NOT IN ('baixado', 'justificado', 'reabrir') THEN RAISE EXCEPTION 'Ação inválida.'; END IF;
  IF _action = 'justificado' AND (_reason IS NULL OR NOT EXISTS (SELECT 1 FROM public.recon_justification_reasons r WHERE r.id = _reason AND r.ativo)) THEN
    RAISE EXCEPTION 'Escolha um motivo da lista.';
  END IF;
  st := CASE WHEN _action = 'reabrir' THEN 'aberto' ELSE _action END;
  INSERT INTO public.card_row_settlements (school_id, adquirente, card_key, status, reason_id, note, settled_by, settled_by_email, settled_at)
  SELECT DISTINCT r.school_id, r.adquirente, r.card_key, st, CASE WHEN st = 'justificado' THEN _reason END,
    CASE WHEN st = 'aberto' THEN NULL ELSE nullif(left(btrim(coalesce(_note, '')), 200), '') END,
    auth.uid(), (SELECT email FROM public.profiles WHERE user_id = auth.uid()), now()
  FROM public.card_sheet_rows r
  WHERE r.id = ANY(_row_ids) AND r.school_id = _school AND r.coverage_group_id IS NOT NULL AND r.card_key IS NOT NULL
    AND r.liquido > 0 AND coalesce(r.categoria, 'Venda') = 'Venda'
  ON CONFLICT (school_id, adquirente, card_key) DO UPDATE SET status = EXCLUDED.status, reason_id = EXCLUDED.reason_id, note = EXCLUDED.note,
    settled_by = EXCLUDED.settled_by, settled_by_email = EXCLUDED.settled_by_email, settled_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM public._card_sync_deposit_status(_school);
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public._card_team_ok(uuid), public._card_sync_deposit_status(uuid), public._card_refresh_coverage(uuid), public.card_cov_stmt_trigger(),
  public.recon_pending_items(uuid, date, date), public.card_refresh_coverage(uuid), public.card_coverage_summary(uuid),
  public.card_group_cards(uuid, uuid, date), public.card_settle(uuid, uuid[], text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_refresh_coverage(uuid), public.card_coverage_summary(uuid), public.card_group_cards(uuid, uuid, date),
  public.card_settle(uuid, uuid[], text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public._card_team_ok(uuid), public._card_sync_deposit_status(uuid), public._card_refresh_coverage(uuid), public.recon_pending_items(uuid, date, date),
  public.card_refresh_coverage(uuid), public.card_coverage_summary(uuid), public.card_group_cards(uuid, uuid, date), public.card_settle(uuid, uuid[], text, uuid, text) TO service_role;

-- ===== primeira ligação para as empresas que já têm planilha da Stone =====
DO $$
DECLARE s uuid;
BEGIN
  FOR s IN SELECT DISTINCT school_id FROM public.card_sheet_rows WHERE source_kind = 'recebimento' AND adquirente = 'Stone' LOOP
    PERFORM public._card_refresh_coverage(s);
  END LOOP;
END $$;