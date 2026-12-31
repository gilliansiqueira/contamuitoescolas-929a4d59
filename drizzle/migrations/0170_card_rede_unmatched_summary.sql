CREATE OR REPLACE FUNCTION public.card_coverage_summary(_school uuid)
 RETURNS TABLE(transaction_id uuid, group_id uuid, nivel text, cards_total integer, cards_open integer, cards_unjustified integer, open_valor numeric, diferenca numeric, sem_planilha boolean, sobra_planilha numeric, sobra_banco numeric)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public AS $$
BEGIN
 IF NOT public._card_team_ok(_school) THEN RAISE EXCEPTION 'Acesso restrito à equipe autorizada.'; END IF;
 RETURN QUERY WITH g AS (
 SELECT r.coverage_group_id AS gid,count(*)::int AS total,count(*) FILTER(WHERE st.status IS DISTINCT FROM 'baixado')::int AS abertos,
 count(*) FILTER(WHERE st.status IS NULL OR st.status='aberto')::int AS semjust,coalesce(sum(r.liquido) FILTER(WHERE st.status IS DISTINCT FROM 'baixado'),0) AS aberto_valor
 FROM public.card_sheet_rows r LEFT JOIN public.card_row_settlements st ON st.school_id=r.school_id AND st.adquirente=r.adquirente AND st.card_key=r.card_key
 WHERE r.school_id=_school AND r.coverage_group_id IS NOT NULL AND r.liquido>0 AND coalesce(r.categoria,'Venda')='Venda' GROUP BY 1)
 SELECT c.bank_transaction_id,c.group_id,c.nivel,coalesce(g.total,0),coalesce(g.abertos,0),coalesce(g.semjust,0),coalesce(g.aberto_valor,0),c.diferenca,false,NULL::numeric,NULL::numeric
 FROM public.card_deposit_coverage c LEFT JOIN g ON g.gid=c.group_id WHERE c.school_id=_school
 UNION ALL
 SELECT p.transaction_id,NULL::uuid,NULL::text,0,0,0,0::numeric,NULL::numeric,true,
 (SELECT round(sum(r.liquido),2) FROM public.card_sheet_rows r WHERE r.school_id=_school AND r.source_kind='recebimento' AND r.adquirente IN('Stone','Rede') AND public.card_row_paid(r.situacao,r.data_pagamento) AND r.coverage_group_id IS NULL AND r.data_pagamento=p.data::date),
 (SELECT round(sum(b.valor),2) FROM public.bank_transactions b WHERE b.school_id=_school AND b.tipo='entrada' AND b.data=p.data AND NOT coalesce(b.is_forecast,false) AND b.transfer_pair_id IS NULL AND coalesce(b.movement_kind,'normal')='normal' AND public.card_like(b.descricao) AND NOT EXISTS(SELECT 1 FROM public.card_deposit_coverage c WHERE c.bank_transaction_id=b.id))
 FROM public.recon_pending_items(_school,DATE '2999-12-31',public.card_recon_start()) p WHERE p.kind='sem_planilha';
END $$;