import { describe, it, expect } from 'vitest';
import { cardDetailLabel, lotConfirmedByStatement, countPendingUnits, pendingUnitsValue } from '@/lib/cardLots';
import { blocksWholeReconcile, pendingSummary, type CardCoverage } from '@/lib/cardDeposit';

const cov = (o: Partial<CardCoverage>): CardCoverage => ({ transaction_id: 'a', group_id: null, nivel: null, cards_total: 0, cards_open: 0, cards_unjustified: 0, open_valor: 0, diferenca: null, sem_planilha: false, sobra_planilha: null, sobra_banco: null, ...o });

describe('motivo do depósito de cartão sem detalhamento', () => {
  it('planilha não enviada', () => {
    expect(cardDetailLabel({ card_detail_status: 'sem_planilha' })?.short).toBe('Planilha não enviada');
  });
  it('planilha Aberto que não fecha mostra a data do envio e a diferença', () => {
    const d = cardDetailLabel({ card_detail_status: 'planilha_aberta', card_detail_sent_at: '2026-12-28T18:50:18Z', card_detail_diff: 12.5 })!;
    expect(d.long).toContain('28/12/2026');
    expect(d.long).toMatch(/R\$\s12,50/);
  });
  it('outra maquininha e valores que não fecham têm textos próprios', () => {
    expect(cardDetailLabel({ card_detail_status: 'outra_maquininha' })?.short).toBe('Maquininha sem detalhamento');
    expect(cardDetailLabel({ card_detail_status: 'nao_fecha', card_detail_diff: -3 })?.short).toBe('Valores não fecham');
  });
  it('lançamento comum não recebe selo', () => {
    expect(cardDetailLabel({})).toBeNull();
    expect(cardDetailLabel({ card_detail_status: null })).toBeNull();
  });
  it('lote aberto pelo extrato é identificado pelo nível', () => {
    expect(lotConfirmedByStatement("terminal || '|' || band_aberto")).toBe(true);
    expect(lotConfirmedByStatement('dia_varios')).toBe(false);
    expect(lotConfirmedByStatement(null)).toBe(false);
  });
});

describe('lotes anteriores a 18/12/2026', () => {
  it('depósito antigo que vira lote continua sendo uma pendência, pelo valor dos cartões', () => {
    const before = [{ school_id: 's', transaction_id: 'dep', valor: 2000 }];
    const after = [
      { school_id: 's', transaction_id: 'dep', group_id: 'g', card_row_id: 'c1', valor: 1200 },
      { school_id: 's', transaction_id: 'dep', group_id: 'g', card_row_id: 'c2', valor: 800 },
    ];
    expect(countPendingUnits(after)).toBe(countPendingUnits(before));
    expect(pendingUnitsValue(after)).toBe(pendingUnitsValue(before));
  });
  it('conciliar o depósito inteiro continua permitido antes de 18/12 e bloqueado depois', () => {
    const c = cov({ group_id: 'g', cards_total: 2, cards_open: 2 });
    expect(blocksWholeReconcile(c, '2026-11-10')).toBe(false);
    expect(blocksWholeReconcile(c, '2026-12-18')).toBe(true);
  });
  it('depósito antigo já conciliado não volta como pendência mesmo com cartões em aberto', () => {
    const m = new Map([['a', cov({ group_id: 'g', cards_total: 2, cards_open: 2, open_valor: 500 })]]);
    const old = pendingSummary([{ id: 'a', data: '2026-11-10', valor: 500, recon_status: 'conciliado' }], m, '2026-12-31');
    expect(old.cartoes.lotes).toBe(0);
    const recent = pendingSummary([{ id: 'a', data: '2026-12-20', valor: 500, recon_status: 'conciliado' }], m, '2026-12-31');
    expect(recent.cartoes.lotes).toBe(1);
  });
});
