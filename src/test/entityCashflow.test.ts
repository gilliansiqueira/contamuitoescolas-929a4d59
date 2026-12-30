import { describe, expect, it } from 'vitest';
import { entityOpeningBalance, entityTransferRows, filterCashflowByEntity } from '@/lib/entityCashflow';

const accs = new Map<string, string | null>([['exp', 'E1'], ['eco', 'E2'], ['comum', null]]);
const rates = new Map([['2026-11', 0.25]]);
const rows = [
  { id: '1', account_id: 'exp', data: '2026-11-03', valor: 100 },
  { id: '2', account_id: 'eco', data: '2026-11-03', valor: 40 },
  { id: '3', account_id: 'comum', data: '2026-11-04', valor: 80 },
  { id: '4', account_id: 'comum', data: '2026-12-04', valor: 80 },
];

describe('filtro de CNPJ no realizado do extrato', () => {
  it('as duas empresas juntas: nada muda', () => {
    expect(filterCashflowByEntity(rows, 'all', accs, rates)).toBe(rows);
  });
  it('um CNPJ: só as contas dele, e a conta compartilhada pelo rateio do mês', () => {
    const out = filterCashflowByEntity(rows, 'E1', accs, rates);
    expect(out.map(r => [r.id, r.valor])).toEqual([['1', 100], ['3', 20]]);
  });
  it('o outro CNPJ não recebe lançamentos da conta do primeiro', () => {
    expect(filterCashflowByEntity(rows, 'E2', accs, new Map()).map(r => r.id)).toEqual(['2']);
  });
});

describe('transferência entre CNPJs', () => {
  const tx = (id: string, account_id: string, tipo: 'entrada' | 'saida', pair: string) =>
    ({ id, account_id, data: '2026-11-10', descricao: 'TED', valor: 500, tipo, transfer_pair_id: pair });
  const txs = [tx('a', 'exp', 'saida', 'b'), tx('b', 'eco', 'entrada', 'a'), tx('c', 'eco', 'saida', 'd'), tx('d', 'eco', 'entrada', 'c')];
  it('aparece em cada CNPJ, na ponta dele', () => {
    expect(entityTransferRows(txs, 'E1', accs, rates).map(t => [t.id, t.tipo])).toEqual([['a', 'saida']]);
    expect(entityTransferRows(txs, 'E2', accs, rates).map(t => [t.id, t.tipo])).toEqual([['b', 'entrada']]);
  });
  it('entre contas do mesmo CNPJ e na visão geral continua fora', () => {
    expect(entityTransferRows(txs, 'all', accs, rates)).toEqual([]);
  });
});

describe('saldo de abertura por CNPJ', () => {
  const contas = [{ entityId: 'E1', saldo: 13481.73 }, { entityId: 'E2', saldo: 23072.97 }];
  it('visão geral usa o total gravado', () => {
    expect(entityOpeningBalance(36554.7, contas, 'all', undefined)).toBe(36554.7);
  });
  it('cada CNPJ fica com as contas dele e os dois somam o total', () => {
    const e1 = entityOpeningBalance(36554.7, contas, 'E1', 0.9), e2 = entityOpeningBalance(36554.7, contas, 'E2', 0.1);
    expect(e1).toBe(13481.73);
    expect(e2).toBe(23072.97);
    expect(Math.round((e1 + e2) * 100) / 100).toBe(36554.7);
  });
  it('conta compartilhada entra pelo rateio', () => {
    expect(entityOpeningBalance(1000, [{ entityId: 'E1', saldo: 600 }, { entityId: null, saldo: 400 }], 'E1', 0.25)).toBe(700);
  });
});
