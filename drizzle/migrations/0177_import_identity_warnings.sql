ALTER TABLE public.bank_statement_imports ADD COLUMN IF NOT EXISTS upload_alerts jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.card_sheet_imports ADD COLUMN IF NOT EXISTS upload_alerts jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE OR REPLACE FUNCTION public.card_import_add_warning(_import uuid, _message text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
UPDATE public.card_sheet_imports SET upload_alerts=jsonb_set(upload_alerts,'{warnings}',coalesce(upload_alerts->'warnings','[]'::jsonb)||jsonb_build_array(_message)) WHERE id=_import AND NOT coalesce(upload_alerts->'warnings','[]'::jsonb) @> jsonb_build_array(_message);
$$;
REVOKE ALL ON FUNCTION public.card_import_add_warning(uuid,text) FROM PUBLIC, authenticated, anon;
DO $migration$
DECLARE def text;
BEGIN
SELECT pg_get_functiondef('public.card_company_alias_guard()'::regprocedure) INTO def;
IF position('RAISE EXCEPTION' IN def)=0 THEN RAISE EXCEPTION 'Expected alias validation not found'; END IF;
def:=replace(def, 'RAISE EXCEPTION ''Esta planilha identifica a empresa %, não desta empresa. Nada foi gravado.'', coalesce(v_other, ''outra empresa'');', 'PERFORM public.card_import_add_warning(NEW.origem_upload_id, ''Esta planilha parece identificar '' || coalesce(v_other, ''outra empresa'') || '', não a empresa selecionada. Confira o destino.'');');
EXECUTE def;
SELECT pg_get_functiondef('public.card_merchant_guard()'::regprocedure) INTO def;
IF position('RAISE EXCEPTION' IN def)=0 THEN RAISE EXCEPTION 'Expected merchant validation not found'; END IF;
def:=replace(def, 'RAISE EXCEPTION ''Esta planilha é da maquininha de %, não desta empresa. Nada foi gravado.'', coalesce(nome, ''outra empresa'');', 'PERFORM public.card_import_add_warning(NEW.origem_upload_id, ''O código de maquininha '' || c.valor || '' está vinculado a '' || coalesce(nome, ''outra empresa'') || ''. Confira o destino.''); CONTINUE;');
EXECUTE def;
SELECT pg_get_functiondef('public.commit_verified_bank_import(uuid,uuid,uuid,jsonb,jsonb,jsonb,jsonb)'::regprocedure) INTO def;
IF position('Identidade do extrato diverge' IN def)=0 THEN RAISE EXCEPTION 'Expected bank validation not found'; END IF;
def:=replace(def, 'IF cardinality(wrong)>0 THEN RAISE EXCEPTION ''Identidade do extrato diverge do destino: %.'', array_to_string(wrong,'', ''); END IF;', 'IF cardinality(wrong)>0 THEN _meta:=jsonb_set(_meta,''{upload_alerts}'',coalesce(_meta->''upload_alerts'',''{}''::jsonb)||jsonb_build_object(''identity_divergence'',array_to_string(wrong,'', ''))); END IF;');
def:=replace(def, 'verified:=r_bank=', 'verified:=cardinality(wrong)=0 AND coalesce(jsonb_array_length(_meta->''upload_alerts''->''warnings''),0)=0 AND r_bank=');
def:=replace(def, 'UPDATE public.bank_statement_imports SET inseridas=inserted_count,duplicadas=total_count-inserted_count WHERE id=iid;', 'UPDATE public.bank_statement_imports SET inseridas=inserted_count,duplicadas=total_count-inserted_count,upload_alerts=coalesce(_meta->''upload_alerts'',''{}''::jsonb) WHERE id=iid;');
EXECUTE def;
END $migration$;
COMMENT ON COLUMN public.bank_statement_imports.upload_alerts IS 'Import review warnings and acknowledgement; never proof of correct identity or balance.';
COMMENT ON COLUMN public.card_sheet_imports.upload_alerts IS 'Import review warnings and acknowledgement; does not transfer merchant ownership.';