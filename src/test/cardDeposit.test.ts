// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { cardState, cardBadge, pendingSummary, blocksWholeReconcile, sheetRowCounts, type CardCoverage, type PendTx } from '@/lib/cardDeposit';
import { parseCardSheet, incoherentLines } from '@/lib/cardSheetParse';

const cov = (p: Partial<CardCoverage> & { transaction_id: string }): CardCoverage => ({ group_id: null, nivel: null, cards_total: 0, cards_open: 0, cards_unjustified: 0, open_valor: 0, diferenca: null, sem_planilha: false, sobra_planilha: null, sobra_banco: null, ...p });
const tx = (id: string, valor: number, extra: Partial<PendTx> = {}): PendTx => ({ id, data: '2026-12-18', valor, recon_status: 'pendente', ...extra });

describe('pendências de cartão abertas pela planilha', () => {
  it('depósito coberto conta pelos cartões em aberto, não pelo valor total', () => {
    const m = new Map([['a', cov({ transaction_id: 'a', group_id: 'g1', cards_total: 11, cards_open: 4, cards_unjustified: 4, open_valor: 1230 })]]);
    const s = pendingSummary([tx('a', 5249.28), tx('pix', 300)], m, '2026-12-18');
    expect(s.cartoes).toEqual({ n: 4, valor: 1230, depositos: 1, lotes: 1 });
    expect(s.lancamentos).toEqual({ n: 1, valor: 300 });
    expect(s.semPlanilha.n).toBe(0);
    expect(cardBadge(m.get('a'))).toBe('Cartões: 7 de 11 baixados');
  });

  it('vários depósitos do mesmo grupo não duplicam os cartões', () => {
    const g = { group_id: 'g1', cards_total: 7, cards_open: 7, cards_unjustified: 7, open_valor: 2727.87 };
    const m = new Map(['a', 'b', 'c'].map(id => [id, cov({ transaction_id: id, ...g })]));
    const s = pendingSummary([tx('a', 632.93), tx('b', 1618.72), tx('c', 476.22)], m, '2026-12-18');
    expect(s.cartoes).toEqual({ n: 7, valor: 2727.87, depositos: 3, lotes: 1 });
    expect(s.bloqueios.cartoes).toBe(7);
  });

  it('sem planilha o depósito segue pendente pelo total e trava o fechamento', () => {
    const m = new Map([['a', cov({ transaction_id: 'a', sem_planilha: true })]]);
    const s = pendingSummary([tx('a', 857.09)], m, '2026-12-18');
    expect(s.semPlanilha).toEqual({ n: 1, valor: 857.09 });
    expect(s.bloqueios.planilhas).toBe(1);
    expect(cardState(m.get('a'))).toBe('sem_planilha');
  });

  it('justificar o depósito libera o fechamento sem tirar a pendência', () => {
    const m = new Map([['a', cov({ transaction_id: 'a', group_id: 'g', cards_total: 3, cards_open: 3, cards_unjustified: 3, open_valor: 900 })]]);
    const s = pendingSummary([tx('a', 900, { justification_reason_id: 'r' })], m, '2026-12-18');
    expect(s.cartoes.n).toBe(3);
    expect(s.bloqueios.cartoes).toBe(0);
  });

  it('planilha que não fecha mostra a diferença e não abre cartões', () => {
    const c = cov({ transaction_id: 'a', sem_planilha: true, sobra_planilha: 548.08, sobra_banco: 535.68 });
    expect(cardState(c)).toBe('nao_fecha');
    expect(cardBadge(c)).toContain('12,40');
  });

  it('tudo baixado: nada pendente, e o depósito inteiro só é bloqueado com cartão em aberto', () => {
    const done = cov({ transaction_id: 'a', group_id: 'g', cards_total: 11, cards_open: 0 });
    expect(cardState(done)).toBe('baixado');
    expect(blocksWholeReconcile(done)).toBe(false);
    expect(blocksWholeReconcile(cov({ transaction_id: 'b', group_id: 'g', cards_total: 2, cards_open: 1 }))).toBe(true);
    expect(blocksWholeReconcile(undefined)).toBe(false);
  });

  it('ignora previsões, conciliados e datas depois do dia conferido', () => {
    const s = pendingSummary([tx('a', 10, { is_forecast: true }), tx('b', 10, { recon_status: 'conciliado' }), tx('c', 10, { data: '2026-12-19' })], new Map(), '2026-12-18');
    expect(s.lancamentos.n + s.cartoes.n + s.semPlanilha.n).toBe(0);
  });
});

describe('planilha com colunas trocadas', () => {
  it('aponta linhas em que o líquido é maior que o bruto', () => {
    const rows = [['DATA DA VENDA', 'VALOR BRUTO', 'VALOR LÍQUIDO'], ['03/12/2026', '330,48', '335,00'], ['03/12/2026', '491,40', '484,57']];
    const res = parseCardSheet(rows, 0, { data_venda: 0, bruto: 1, liquido: 2 }, 'recebimento');
    expect(incoherentLines(res).map(r => r.line)).toEqual([2]);
  });
});

describe('situação da linha na planilha da Stone', () => {
  it('Agendado no dia do depósito vale como pago; Aberto é previsão e não vale', () => {
    expect(sheetRowCounts('Pago')).toBe(true);
    expect(sheetRowCounts('Agendado')).toBe(true);
    expect(sheetRowCounts(null)).toBe(true);
    expect(sheetRowCounts('Aberto')).toBe(false);
  });
});

describe('lote independente do depósito',()=>{it('depósito conciliado com cartão não baixado permanece uma pendência',()=>{const m=new Map([['a',cov({transaction_id:'a',group_id:'visa',cards_open:2,cards_unjustified:2,open_valor:1600})]]);const s=pendingSummary([tx('a',2000,{recon_status:'conciliado'})],m,'2026-12-18');expect(s.cartoes.lotes).toBe(1);expect(s.cartoes.valor).toBe(1600);expect(s.bloqueios.cartoes).toBe(2);expect(s.lancamentos.n).toBe(0);});});
