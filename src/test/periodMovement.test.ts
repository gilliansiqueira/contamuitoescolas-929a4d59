import { describe, it, expect } from 'vitest';
import {
  buildMonthMovement,
  computeSaldoInicial,
  computeSaldoFinal,
  resolveMonthSource,
  type PeriodMovementCtx,
} from '@/lib/periodMovement';
import type { ProjectedEntry } from '@/lib/projectionEngine';
import type { TypeClassification } from '@/types/financial';

const schoolId = 'test-school';

function e(overrides: Partial<ProjectedEntry> & { data: string; valor: number; tipo: 'entrada' | 'saida'; origem: ProjectedEntry['origem']; }): ProjectedEntry {
  const base: ProjectedEntry = {
    id: overrides.id ?? Math.random().toString(36),
    school_id: schoolId,
    data: overrides.data,
    dataProjetada: overrides.dataProjetada ?? overrides.data,
    descricao: overrides.descricao ?? '',
    valor: overrides.valor,
    tipo: overrides.tipo,
    categoria: overrides.categoria ?? '',
    origem: overrides.origem,
    tipoOriginal: overrides.tipoOriginal,
    tipoRegistro: overrides.tipoRegistro ?? 'realizado',
    editadoManualmente: overrides.editadoManualmente ?? false,
    impacto: overrides.impacto ?? (overrides.tipo === 'entrada' ? overrides.valor : -overrides.valor),
  };
  return { ...base, ...overrides };
}

const emptyCtx = (over: Partial<PeriodMovementCtx> = {}): PeriodMovementCtx => ({
  entries: [],
  historicalRows: [],
  snapshotMap: new Map(),
  classifications: [],
  modelItems: [],
  saldoInicialBase: 0,
  saldoInicialBaseDate: '2026-01-01',
  todayStr: '2026-06-15',
  ...over,
});

