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

import { applyCashflowOverlay } from '@/lib/bankCashflowOverlay';

describe('agendamento do extrato sem marca de futuro (Bradesco)', () => {
  const rows: any[] = [
    { id: 'a', data: '2026-12-23', descricao: 'Pago hoje', valor: 100, tipo: 'saida', tipo_nome: 'Despesa' },
    { id: 'b', data: '2026-12-30', descricao: 'Influx agendado', valor: 40679.11, tipo: 'saida', tipo_nome: 'Despesa' },
  ];
  it('data depois de hoje vira previsão; hoje e antes continuam realizado', () => {
    const out = applyCashflowOverlay([], rows, '2026-09-01', 's', '2026-12-23');
    expect(out.find(x => x.id === 'bcf-a')!.tipoRegistro).toBe('realizado');
    expect(out.find(x => x.id === 'bcf-b')!.tipoRegistro).toBe('projetado');
  });
  it('quando o dia chega, o mesmo lançamento passa a realizado', () => {
    const out = applyCashflowOverlay([], rows, '2026-09-01', 's', '2026-12-30');
    expect(out.find(x => x.id === 'bcf-b')!.tipoRegistro).toBe('realizado');
  });
  it('saldo do dia é o saldo anterior mais as colunas da linha', () => {
    const d = ['2026-12-29', '2026-12-30'];
    const r = buildDailyRows({
      allDays: d, priorSaldo: 57151.15, classifications: cls as any, historicalRows: [], monthSources: {}, modelItems: [],
      projected: [e('2026-12-30', 6363.79, 'Receita'), e('2026-12-30', -59406.09, 'Despesa')], realized: [], todayStr: '2026-12-23',
    }).at(-1)!;
    expect(r.saidaPrevista).toBeCloseTo(59406.09, 2);
    expect(r.saldoFinalProjecao).toBeCloseTo(57151.15 + r.entradaPrevista - r.saidaPrevista, 2);
  });
});
