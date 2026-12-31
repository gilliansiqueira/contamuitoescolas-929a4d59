ALTER POLICY "equipe consulta apelidos da empresa" ON public.school_aliases
  USING (public.is_admin() OR public.user_has_school_access((select auth.uid()), school_id));
REVOKE EXECUTE ON FUNCTION public.school_name_owners(text) FROM authenticated;