describe('periodMovement — SSOT única de movimentação', () => {
  it('mês só com projeção Sponte → receitas = soma Sponte, despesas = 0', () => {
    const ctx = emptyCtx({
      entries: [
        e({ data: '2026-05-10', valor: 1000, tipo: 'entrada', origem: 'sponte', tipoRegistro: 'projetado' }),
        e({ data: '2026-05-20', valor: 500, tipo: 'entrada', origem: 'sponte', tipoRegistro: 'projetado' }),
      ],
    });
    expect(resolveMonthSource('2026-05', ctx)).toBe('projecao');
    const mv = buildMonthMovement('2026-05', ctx);
    expect(mv.receitas).toBe(1500);
    expect(mv.despesas).toBe(0);
    expect(mv.saldoMovimento).toBe(1500);
  });

  it('mês só com histórico → soma histórico', () => {
    const ctx = emptyCtx({
      historicalRows: [
        { month: '2026-03', tipo_valor: 'Receita', valor: 10000 },
        { month: '2026-03', tipo_valor: 'Despesa', valor: 4000 },
      ],
    });
    expect(resolveMonthSource('2026-03', ctx)).toBe('historico');
    const mv = buildMonthMovement('2026-03', ctx);
    expect(mv.receitas).toBe(10000);
    expect(mv.despesas).toBe(4000);
    expect(mv.saldoMovimento).toBe(6000);
  });

  it('mês com fluxo + histórico → histórico é ignorado (sem dupla contagem)', () => {
    const classifications: TypeClassification[] = [
      { id: '1', school_id: schoolId, tipoValor: 'Receita', classificacao: 'receita', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'somar', label: 'Receita' } as any,
      { id: '2', school_id: schoolId, tipoValor: 'Despesa', classificacao: 'despesa', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Despesa' } as any,
    ];
    const ctx = emptyCtx({
      classifications,
      entries: [
        e({ data: '2026-04-05', valor: 8000, tipo: 'entrada', origem: 'fluxo', tipoOriginal: 'Receita' }),
        e({ data: '2026-04-10', valor: 3000, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'Despesa' }),
      ],
      historicalRows: [
        { month: '2026-04', tipo_valor: 'Receita', valor: 99999 },
        { month: '2026-04', tipo_valor: 'Despesa', valor: 99999 },
      ],
    });
    expect(resolveMonthSource('2026-04', ctx)).toBe('fluxo');
    const mv = buildMonthMovement('2026-04', ctx);
    expect(mv.receitas).toBe(8000);
    expect(mv.despesas).toBe(3000);
    expect(mv.saldoMovimento).toBe(5000);
  });

  it('inclui ajuste manual realizado no resultado de um mês com fluxo', () => {
    const classifications: TypeClassification[] = [
      { id: '1', school_id: schoolId, tipoValor: 'Receita', classificacao: 'receita', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'somar', label: 'Receita' } as any,
      { id: '2', school_id: schoolId, tipoValor: 'Despesa', classificacao: 'despesa', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Despesa' } as any,
      { id: '3', school_id: schoolId, tipoValor: 'Pró-Labore', classificacao: 'despesa', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Pró-Labore' } as any,
    ];
    const ctx = emptyCtx({
      classifications,
      entries: [
        e({ data: '2026-07-01', valor: 386_756.01, tipo: 'entrada', origem: 'fluxo', tipoOriginal: 'Receita' }),
        e({ data: '2026-07-02', valor: 262_182.78, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'Despesa' }),
        e({ data: '2026-07-03', valor: 20_500, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'Pró-Labore' }),
        e({ data: '2026-07-13', valor: 36.12, tipo: 'saida', origem: 'manual', categoria: 'Despesa' }),
      ],
    });

    const movement = buildMonthMovement('2026-07', ctx);
    expect(movement.receitas).toBeCloseTo(386_756.01, 2);
    expect(movement.despesas).toBeCloseTo(282_718.90, 2);
    expect(movement.receitas - movement.despesas).toBeCloseTo(104_037.11, 2);
  });

  it('mês em aberto: realizado até o corte + projeção depois (saldo projetado)', () => {
    const classifications: TypeClassification[] = [
      { id: '1', school_id: schoolId, tipoValor: 'Receita', classificacao: 'receita', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'somar', label: 'Receita' } as any,
      { id: '2', school_id: schoolId, tipoValor: 'Despesa', classificacao: 'despesa', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Despesa' } as any,
    ];
    const ctx = emptyCtx({
      todayStr: '2026-06-15',
      classifications,
      entries: [
        e({ data: '2026-06-01', valor: 5000, tipo: 'entrada', origem: 'fluxo', tipoOriginal: 'Receita' }),
        e({ data: '2026-06-02', valor: 2000, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'Despesa' }),
        // Projeções após o último dia realizado (02/06) — devem contar, mesmo antes de "hoje"
        e({ data: '2026-06-10', valor: 9000, tipo: 'saida', origem: 'contas_pagar', tipoRegistro: 'projetado' }),
        e({ data: '2026-06-25', valor: 1000, tipo: 'saida', origem: 'contas_pagar', tipoRegistro: 'projetado' }),
      ],
    });
    const mv = buildMonthMovement('2026-06', ctx);
    expect(mv.receitas).toBe(5000);
    expect(mv.despesas).toBe(12000);
  });


  it('cenário Fazenda RG Maio → saldo_final = 3.264,91', () => {
    // Classificações explícitas: pró-labore e antecipação como OPERAÇÃO (não entra no resultado).
    const classifications: TypeClassification[] = [
      { id: '1', school_id: schoolId, tipoValor: 'Receita', classificacao: 'receita', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'somar', label: 'Receita' } as any,
      { id: '2', school_id: schoolId, tipoValor: 'Despesa', classificacao: 'despesa', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Despesa' } as any,
      { id: '3', school_id: schoolId, tipoValor: 'pro-labore', classificacao: 'operacao', entraNoResultado: false, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Pró-labore' } as any,
      { id: '4', school_id: schoolId, tipoValor: 'Antecipação', classificacao: 'operacao', entraNoResultado: false, impactaCaixa: true, operacaoSinal: 'somar', label: 'Antecipação' } as any,
    ];
    const ctx = emptyCtx({
      saldoInicialBase: 3881.36,
      saldoInicialBaseDate: '2026-05-01',
      todayStr: '2026-05-31',
      classifications,
      entries: [
        // Receita realizada
        e({ data: '2026-05-15', valor: 30615.77, tipo: 'entrada', origem: 'fluxo', tipoOriginal: 'Receita' }),
        // Despesa realizada
        e({ data: '2026-05-20', valor: 53191.37, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'Despesa' }),
        // Antecipação (operação, somar)
        e({ data: '2026-05-05', valor: 23109.15, tipo: 'entrada', origem: 'fluxo', tipoOriginal: 'Antecipação' }),
        // Pró-labore (operação, subtrair) — via DEFAULT_MAPPINGS 'pro-labore'
        e({ data: '2026-05-10', valor: 1150.00, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'pro-labore' }),
      ],
    });
    const mv = buildMonthMovement('2026-05', ctx);
    expect(mv.receitas).toBeCloseTo(30615.77, 2);
    expect(mv.despesas).toBeCloseTo(53191.37, 2);
    expect(mv.operacoesIn).toBeCloseTo(23109.15, 2);
    expect(mv.operacoesOut).toBeCloseTo(1150.00, 2);
    const saldoFinal = computeSaldoFinal('2026-05', ctx);
    expect(saldoFinal).toBeCloseTo(3264.91, 2);
  });

  it('invariante: saldoInicial(M) === saldoFinal(M-1) para meses consecutivos', () => {
    const ctx = emptyCtx({
      saldoInicialBase: 1000,
      saldoInicialBaseDate: '2026-01-01',
      entries: [
        e({ data: '2026-01-15', valor: 500, tipo: 'entrada', origem: 'fluxo' }),
        e({ data: '2026-02-10', valor: 300, tipo: 'saida', origem: 'fluxo' }),
        e({ data: '2026-03-20', valor: 200, tipo: 'entrada', origem: 'fluxo' }),
      ],
    });
    for (const m of ['2026-02', '2026-03', '2026-04']) {
      const sIni = computeSaldoInicial(m, ctx);
      const [y, mm] = m.split('-').map(Number);
      const d = new Date(y, mm - 2, 1);
      const prev = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const sFinPrev = computeSaldoFinal(prev, ctx);
      expect(sIni).toBeCloseTo(sFinPrev, 6);
    }
  });

  it('mês vazio contribui 0 para o saldo', () => {
    const ctx = emptyCtx({
      saldoInicialBase: 500,
      saldoInicialBaseDate: '2026-01-01',
    });
    expect(computeSaldoFinal('2026-06', ctx)).toBe(500);
  });
});

import { resolveMonthSource as rms } from '@/lib/periodMovement';
describe('histórico avulso no mês atual', () => {
  const ctx: any = {
    snapshotMap: new Map(), historicalRows: [{ month: '2026-11', tipo_valor: 'receita', valor: 7372.03 }],
    entries: [{ origem: 'contas_pagar', dataProjetada: '2026-11-05', tipoRegistro: 'projetado' }],
  };
  it('mês atual com projeção usa a projeção', () => { expect(rms('2026-11', ctx, '2026-11-03')).toBe('projecao'); });
  it('mês passado continua histórico', () => { expect(rms('2026-11', ctx, '2026-12-10')).toBe('historico'); });
});

describe('débito futuro do extrato × previsões', () => {
  it('boleto agendado no fim do mês não apaga cartões previstos, só contas a pagar do intervalo', () => {
    const cls: TypeClassification[] = [
      { id: 'd', school_id: schoolId, tipoValor: 'Despesa', classificacao: 'despesa', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Despesa' } as any,
    ];
    const ctx = emptyCtx({
      todayStr: '2026-11-26', classifications: cls,
      entries: [
        e({ data: '2026-11-25', valor: 100, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'Despesa' }),
        e({ data: '2026-11-30', valor: 2125, tipo: 'saida', origem: 'fluxo', tipoOriginal: 'Despesa', tipoRegistro: 'projetado' }),
        e({ data: '2026-11-30', valor: 14427.49, tipo: 'entrada', origem: 'cartao', tipoRegistro: 'projetado' }),
        e({ data: '2026-11-30', valor: 3240.10, tipo: 'saida', origem: 'contas_pagar', tipoRegistro: 'projetado' }),
      ],
    });
    const mv = buildMonthMovement('2026-11', ctx);
    expect(mv.saldoMovimento).toBeCloseTo(-100 - 2125 + 14427.49, 2);
  });
});

describe('previsão da planilha de fluxo × realizado do extrato', () => {
  const cls: TypeClassification[] = [
    { id: 'r', school_id: schoolId, tipoValor: 'Receita', classificacao: 'receita', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'somar', label: 'Receita' } as any,
    { id: 'd', school_id: schoolId, tipoValor: 'Despesa', classificacao: 'despesa', entraNoResultado: true, impactaCaixa: true, operacaoSinal: 'subtrair', label: 'Despesa' } as any,
  ];
  const prev = (data: string, valor: number) => e({ data, valor, tipo: 'entrada', origem: 'fluxo', tipoOriginal: 'Receita', tipoRegistro: 'projetado' });
  const real = (data: string, valor: number, tipo: 'entrada' | 'saida') => e({ data, valor, tipo, origem: 'fluxo', tipoOriginal: tipo === 'entrada' ? 'Receita' : 'Despesa' });

  it('mês encerrado: previsão da planilha não soma no saldo herdado por dezembro (Quintal Ecoturismo)', () => {
    const ctx = emptyCtx({
      todayStr: '2026-12-30', classifications: cls,
      cashflowAnchor: { month: '2026-11', saldo: 23072.97 },
      entries: [
        real('2026-11-10', 48110.65, 'entrada'),
        real('2026-11-27', 64220.11, 'saida'),
        prev('2026-11-03', 13730.37),
        prev('2026-11-30', 69.09),
      ],
    });
    expect(computeSaldoFinal('2026-11', ctx)).toBeCloseTo(6963.51, 2);
    expect(computeSaldoInicial('2026-12', ctx)).toBeCloseTo(6963.51, 2);
  });

  it('mês em andamento: previsão até o corte sai; depois do corte e a de hoje ficam', () => {
    const ctx = emptyCtx({
      todayStr: '2026-12-30', classifications: cls,
      entries: [
        real('2026-12-29', 1000, 'entrada'),
        prev('2026-12-10', 500),
        prev('2026-12-31', 300),
      ],
    });
    expect(buildMonthMovement('2026-12', ctx).saldoMovimento).toBeCloseTo(1300, 2);
  });

  it('mês futuro só com previsão da planilha continua contando', () => {
    const ctx = emptyCtx({ todayStr: '2026-12-30', classifications: cls, entries: [prev('2027-01-10', 800)] });
    expect(buildMonthMovement('2027-01', ctx).saldoMovimento).toBeCloseTo(800, 2);
  });
});
