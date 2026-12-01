import { describe, it, expect } from 'vitest';
import { buildDailyRows } from '@/lib/dailyFlow';
import { confirmedBankBalance } from '@/lib/bankStatements/confirmedBalance';

const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-10'];
const cls: any[] = [{ tipo: 'Despesa', classificacao: 'despesa' }, { tipo: 'Receita', classificacao: 'receita' }];
const e = (data: string, impacto: number, tipo: string) => ({ data, dataProjetada: data, impacto, valor: Math.abs(impacto), tipo, tipoOriginal: tipo } as any);

describe('extrato com data futura', () => {
  it('não estende o realizado além de hoje nem apaga previsões anteriores', () => {
    const rows = buildDailyRows({
      allDays: days, priorSaldo: 1000, classifications: cls as any, historicalRows: [], monthSources: {}, modelItems: [],
      projected: [e('2026-12-04', -500, 'Despesa')],
      realized: [e('2026-12-10', -100, 'Despesa')],
      todayStr: '2026-12-01',
    });
    expect(rows.find(r => r.data === '2026-12-10')!.isAfterCutoff).toBe(true);
    expect(rows.at(-1)!.saldoFinalProjecao).toBe(400);
  });
  it('saldo conferido ignora âncora com data futura', () => {
    const acc: any = { ativa: true, anchors: [{ data: '2026-12-10', saldo_conta: 900 }, { data: '2026-11-30', saldo_conta: 1000 }] };
    expect(confirmedBankBalance([acc], { today: '2026-12-01' })).toEqual({ date: '2026-11-30', balance: 1000 });
  });
});
