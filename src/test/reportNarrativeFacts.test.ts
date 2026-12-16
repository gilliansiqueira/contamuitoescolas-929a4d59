import { describe, it, expect } from 'vitest';
import { pctChange, shiftMonth, unknownNumbers, buildProjectionFacts } from '@/lib/reportNarrativeFacts';

describe('reportNarrativeFacts', () => {
  it('queda de receita de 181 mil para 161 mil ≈ 11%', () => {
    expect(pctChange(161042.28, 181042.28)).toBe(-11);
  });
  it('sem base não calcula variação', () => {
    expect(pctChange(100, 0)).toBeNull();
  });
  it('troca de ano no mês anterior', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-09', -12)).toBe('2025-09');
  });
  it('aponta número que não estava nos fatos', () => {
    const facts = 'Mês: receitas R$ 181.042,28. KPI Lucratividade: 12,8%.';
    expect(unknownNumbers('Receitas de R$ 181.042,28 e lucratividade de 12,8%', facts)).toEqual([]);
    expect(unknownNumbers('Receitas de R$ 190.000,00 e lucratividade de 15%', facts)).toEqual(['R$ 190.000,00', '15%']);
  });
});

import { profitabilityFacts } from '@/lib/reportNarrativeFacts';
describe('profitabilityFacts', () => {
  it('com receita integral salva ela é a principal', () => {
    const l = profitabilityFacts({ operacional: 12.82, total: 10, integral: 20.5, receitaIntegral: 200000 });
    expect(l[0]).toContain('receita integral');
    expect(l[0]).toContain('20,50%');
  });
  it('com operações mostra os dois cenários', () => {
    const l = profitabilityFacts({ operacional: 15, total: 8.4, integral: null });
    expect(l).toHaveLength(1);
    expect(l[0]).toContain('15,00%');
    expect(l[0]).toContain('8,40%');
  });
  it('sem operações mostra uma só', () => {
    expect(profitabilityFacts({ operacional: 15, total: 15, integral: null })[0]).toBe('Lucratividade do mês: 15,00%.');
  });
});

import { buildReportFacts } from '@/lib/reportNarrativeFacts';
describe('receita integral no topo', () => {
  it('Sinop: topo usa R$ 152.788,43 e resultado = integral − despesas', () => {
    const l = buildReportFacts({ schoolName: 'Sinop', month: '2026-10', entries: [], classifications: [], kpis: [], receitaIntegral: 152788.43 }).map(x => x.replace(/\u00a0/g, ' '));
    expect(l[1]).toContain('Receitas (integral) R$ 152.788,43');
    expect(l[1]).toContain('resultado R$ 152.788,43');
    expect(l[3]).toContain('100,00%');
  });
});

describe('totais do mês pela mesma fonte do Dashboard', () => {
  it('Sinop: despesas vêm dos totais do mês e resultado = integral − despesas', () => {
    const l = buildReportFacts({ schoolName: 'Sinop', month: '2026-10', entries: [], classifications: [], kpis: [], receitaIntegral: 152788.43,
      totalsFor: m => m === '2026-10' ? { receitas: 140000, despesas: 118475.31 } : { receitas: 0, despesas: 0 } }).map(x => x.replace(/\u00a0/g, ' '));
    expect(l[1]).toContain('despesas R$ 118.475,31');
    expect(l[1]).toContain('resultado R$ 34.313,12');
    expect(l[2]).toContain('R$ 140.000,00');
  });
});

describe('buildProjectionFacts — futuro e simulação', () => {
  it('lista metas da Simulação a partir do mês atual, com total', () => {
    const L = buildProjectionFacts({ schoolName: 'X', closedMonth: '2026-10', entries: [], classifications: [], saldoInicial: 0, today: '2026-11-07',
      simulation: [{ nome: 'Matrículas', quantities: { '2026-10': 99, '2026-11': 10, '2026-12': 15 } }, { nome: 'Renovação', quantities: {} }] });
    const s = L.join('\n');
    expect(s).toContain('- Matrículas: 10 em novembro 2026, 15 em dezembro 2026; total 25.');
    expect(s).not.toContain('99');
    expect(s).not.toContain('Renovação:');
  });
  it('sem Simulação mantém o lembrete', () => {
    const L = buildProjectionFacts({ schoolName: 'X', closedMonth: '2026-10', entries: [], classifications: [], saldoInicial: 0, today: '2026-11-07' });
    expect(L.join('\n')).toContain('[completar cenário de matrículas e renovações]');
  });
});

