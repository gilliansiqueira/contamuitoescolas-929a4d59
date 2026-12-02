CREATE OR REPLACE FUNCTION public.can_manage_team_time()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin() OR EXISTS (SELECT 1 FROM public.user_permissions WHERE user_id = auth.uid() AND permission = 'ponto_manage')
$$;
REVOKE EXECUTE ON FUNCTION public.can_manage_team_time() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_team_time() TO authenticated, service_role;

ALTER POLICY "payroll uploads write" ON public.team_payroll_uploads USING (public.can_manage_team_time()) WITH CHECK (public.can_manage_team_time());
ALTER POLICY "payroll month write" ON public.team_payroll_month USING (public.can_manage_team_time()) WITH CHECK (public.can_manage_team_time());
ALTER POLICY "payroll defaults write" ON public.team_payroll_defaults USING (public.can_manage_team_time()) WITH CHECK (public.can_manage_team_time());
ALTER POLICY "benefit month write" ON public.team_benefit_month USING (public.can_manage_team_time()) WITH CHECK (public.can_manage_team_time());
ALTER POLICY "Super admin grava" ON public.team_time_daily_overrides USING (public.can_manage_team_time()) WITH CHECK (public.can_manage_team_time());
ALTER POLICY "Super admin define desligamento" ON public.team_time_employees USING (public.can_manage_team_time()) WITH CHECK (public.can_manage_team_time());
ALTER POLICY "Super admin revisa" ON public.team_time_justifications USING (public.can_manage_team_time()) WITH CHECK (public.can_manage_team_time());
ALTER POLICY "Super admin apaga" ON public.team_time_justifications USING (public.can_manage_team_time());
ALTER POLICY "gestoras leem atividade" ON public.team_activity_events USING ((user_id = auth.uid()) OR public.can_manage_team_time() OR EXISTS (SELECT 1 FROM public.team_supervision ts WHERE ts.supervisor_id = auth.uid() AND ts.member_id = team_activity_events.user_id));