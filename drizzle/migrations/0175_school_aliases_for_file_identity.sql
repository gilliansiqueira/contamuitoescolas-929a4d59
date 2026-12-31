CREATE OR REPLACE FUNCTION public.school_alias_norm(_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT btrim(regexp_replace(upper(translate(coalesce(_text,''),'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')),'[^A-Z0-9]+',' ','g'))
$function$;

CREATE TABLE public.school_aliases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  alias text NOT NULL CHECK (char_length(btrim(alias)) BETWEEN 2 AND 160),
  normalized_alias text GENERATED ALWAYS AS (public.school_alias_norm(alias)) STORED,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX school_aliases_school_normalized_key ON public.school_aliases(school_id, normalized_alias);
CREATE INDEX school_aliases_normalized_idx ON public.school_aliases(normalized_alias);
GRANT SELECT ON public.school_aliases TO authenticated;
GRANT ALL ON public.school_aliases TO service_role;
ALTER TABLE public.school_aliases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "equipe consulta apelidos da empresa" ON public.school_aliases FOR SELECT TO authenticated
  USING (public.is_admin() OR public.user_has_school_access(auth.uid(), school_id));
CREATE POLICY "proprietaria inclui apelidos" ON public.school_aliases FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());
CREATE POLICY "proprietaria edita apelidos" ON public.school_aliases FOR UPDATE TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "proprietaria remove apelidos" ON public.school_aliases FOR DELETE TO authenticated
  USING (public.is_super_admin());
CREATE POLICY "restrita apelidos da empresa" ON public.school_aliases AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.can_see_school(school_id)) WITH CHECK (public.can_see_school(school_id));

CREATE OR REPLACE FUNCTION public.school_name_owners(_name text)
RETURNS TABLE(school_id uuid, school_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH owners AS (
    SELECT a.school_id, s.nome
    FROM public.school_aliases a JOIN public.schools s ON s.id = a.school_id
    WHERE a.normalized_alias = public.school_alias_norm(_name)
    UNION
    SELECT s.id, s.nome FROM public.schools s
    WHERE public.school_alias_norm(s.nome) = public.school_alias_norm(_name)
  )
  SELECT DISTINCT owners.school_id, owners.nome FROM owners;
$function$;
REVOKE ALL ON FUNCTION public.school_name_owners(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.school_name_owners(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.school_alias_check(_school uuid, _names text[])
RETURNS TABLE(alias text, status text, other_school text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_name record;
  v_owners uuid[];
BEGIN
  IF NOT public.is_admin() OR NOT public.can_see_school(_school) THEN
    RAISE EXCEPTION 'Acesso restrito à equipe autorizada.';
  END IF;
  FOR v_name IN
    SELECT DISTINCT public.school_alias_norm(n) AS normalized, n AS original
    FROM unnest(coalesce(_names, ARRAY[]::text[])) AS n
    WHERE public.school_alias_norm(n) <> ''
  LOOP
    SELECT array_agg(DISTINCT o.school_id) INTO v_owners
    FROM public.school_name_owners(v_name.normalized) o;
    alias := v_name.original;
    other_school := NULL;
    IF v_owners IS NULL THEN
      status := 'new';
    ELSIF array_length(v_owners, 1) > 1 THEN
      status := 'ambiguous';
    ELSIF v_owners[1] = _school THEN
      status := 'own';
    ELSE
      status := 'other';
      SELECT CASE WHEN public.can_see_school(s.id) THEN s.nome ELSE 'outra empresa' END
      INTO other_school FROM public.schools s WHERE s.id = v_owners[1];
    END IF;
    RETURN NEXT;
  END LOOP;
END
$function$;
REVOKE ALL ON FUNCTION public.school_alias_check(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.school_alias_check(uuid, text[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.card_company_alias_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_name text;
  v_owners uuid[];
  v_other text;
BEGIN
  IF NEW.raw IS NULL THEN RETURN NEW; END IF;
  FOR v_name IN
    SELECT DISTINCT public.card_text(public.card_raw_get(NEW.raw, k)) AS name
    FROM unnest(ARRAY['RAZAO SOCIAL','NOME DA EMPRESA','EMPRESA','TITULAR']) AS k
    WHERE public.school_alias_norm(public.card_text(public.card_raw_get(NEW.raw, k))) <> ''
  LOOP
    SELECT array_agg(DISTINCT o.school_id) INTO v_owners
    FROM public.school_name_owners(v_name) o;
    IF coalesce(array_length(v_owners, 1), 0) = 1 AND v_owners[1] <> NEW.school_id THEN
      SELECT CASE WHEN public.can_see_school(s.id) THEN s.nome ELSE 'outra empresa' END
      INTO v_other FROM public.schools s WHERE s.id = v_owners[1];
      RAISE EXCEPTION 'Esta planilha identifica a empresa %, não desta empresa. Nada foi gravado.', coalesce(v_other, 'outra empresa');
    END IF;
  END LOOP;
  RETURN NEW;
END
$function$;
CREATE TRIGGER card_company_alias_guard_trigger
BEFORE INSERT ON public.card_sheet_rows
FOR EACH ROW EXECUTE FUNCTION public.card_company_alias_guard();

INSERT INTO public.school_aliases(school_id, alias)
SELECT 'e15dd70b-af33-4c96-8db9-69d44234c2a5', 'AMEC'
ON CONFLICT DO NOTHING;
INSERT INTO public.school_aliases(school_id, alias)
SELECT 'e15dd70b-af33-4c96-8db9-69d44234c2a5', 'AMEC - Serviços e Livros Educacionais Ltda'
ON CONFLICT DO NOTHING;