describe('texto da projeção usa os números do Fluxo Diário', () => {
  it('receitas, despesas, menor saldo e fim do mês vêm do fluxo, não da soma bruta', () => {
    const flow = {
      '2026-11': { entrada: 150000, saida: 120000, days: [['2026-11-08', 900], ['2026-11-09', 5000], ['2026-11-13', 1200.5], ['2026-11-30', 31000]] as [string, number][] },
      '2026-12': { entrada: 0, saida: 0, days: [] },
      '2027-01': { entrada: 0, saida: 0, days: [] },
    };
    const f = buildProjectionFacts({ schoolName: 'X', closedMonth: '2026-10', entries: [], classifications: [], saldoInicial: 0, today: '2026-11-09', flow }).join('\n').replace(/\u00a0/g, ' ');
    expect(f).toContain('receitas R$ 150.000,00, despesas R$ 120.000,00, resultado R$ 30.000,00');
    expect(f).toContain('menor saldo previsto R$ 1.200,50 em 13/11');
    expect(f).toContain('fim do mês R$ 31.000,00');
  });
});

import { commercialFacts, paymentMethodFacts } from '@/lib/reportNarrativeFacts';
describe('commercialFacts', () => {
  it('Joinville Norte setembro: 47 → 10 (21,3%) e compara com histórico', () => {
    const conv = [{ month: '2026-09', tipo: 'receptivo', contatos: 47, matriculas: 10 }, { month: '2026-09', tipo: 'ativo', contatos: 1, matriculas: 0 }];
    const hist = [{ year: 2025, month: 9, metric: 'matriculas', value: 10 }, { year: 2025, month: 9, metric: 'contatos_receptivos', value: 61 }];
    const l = commercialFacts('2026-09', conv, hist).join('\n');
    expect(l).toContain('47 contatos → 10 matrículas (21,3% de conversão)');
    expect(l).toContain('1 contatos → 0 matrículas (sem conversão)'.replace('sem conversão', '0,0% de conversão'));
    expect(l).toContain('mesmo mês do ano anterior: 61 contatos e 10 matrículas (igual');
  });
  it('sem lançamento no mês não gera fatos', () => {
    expect(commercialFacts('2026-09', [])).toEqual([]);
  });
});
describe('paymentMethodFacts', () => {
  it('percentuais por forma', () => {
    const l = paymentMethodFacts('2026-09', [{ month: '2026-09', method_key: 'boleto', value: 75 }, { month: '2026-09', method_key: 'pix', value: 25 }], [{ method_key: 'boleto', label: 'Boleto' }, { method_key: 'pix', label: 'PIX' }]);
    expect(l[0]).toContain('Boleto 75,00%; PIX 25,00%');
  });
});

import { expenseChanges } from '@/lib/reportNarrativeFacts';
describe('expenseChanges', () => {
  it('ordena aumentos e reduções pelo valor', () => {
    const cur = new Map([['Folha', 80000], ['Aluguel', 20000], ['Franquia', 5000], ['Rescisão', 9000]]);
    const base = new Map([['Folha', 70000], ['Aluguel', 20000], ['Franquia', 8000]]);
    const r = expenseChanges(cur, base);
    expect(r.aumentos.map(x => [x.k, x.diff])).toEqual([['Folha', 10000], ['Rescisão', 9000]]);
    expect(r.reducoes.map(x => [x.k, x.diff])).toEqual([['Franquia', -3000]]);
  });
});

