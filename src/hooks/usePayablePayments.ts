import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAll';
import { addDaysIso, ANTES_DIAS, DEPOIS_DIAS } from '@/lib/payableMatching';
import { payableProjectionKey, suggestPayablePayment, type PayablePaymentItem, type PayablePaymentOut, type PayableProjectionMark } from '@/lib/payablePayments';
import { normalizeTipo } from '@/lib/classificationUtils';
import { useSchoolModel } from '@/hooks/useSchoolModel';

export function usePayableProjectionMarks(schoolId: string) {
  return useQuery({
    queryKey: ['payable-projection-marks', schoolId],
    enabled: !!schoolId,
    staleTime: 30_000,
    queryFn: async (): Promise<PayableProjectionMark[]> => {
      const rows = await fetchAllRows<any>('payable_acknowledgements', query => query
        .eq('school_id', schoolId)
        .eq('excluir_previsao', true)
        .order('entry_id')
        .order('due_date'), 1000,
      'entry_id, due_date, bank_transaction_id, note, acknowledged_by, acknowledged_at, excluir_previsao');
      return rows.map(row => ({
        entryId: row.entry_id,
        dueDate: row.due_date,
        bankTransactionId: row.bank_transaction_id ?? null,
        note: row.note ?? null,
        acknowledgedBy: row.acknowledged_by ?? null,
        acknowledgedAt: row.acknowledged_at,
        excluirPrevisao: !!row.excluir_previsao,
      }));
    },
  });
}

/** Saídas reais da janela necessária para todas as contas abertas na confirmação. */
export function usePayablePaymentOuts(schoolId: string, payables: PayablePaymentItem[], enabled: boolean) {
  const dates = useMemo(() => payables.map(p => p.dueDate).sort(), [payables]);
  const firstDue = dates[0];
  const lastDue = dates[dates.length - 1];
  const from = firstDue ? addDaysIso(firstDue, -ANTES_DIAS) : '';
  const to = lastDue ? addDaysIso(lastDue, DEPOIS_DIAS) : '';
  return useQuery({
    queryKey: ['payable-payment-outs', schoolId, from, to],
    enabled: enabled && !!schoolId && !!firstDue,
    queryFn: async (): Promise<PayablePaymentOut[]> => {
      const rows = await fetchAllRows<any>('bank_transactions', query => query
        .eq('school_id', schoolId)
        .eq('tipo', 'saida')
        .eq('is_forecast', false)
        .gte('data', from)
        .lte('data', to)
        .order('data')
        .order('id'), 1000,
      'id, data, valor, descricao, model_item_id');
      return rows.map(row => ({
        id: row.id,
        data: row.data,
        valor: Math.abs(Number(row.valor)),
        descricao: row.descricao ?? '',
        itemKey: row.model_item_id ?? null,
      }));
    },
  });
}

/** Sugestões de pagamento por conta (somente leitura): mesma regra na confirmação e no aviso do Fluxo Diário. */
export function usePayablePaymentSuggestions(schoolId: string, payables: PayablePaymentItem[], enabled: boolean) {
  const { data: outs = [], isLoading, error } = usePayablePaymentOuts(schoolId, payables, enabled);
  const { data: marks = [] } = usePayableProjectionMarks(schoolId);
  const model = useSchoolModel(schoolId);
  const itemNames = useMemo(() => new Map(model.items.map(item => [item.id, normalizeTipo(item.name)])), [model.items]);
  const normalizedOuts = useMemo(() => outs.map(tx => ({ ...tx, itemKey: tx.itemKey ? itemNames.get(tx.itemKey) ?? null : null })), [outs, itemNames]);
  const usedTxIds = useMemo(() => new Set(marks.map(mark => mark.bankTransactionId).filter((id): id is string => !!id)), [marks]);
  const suggestions = useMemo(() => new Map(payables.map(payable => [
    payableProjectionKey(payable.entryId, payable.dueDate),
    suggestPayablePayment(payable, normalizedOuts, usedTxIds),
  ])), [payables, normalizedOuts, usedTxIds]);
  return { suggestions, isLoading, error };
}

export interface PayablePaymentChoice {
  bankTransactionId: string | null;
  note?: string;
}

export function useMarkPayablesPaid(schoolId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (items: { payable: PayablePaymentItem; choice: PayablePaymentChoice }[]) => {
      if (!items.length) throw new Error('Selecione ao menos uma conta.');
      const { data, error } = await (supabase as any).rpc('mark_payables_paid', {
        _school: schoolId,
        _items: items.map(({ payable, choice }) => ({
          entryId: payable.entryId,
          dueDate: payable.dueDate,
          bankTransactionId: choice.bankTransactionId,
          note: choice.note?.trim() || null,
        })),
      });
      if (error) throw error;
      return Number(data) || items.length;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['payable-projection-marks', schoolId] }),
        qc.invalidateQueries({ queryKey: ['payable-payment-outs', schoolId] }),
        qc.invalidateQueries({ queryKey: ['my-day'] }),
        qc.invalidateQueries({ queryKey: ['auditLog', schoolId] }),
      ]);
    },
  });
}

export function useUnmarkPayablePaid(schoolId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ entryId, dueDate }: { entryId: string; dueDate: string }) => {
      const { error } = await (supabase as any).rpc('unmark_payable_paid', {
        _school: schoolId,
        _entry: entryId,
        _due: dueDate,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['payable-projection-marks', schoolId] }),
        qc.invalidateQueries({ queryKey: ['payable-payment-outs', schoolId] }),
        qc.invalidateQueries({ queryKey: ['my-day'] }),
        qc.invalidateQueries({ queryKey: ['auditLog', schoolId] }),
      ]);
    },
  });
}
