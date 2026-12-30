import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { CardCoverage } from '@/lib/cardDeposit';

const db = supabase as any;

export interface GroupCard {
  id: string; data_venda: string | null; data_pagamento: string | null; bandeira: string | null; forma: string | null; parcela: string | null;
  nsu: string | null; categoria: string | null; situacao: string | null; terminal: string | null; bruto: number | null; liquido: number | null;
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
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.rpc('card_coverage_summary', { _school: schoolId }).range(from, from + 999);
        if (error) throw error;
        for (const r of data ?? []) map.set(r.transaction_id, { ...r, open_valor: Number(r.open_valor), diferenca: r.diferenca == null ? null : Number(r.diferenca),
          sobra_planilha: r.sobra_planilha == null ? null : Number(r.sobra_planilha), sobra_banco: r.sobra_banco == null ? null : Number(r.sobra_banco) });
        if ((data ?? []).length < 1000) break;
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
      const { data, error } = await db.rpc('card_group_cards', { _school: schoolId, _group: groupId, _day: groupId ? null : day });
      if (error) throw error;
      return ((data ?? []) as any[]).map(r => ({ ...r, bruto: r.bruto == null ? null : Number(r.bruto), liquido: r.liquido == null ? null : Number(r.liquido) })) as GroupCard[];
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
      qc.invalidateQueries({ queryKey: ['cardGroupCards', schoolId] });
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
      qc.invalidateQueries({ queryKey: ['cardGroupCards', schoolId] });
      qc.invalidateQueries({ queryKey: ['bankTransactions', schoolId] });
    },
  });
}
