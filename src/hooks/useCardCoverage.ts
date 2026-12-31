import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { CardCoverage } from '@/lib/cardDeposit';

const db = supabase as any;

export interface GroupCard {
  deposit_date?: string; account_name?: string;
  id: string; data_venda: string | null; data_pagamento: string | null; bandeira: string | null; forma: string | null; parcela: string | null;
  adquirente?: string | null; final_cartao?: string | null; nsu: string | null; categoria: string | null; situacao: string | null; terminal: string | null; bruto: number | null; liquido: number | null;
  precisa_baixa: boolean; status: 'aberto' | 'baixado' | 'justificado'; reason_id: string | null; note: string | null;
  settled_by_email: string | null; settled_at: string | null;
}

/** Situação de cada depósito de cartão frente à planilha da maquininha (só equipe). */
export function useCardCoverage(schoolId: string, enabled = true) {
  return useQuery({
    queryKey: ['cardCoverage', schoolId],
    enabled: !!schoolId && enabled,
    queryFn: async () => {
      const map = new Map<string, CardCoverage>();
      for (let from = 0; ;) {
        const { data, error } = await db.rpc('card_coverage_summary', { _school: schoolId }).range(from, from + 999);
        if (error) throw error;
        for (const r of data ?? []) map.set(r.transaction_id, { ...r, open_valor: Number(r.open_valor), diferenca: r.diferenca == null ? null : Number(r.diferenca),
          sobra_planilha: r.sobra_planilha == null ? null : Number(r.sobra_planilha), sobra_banco: r.sobra_banco == null ? null : Number(r.sobra_banco) });
        if (!data?.length) break;
        from += data.length;
      }
      return map;
    },
  });
}

export function useGroupCards(schoolId: string, groupId: string | null, day: string | null) {
  return useQuery({
    queryKey: ['cardGroupCards', schoolId, groupId, day],
    enabled: !!schoolId && (!!groupId || !!day),
    queryFn: async () => {
      const data: any[] = [];
      for(let offset=0;;) {
        const {data:page,error} = await db.rpc('card_group_cards',{_school:schoolId,_group:groupId,_day:groupId ? null : day}).range(offset,offset+999);
        if(error) throw error; if(!page?.length)break; data.push(...page);offset+=page.length;
      }
      const meta = new Map<string,any>();
      if(groupId) { for(let offset=0;;) { const {data:rows,error:e} = await db.rpc('card_pending_cards',{_school:schoolId,_until:day ?? '2999-12-31'}).range(offset,offset+999); if(e)throw e; if(!rows?.length)break; for(const r of rows)if(r.group_id===groupId)meta.set(r.id,r); offset+=rows.length; } }
      return ((data ?? []) as any[]).map(r => ({ ...r, ...meta.get(r.id), bruto: r.bruto == null ? null : Number(r.bruto), liquido: r.liquido == null ? null : Number(r.liquido) })) as GroupCard[];
    },
  });
}

export function useCardSettle(schoolId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { ids: string[]; action: 'baixado' | 'justificado' | 'reabrir'; reasonId?: string | null; note?: string | null }) => {
      const { data, error } = await db.rpc('card_settle', { _school: schoolId, _row_ids: p.ids, _action: p.action, _reason: p.reasonId ?? null, _note: p.note ?? null });
      if (error) throw error;
      return Number(data ?? 0);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cardCoverage', schoolId] });
      qc.invalidateQueries({ queryKey: ['cardAvailability', schoolId] });
      qc.invalidateQueries({ queryKey: ['cardGroupCards', schoolId] });
      qc.invalidateQueries({ queryKey: ['cardPendingCards', schoolId] });
      qc.invalidateQueries({ queryKey: ['management-backlog'] });
      qc.invalidateQueries({ queryKey: ['management-daily-status'] });
      qc.invalidateQueries({ queryKey: ['management-portfolio'] });
      qc.invalidateQueries({ queryKey: ['bankTransactions', schoolId] });
    },
  });
}

/** Refaz a ligação depósito × cartões (o servidor já refaz sozinho ao gravar extrato ou planilha). */
export function useRefreshCardCoverage(schoolId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db.rpc('card_refresh_coverage', { _school: schoolId });
      if (error) throw error;
      return Number(data ?? 0);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cardCoverage', schoolId] });
      qc.invalidateQueries({ queryKey: ['cardAvailability', schoolId] });
      qc.invalidateQueries({ queryKey: ['cardGroupCards', schoolId] });
      qc.invalidateQueries({ queryKey: ['cardPendingCards', schoolId] });
      qc.invalidateQueries({ queryKey: ['management-backlog'] });
      qc.invalidateQueries({ queryKey: ['management-daily-status'] });
      qc.invalidateQueries({ queryKey: ['management-portfolio'] });
      qc.invalidateQueries({ queryKey: ['bankTransactions', schoolId] });
    },
  });
}

export interface PendingCard extends GroupCard {
 group_id: string; deposit_id: string; deposit_date: string; account_name: string; account_id: string;
 lot_total: number; lot_settled: number; lot_open: number; lot_cards: number;
}
export function usePendingCards(schoolId: string, until: string, enabled = true) {
 return useQuery({ queryKey: ['cardPendingCards', schoolId, until], enabled: !!schoolId && enabled,
 queryFn: async () => {
  const all: PendingCard[] = [];
  for (let offset=0;;) {
   const {data,error} = await db.rpc('card_pending_cards', {_school:schoolId,_until:until}).range(offset,offset+999);
   if(error) throw error;
   if(!data?.length) break;
   all.push(...data.map((r:any) => ({...r,liquido:Number(r.liquido),bruto:r.bruto==null?null:Number(r.bruto),lot_total:Number(r.lot_total),lot_settled:Number(r.lot_settled),lot_open:Number(r.lot_open)})));
   offset+=data.length;
  }
  return all;
 }});
}

export function useCardAvailability(schoolId: string, from: string, until: string) {
 return useQuery({queryKey:['cardAvailability',schoolId,from,until],enabled:!!schoolId,queryFn:async()=>{
 const {data,error}=await db.rpc('card_lot_availability',{_school:schoolId,_from:from || '2026-12-18',_until:until}); if(error)throw error; return data?.[0];
 }});
}
