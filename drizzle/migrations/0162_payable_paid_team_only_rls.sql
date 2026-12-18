CREATE POLICY payable_paid_insert_team_only
ON public.payable_acknowledgements AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT excluir_previsao OR public.admin_manages_school(school_id));

CREATE POLICY payable_paid_update_team_only
ON public.payable_acknowledgements AS RESTRICTIVE FOR UPDATE TO authenticated
USING (NOT excluir_previsao OR public.admin_manages_school(school_id))
WITH CHECK (NOT excluir_previsao OR public.admin_manages_school(school_id));

CREATE POLICY payable_paid_delete_team_only
ON public.payable_acknowledgements AS RESTRICTIVE FOR DELETE TO authenticated
USING (NOT excluir_previsao OR public.admin_manages_school(school_id));