// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { openDayCandidates, withLatestAnchors, anchorTxKey, type AnchorImport } from '@/lib/bankStatements/statementAnchors';
import { accountBalances, type BankAccount, type BankTx } from '@/lib/bankStatements/bankCashflowEngine';

const acc = { id: 'itau', nome: 'Itaú', banco: 'Itaú', agencia: null, conta: null, saldo_inicial: 506.04, saldo_inicial_data: '2026-08-31', ativa: true, has_auto_invest: false } as unknown as BankAccount;
// Enviado às 11h (Brasília) do próprio dia em que termina.
const imp = (id: string, fim: string, saldo: number, account = 'itau'): AnchorImport =>
  ({ id, account_id: account, periodo_fim: fim, created_at: `${fim}T14:00:00Z`, saldo_final_informado: saldo });
const day = (n: number) => { const d = new Date(Date.UTC(2026, 8, 1 + n)); return d.toISOString().slice(0, 10); };

describe('saldo oficial do extrato mais recente', () => {
  // 100 extratos diários antes dos dois últimos: a consulta antiga trazia todos e estourava 1.000 linhas.
  const old = Array.from({ length: 100 }, (_, n) => imp(`old${n}`, day(n), 100 + n));
  const imps = [...old, imp('d14', '2026-12-14', 2244.63), imp('d15', '2026-12-15', 10554.63)];

  it('consulta só os extratos do último dia e da véspera de cada conta', () => {
    expect(openDayCandidates(imps).map(i => i.id)).toEqual(['d14', 'd15']);
    expect(openDayCandidates([...imps, imp('x', '2026-10-02', 5, 'inter')]).map(i => i.id)).toEqual(['d14', 'd15', 'x']);
  });

  it('extrato com lançamento do dia vale para o próprio dia e não soma o dia duas vezes', () => {
    const [a] = withLatestAnchors([acc], imps, new Set(), new Set([anchorTxKey('d15', '2026-12-15')]));
    expect(a.anchors).toEqual([expect.objectContaining({ id: 'd15', data: '2026-12-15', saldo_conta: 10554.63 })]);
    const txs = [{ id: 't', account_id: 'itau', data: '2026-12-15', valor: 10000, tipo: 'entrada', movement_kind: 'normal' }] as unknown as BankTx[];
    expect(accountBalances(a, txs, '2026-12-16').emConta).toBe(10554.63);
  });

  it('extrato sem lançamento do dia vale como saldo do dia anterior', () => {
    const [a] = withLatestAnchors([acc], imps, new Set(), new Set());
    expect(a.anchors?.[0]).toMatchObject({ id: 'd15', data: '2026-12-14', saldo_conta: 10554.63 });
  });

  it('extrato enviado depois do dia em que termina nunca recua', () => {
    const late = { ...imp('late', '2026-12-15', 300), created_at: '2026-12-16T14:00:00Z' };
    expect(openDayCandidates([late])).toEqual([]);
    expect(withLatestAnchors([acc], [late], new Set(), new Set())[0].anchors?.[0].data).toBe('2026-12-15');
  });
});

import { statementBalanceDay } from '@/lib/bankStatements/statementAnchors';
describe('extrato com lançamentos agendados (Agência One, 30/12/2026)', () => {
  // Baixado em 30/12 com fatura de cartão agendada para 11/01: o saldo é o de 30/12.
  const fut: AnchorImport = { id: 'f', account_id: 'itau', periodo_fim: '2027-01-11', created_at: '2026-12-30T15:38:00Z', saldo_final_informado: 85220.04 };
  it('o saldo vale no dia do download, não na data do último agendamento', () => {
    expect(statementBalanceDay('2027-01-11', '2026-12-30T15:38:00Z')).toBe('2026-12-30');
    expect(statementBalanceDay('2026-12-15', '2026-12-16T14:00:00Z')).toBe('2026-12-15');
    const [a] = withLatestAnchors([acc], [fut], new Set(), new Set([anchorTxKey('f', '2026-12-30')]));
    expect(a.anchors?.[0]).toMatchObject({ data: '2026-12-30', saldo_conta: 85220.04 });
    const txs = [
      { id: 'h', account_id: 'itau', data: '2026-12-30', valor: 2700, tipo: 'entrada', movement_kind: 'normal' },
      { id: 'c', account_id: 'itau', data: '2027-01-11', valor: 4647.13, tipo: 'saida', movement_kind: 'normal' },
    ] as unknown as BankTx[];
    expect(accountBalances(a, txs, '2026-12-30').emConta).toBe(85220.04);
    expect(accountBalances(a, txs, '2027-01-11').emConta).toBe(80572.91);
  });
  it('extrato antigo com agendamento não passa na frente do mais recente', () => {
    const old: AnchorImport = { id: 'o', account_id: 'itau', periodo_fim: '2027-01-05', created_at: '2026-12-21T12:00:00Z', saldo_final_informado: 27324.62 };
    const novo: AnchorImport = { id: 'n', account_id: 'itau', periodo_fim: '2026-12-30', created_at: '2026-12-30T15:20:00Z', saldo_final_informado: 38461.42 };
    const [a] = withLatestAnchors([acc], [old, novo], new Set(), new Set([anchorTxKey('n', '2026-12-30')]));
    expect(a.anchors?.[0]).toMatchObject({ id: 'n', data: '2026-12-30' });
    expect(openDayCandidates([old, novo]).map(i => i.id)).toEqual(['n']);
  });
});
