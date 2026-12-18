import { describe, expect, it } from 'vitest';
import { separatePaidPayableProjections, suggestPayablePayment, type PayablePaymentItem, type PayablePaymentOut, type PayableProjectionMark } from '@/lib/payablePayments';
import type { ProjectedEntry } from '@/lib/projectionEngine';

const payable: PayablePaymentItem = {
  entryId: 'conta-1', schoolId: 'escola-1', descricao: 'Pagar - Enersul', categoria: 'Luz', valor: 9000, dueDate: '2026-12-20',
};
const out = (id: string, valor = 9000, data = '2026-12-15', descricao = 'Enersul', itemKey: string | null = 'luz'): PayablePaymentOut => ({ id, valor, data, descricao, itemKey });
const projected = (id: string, dataProjetada = '2026-12-20'): ProjectedEntry => ({
  id, school_id: 'escola-1', data: dataProjetada, dataProjetada, descricao: 'Pagar - Enersul', categoria: 'Luz', valor: 9000,
  tipo: 'saida', origem: 'contas_pagar', tipoRegistro: 'projetado', impacto: -9000, editadoManualmente: false,
});
const mark = (overrides: Partial<PayableProjectionMark> = {}): PayableProjectionMark => ({
  entryId: 'conta-1', dueDate: '2026-12-20', bankTransactionId: 'saida-1', note: null,
  acknowledgedBy: 'equipe-1', acknowledgedAt: '2026-12-18T12:00:00Z', excluirPrevisao: true, ...overrides,
});

describe('separatePaidPayableProjections', () => {
  it('retira somente a previsão expressamente marcada como paga', () => {
    const original = projected('conta-1');
    const result = separatePaidPayableProjections([original], [mark()]);
    expect(result.entries).toEqual([]);
    expect(result.paidEntries).toEqual([original]);
  });

  it('marcação antiga sem a nova indicação não altera o cálculo', () => {
    const original = projected('conta-1');
    const result = separatePaidPayableProjections([original], [mark({ excluirPrevisao: false })]);
    expect(result.entries).toEqual([original]);
    expect(result.paidEntries).toEqual([]);
  });

  it('não retira realizado nem previsão de outra data', () => {
    const actual = { ...projected('conta-1'), origem: 'fluxo' as const, tipoRegistro: 'realizado' as const };
    const otherDate = projected('conta-1', '2026-12-21');
    const result = separatePaidPayableProjections([actual, otherDate], [mark(), mark({ dueDate: '2026-12-21', excluirPrevisao: false })]);
    expect(result.entries).toEqual([actual, otherDate]);
  });
});

describe('suggestPayablePayment', () => {
  it('sugere pagamento antecipado de valor igual sem gravar nada', () => {
    const result = suggestPayablePayment(payable, [out('saida-1')]);
    expect(result.suggestedTxId).toBe('saida-1');
  });

  it('não escolhe entre duas saídas iguais igualmente possíveis', () => {
    const result = suggestPayablePayment(payable, [out('saida-1'), out('saida-2')]);
    expect(result.suggestedTxId).toBeNull();
    expect(result.candidates).toHaveLength(2);
  });

  it('não reutiliza uma saída já usada em outra conta', () => {
    const result = suggestPayablePayment(payable, [out('saida-1')], new Set(['saida-1']));
    expect(result.candidates).toEqual([]);
    expect(result.suggestedTxId).toBeNull();
  });

  it('valor apenas próximo aparece para conferência, sem sugestão automática', () => {
    const result = suggestPayablePayment(payable, [out('saida-1', 9050)]);
    expect(result.candidates).toHaveLength(1);
    expect(result.suggestedTxId).toBeNull();
  });

  it('respeita a janela de sete dias antes a três depois', () => {
    const result = suggestPayablePayment(payable, [out('cedo', 9000, '2026-12-12'), out('tarde', 9000, '2026-12-24')]);
    expect(result.candidates).toEqual([]);
  });

  it('categoria e descrição desempatam uma correspondência única mais provável', () => {
    const result = suggestPayablePayment(payable, [
      out('outra', 9000, '2026-12-15', 'Supermercado', 'mercado'),
      out('enersul', 9000, '2026-12-15', 'Enersul energia', 'luz'),
    ]);
    expect(result.suggestedTxId).toBe('enersul');
  });
});