import { buildExpenseCategorySeries, buildExpenseGroupMap } from '@/lib/expenseAnalysis';
describe('categorias da Análise de Despesas no texto', () => {
  it('São Mateus novembro: aponta Outras, Assessorias e Distribuição de Lucro, nunca fluxo_realizado', () => {
    const expenseCategories = [
      { group: 'OUTROS', name: 'Outras', values: { '2026-08': 11240.16, '2026-11': 16519.13 } },
      { group: 'DESPESAS GERAIS', name: 'Assessorias', values: { '2026-11': 5250 } },
      { group: 'OUTROS', name: 'Distribuição de Lucro', values: { '2026-11': 3825.35 } },
    ];
    const despesas: Record<string, number> = { '2026-08': 26964.87, '2026-09': 26964.87, '2026-10': 26964.87, '2026-11': 49240.74 };
    const facts = buildReportFacts({
      schoolName: 'São Mateus', month: '2026-11', entries: [], classifications: [], kpis: [], expenseCategories,
      totalsFor: m => ({ receitas: 0, despesas: despesas[m] ?? 0 }),
    }).join('\n').replace(/\u00a0/g, ' ');
    expect(facts).toContain('Outras R$ 3.746,72 → R$ 16.519,13 (+R$ 12.772,41, +341%)');
    expect(facts).toContain('Assessorias R$ 0,00 → R$ 5.250,00 (+R$ 5.250,00)');
    expect(facts).toContain('Distribuição de Lucro R$ 0,00 → R$ 3.825,35 (+R$ 3.825,35)');
    expect(facts).not.toContain('fluxo_realizado');
  });

  it('sem categorias na análise, não cria explicação de variação', () => {
    const facts = buildReportFacts({
      schoolName: 'Empresa', month: '2026-11', entries: [], classifications: [], kpis: [], expenseCategories: [],
      totalsFor: m => ({ receitas: 0, despesas: m === '2026-11' ? 1000 : 800 }),
    }).join('\n');
    expect(facts).not.toContain('Despesas que mais aumentaram');
    expect(facts).not.toContain('Maiores despesas no mês');
  });

  it('agrupa Assessorias em Despesas Gerais e soma R$ 5.250,00 em novembro', () => {
    const groupMap = buildExpenseGroupMap([{ nome: 'Assessorias', grupo: 'DESPESAS GERAIS', nivel: 2 }]);
    const series = buildExpenseCategorySeries([
      { data: '2026-11-11', conta_nome: 'Assessorias', valor: 1750 },
      { data: '2026-11-17', conta_nome: 'Assessorias', valor: 3500 },
    ], groupMap);
    expect(series).toEqual([{ group: 'DESPESAS GERAIS', name: 'Assessorias', values: { '2026-11': 5250 } }]);
  });

  it('Pinheirinho novembro: unifica Salario Professores e Salário Instrutores, ignora maiúsculas em Aluguel Conect e agrupa por grupo', () => {
    const groupMap = buildExpenseGroupMap([
      { nome: 'Salario Professores', grupo: 'PESSOAL', nivel: 2 },
      { nome: 'Salário Instrutores', grupo: 'PESSOAL', nivel: 2 },
      { nome: 'Salário Supervisão', grupo: 'PESSOAL', nivel: 2 },
      { nome: 'Salário Recepção', grupo: 'PESSOAL', nivel: 2 },
      { nome: 'Aluguel Conect', grupo: 'CONECT', nivel: 2 },
      { nome: 'Materiais Didáticos', grupo: 'FRANQUEADORA', nivel: 2 },
      { nome: 'Pro-Labore', grupo: 'PRÓ - LABORE', nivel: 2 },
    ]);
    const series = buildExpenseCategorySeries([
      { data: '2025-11-05', conta_nome: 'Salario Professores', valor: 24354.61 },
      { data: '2025-11-05', conta_nome: 'Salário Recepção', valor: 9313.25 },
      { data: '2025-11-05', conta_nome: 'Aluguel conect', valor: 5755.38 },
      { data: '2025-11-05', conta_nome: 'Pro-Labore', valor: 33946.46 },
      { data: '2026-11-05', conta_nome: 'Salário Instrutores', valor: 19994.68 },
      { data: '2026-11-05', conta_nome: 'Salario Professores', valor: 3018.94 },
      { data: '2026-11-05', conta_nome: 'Salário Supervisão', valor: 9599.83 },
      { data: '2026-11-05', conta_nome: 'Aluguel Conect', valor: 5891.43 },
      { data: '2026-11-05', conta_nome: 'Materiais Didáticos', valor: 8830.34 },
    ], groupMap);

    // Salario Professores (24.354,61 -> 3.018,94) + Salário Instrutores (0 -> 19.994,68) viram uma só série (24.354,61 -> 23.013,62)
    const profSeries = series.filter(s => /instrutores|professores/i.test(s.name));
    expect(profSeries).toHaveLength(1);
    expect(profSeries[0].values['2025-11']).toBeCloseTo(24354.61, 2);
    expect(profSeries[0].values['2026-11']).toBeCloseTo(23013.62, 2);

    // Aluguel conect e Aluguel Conect viram uma só série
    const aluguelSeries = series.filter(s => /aluguel conect/i.test(s.name));
    expect(aluguelSeries).toHaveLength(1);
    expect(aluguelSeries[0].values['2025-11']).toBeCloseTo(5755.38, 2);
    expect(aluguelSeries[0].values['2026-11']).toBeCloseTo(5891.43, 2);

    // Grupo PESSOAL caiu (33.667,86 -> 32.613,45), então não entra nos aumentos e Salário Instrutores não aparece como alta
    const facts = buildReportFacts({
      schoolName: 'Pinheirinho',
      month: '2026-11',
      entries: [],
      classifications: [],
      kpis: [],
      expenseCategories: series,
      totalsFor: m => m === '2025-11' ? { receitas: 180000, despesas: 155109.88 } : m === '2026-11' ? { receitas: 200000, despesas: 212500 } : { receitas: 0, despesas: 0 },
    }).join('\n').replace(/\u00a0/g, ' ');

    const aumentoLine = facts.split('\n').find(line => line.startsWith('Grupos de despesas que mais aumentaram vs mesmo mês do ano anterior')) ?? '';
    expect(aumentoLine).toContain('FRANQUEADORA');
    expect(aumentoLine).toContain('Materiais Didáticos');
    expect(aumentoLine).not.toContain('PESSOAL');
    expect(aumentoLine).not.toContain('Salário Instrutores');
    // Como o total do Dashboard subiu (+57k) e a Análise de Despesas caiu, inclui observação de base
    expect(facts).toContain('Observação de base (vs mesmo mês do ano anterior)');
  });
});
