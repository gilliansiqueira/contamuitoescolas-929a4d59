CREATE TABLE public.card_merchant_ids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  adquirente text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('stonecode','estabelecimento','documento')),
  valor text NOT NULL,
  origem_upload_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (adquirente, tipo, valor, school_id)
);
CREATE INDEX card_merchant_ids_school_idx ON public.card_merchant_ids (school_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_merchant_ids TO authenticated;
GRANT ALL ON public.card_merchant_ids TO service_role;
ALTER TABLE public.card_merchant_ids ENABLE ROW LEVEL SECURITY;
CREATE POLICY "equipe consulta codigos de maquininha" ON public.card_merchant_ids FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "proprietaria altera codigos de maquininha" ON public.card_merchant_ids FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "restrita codigos de maquininha" ON public.card_merchant_ids AS RESTRICTIVE FOR ALL TO authenticated USING (public.can_see_school(school_id)) WITH CHECK (public.can_see_school(school_id));

CREATE OR REPLACE FUNCTION public.card_merchant_codes(_adq text, _raw jsonb)
RETURNS TABLE(tipo text, valor text) LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT x.tipo, x.valor FROM (
    SELECT 'stonecode'::text AS tipo, regexp_replace(coalesce(public.card_text(public.card_raw_get(_raw,'STONECODE')),''),'\D','','g') AS valor WHERE _adq = 'Stone'
    UNION ALL
    SELECT 'estabelecimento', ltrim(regexp_replace(coalesce(public.card_text(public.card_raw_get(_raw,'ESTABELECIMENTO')), public.card_text(public.card_raw_get(_raw,'NUMERO DO ESTABELECIMENTO')), public.card_text(public.card_raw_get(_raw,'CODIGO DO ESTABELECIMENTO')), ''),'\D','','g'),'0') WHERE _adq IN ('Rede','Sicredi')
    UNION ALL
    SELECT 'documento', regexp_replace(coalesce(public.card_text(public.card_raw_get(_raw,'CNPJ')),''),'\D','','g') WHERE _adq = 'PagSeguro'
  ) x WHERE length(x.valor) >= 5
$$;

INSERT INTO public.card_merchant_ids (school_id, adquirente, tipo, valor)
SELECT DISTINCT r.school_id, r.adquirente, c.tipo, c.valor
FROM public.card_sheet_rows r CROSS JOIN LATERAL public.card_merchant_codes(r.adquirente, r.raw) c
WHERE r.raw IS NOT NULL
  AND NOT (r.adquirente = 'Stone' AND c.valor IN ('156093892','159233429') AND r.school_id IN (SELECT id FROM public.schools WHERE nome = 'São Mateus'))
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.card_merchant_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c record; other uuid; nome text;
BEGIN
  IF NEW.raw IS NULL THEN RETURN NEW; END IF;
  FOR c IN SELECT * FROM public.card_merchant_codes(NEW.adquirente, NEW.raw) LOOP
    IF EXISTS (SELECT 1 FROM public.card_merchant_ids m WHERE m.adquirente = NEW.adquirente AND m.tipo = c.tipo AND m.valor = c.valor AND m.school_id = NEW.school_id) THEN CONTINUE; END IF;
    SELECT m.school_id INTO other FROM public.card_merchant_ids m WHERE m.adquirente = NEW.adquirente AND m.tipo = c.tipo AND m.valor = c.valor LIMIT 1;
    IF other IS NOT NULL THEN
      SELECT CASE WHEN public.can_see_school(s.id) THEN s.nome ELSE 'outra empresa' END INTO nome FROM public.schools s WHERE s.id = other;
      RAISE EXCEPTION 'Esta planilha é da maquininha de %, não desta empresa. Nada foi gravado.', coalesce(nome, 'outra empresa');
    END IF;
    INSERT INTO public.card_merchant_ids (school_id, adquirente, tipo, valor, origem_upload_id, created_by)
    VALUES (NEW.school_id, NEW.adquirente, c.tipo, c.valor, NEW.origem_upload_id, auth.uid()) ON CONFLICT DO NOTHING;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER card_merchant_guard BEFORE INSERT ON public.card_sheet_rows FOR EACH ROW EXECUTE FUNCTION public.card_merchant_guard();

CREATE OR REPLACE FUNCTION public.card_merchant_check(_school uuid, _adquirente text, _codes jsonb)
RETURNS TABLE(tipo text, valor text, status text, other_school text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.is_admin() OR NOT public.can_see_school(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  RETURN QUERY
  SELECT c.tipo, c.valor,
    CASE WHEN EXISTS (SELECT 1 FROM public.card_merchant_ids m WHERE m.adquirente = _adquirente AND m.tipo = c.tipo AND m.valor = c.valor AND m.school_id = _school) THEN 'own'
         WHEN o.school_id IS NOT NULL THEN 'other' ELSE 'new' END,
    CASE WHEN o.school_id IS NULL THEN NULL WHEN public.can_see_school(o.school_id) THEN o.nome ELSE 'outra empresa' END
  FROM (SELECT DISTINCT e->>'tipo' AS tipo, e->>'valor' AS valor FROM jsonb_array_elements(coalesce(_codes,'[]'::jsonb)) e) c
  LEFT JOIN LATERAL (SELECT m.school_id, s.nome FROM public.card_merchant_ids m JOIN public.schools s ON s.id = m.school_id
    WHERE m.adquirente = _adquirente AND m.tipo = c.tipo AND m.valor = c.valor AND m.school_id <> _school LIMIT 1) o ON true;
END $$;
REVOKE ALL ON FUNCTION public.card_merchant_check(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.card_merchant_check(uuid, text, jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.school_uses_cards(_school uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.card_sheet_imports i WHERE i.school_id = _school AND i.kind = 'recebimento')
      OR EXISTS (SELECT 1 FROM public.bank_transactions b WHERE b.school_id = _school AND b.tipo = 'entrada' AND NOT coalesce(b.is_forecast,false)
                 AND b.data >= ((now() AT TIME ZONE 'America/Sao_Paulo')::date - 30)::text AND public.card_like(b.descricao))
$$;
REVOKE ALL ON FUNCTION public.school_uses_cards(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_uses_cards(uuid) TO authenticated, service_role;

-- Maquininhas que a empresa usa (planilha de recebimentos nos últimos 45 dias) e se a de hoje já chegou.
CREATE OR REPLACE FUNCTION public.card_sheets_required(_school uuid, _day date)
RETURNS TABLE(adquirente text, sent boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (public.is_admin() AND public.can_see_school(_school)) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
  RETURN QUERY
  WITH used AS (SELECT DISTINCT i.adquirente FROM public.card_sheet_imports i WHERE i.school_id = _school AND i.kind = 'recebimento' AND i.imported_at >= (_day - 45)::timestamp),
  today AS (SELECT DISTINCT i.adquirente FROM public.card_sheet_imports i WHERE i.school_id = _school AND i.kind = 'recebimento'
            AND (i.imported_at AT TIME ZONE 'America/Sao_Paulo')::date = _day AND coalesce(i.period_to, _day) >= _day - 4)
  SELECT u.adquirente, EXISTS (SELECT 1 FROM today t WHERE t.adquirente = u.adquirente) FROM used u
  UNION ALL
  SELECT NULL::text, EXISTS (SELECT 1 FROM today) WHERE NOT EXISTS (SELECT 1 FROM used);
END $$;
REVOKE ALL ON FUNCTION public.card_sheets_required(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.card_sheets_required(uuid, date) TO authenticated, service_role;

UPDATE public.daily_task_templates SET sort_order = sort_order + 1 WHERE sort_order >= 2;
INSERT INTO public.daily_task_templates (task_key, label, sort_order, check_kind, weekdays_only, active)
VALUES ('planilha_cartoes', 'Planilha de cartões enviada', 2, 'auto', true, true);

CREATE OR REPLACE FUNCTION public.ensure_daily_tasks(_school_id uuid, _day date)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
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
    AND (t.task_key <> 'planilha_cartoes' OR public.school_uses_cards(_school_id))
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
  -- Planilha de cartões: marca sozinha quando a de cada maquininha chegou no dia; nunca desfaz marcação.
  IF EXISTS (SELECT 1 FROM public.daily_task_checklist d WHERE d.school_id = _school_id AND d.day = _day AND d.task_key = 'planilha_cartoes' AND d.status = 'open')
     AND NOT EXISTS (SELECT 1 FROM public.card_sheets_required(_school_id, _day) r WHERE NOT r.sent) THEN
    UPDATE public.daily_task_checklist SET status = 'completed', source = 'auto', completed_at = now(), updated_at = now()
    WHERE school_id = _school_id AND day = _day AND task_key = 'planilha_cartoes' AND status = 'open';
  END IF;
  RETURN v_count;
END;
$function$;