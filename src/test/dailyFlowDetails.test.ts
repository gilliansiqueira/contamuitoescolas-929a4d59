import { describe, expect, it } from 'vitest';
import { buildDailyRows, type BuildDailyRowsInput, type DailyDetailColumn } from '@/lib/dailyFlow';
import type { ProjectedEntry } from '@/lib/projectionEngine';
import { IGNORADO_ENTRADA } from '@/lib/bankCashflowOverlay';
const entry = (id: string, impacto: number, overrides: Partial<ProjectedEntry> = {}): ProjectedEntry => ({ id, school_id: 'school', data: '2026-12-10', dataProjetada: '2026-12-10', descricao: id, categoria: impacto > 0 ? 'Receita' : 'Despesa', valor: Math.abs(impacto), tipo: impacto > 0 ? 'entrada' : 'saida', origem: 'sponte', tipoRegistro: 'projetado', impacto, editadoManualmente: false, ...overrides });
const base: BuildDailyRowsInput = { allDays: ['2026-12-10','2026-12-31'], priorSaldo: 0, projected: [], realized: [], classifications: [], historicalRows: [], monthSources: {'2026-12': 'fluxo'}, modelItems: [], todayStr: '2026-12-22' };
describe('Detalhes das quatro colunas do Fluxo Diário', () => {
  it('usa as mesmas contribuições que os quatro totais e não confunde realizado com previsão', () => {
    const day = buildDailyRows({ ...base, projected: [entry('Receber cliente', 100), entry('Pagar fornecedor', -60)], realized: [entry('PIX recebido', 80, {origem:'fluxo', tipoRegistro:'realizado'}), entry('PIX pago', -50, {origem:'fluxo', tipoRegistro:'realizado'})] })[0];
    const expected: Record<DailyDetailColumn, number> = { entradaPrevista: 100, saidaPrevista: 60, entradaRealizada: 80, saidaRealizada: 50 };
    for (const column of Object.keys(expected) as DailyDetailColumn[]) {
      expect(day[column]).toBe(expected[column]);
      expect(day.details?.[column].reduce((sum, item) => sum + item.valor, 0)).toBe(expected[column]);
      expect(day.details?.[column]).toHaveLength(1);
    }
  });
  it('usa a data projetada e mantém o vencimento original sem incluir dias fora do período', () => {
    const day = buildDailyRows({ ...base, projected: [entry('Ajustado', 100, { data:'2026-12-09', dataOriginal:'2026-12-09' }), entry('Fora', 900, { dataProjetada:'2027-01-10' })] })[0];
    expect(day.details?.entradaPrevista.map(item => item.id)).toEqual(['Ajustado-2026-12-10']);
    expect(day.details?.entradaPrevista[0].dataOriginal).toBe('2026-12-09');
  });
  it('não inclui operações ou ignorados nas entradas e saídas', () => {
    const classifications = [{ id:'op', school_id:'school', tipoValor:'Transferência', classificacao:'operacao' as const, entraNoResultado:false, impactaCaixa:true, operacaoSinal:'auto' as const, label:'Transferência' }];
    const day = buildDailyRows({ ...base, classifications, projected:[entry('Transferir',100,{categoria:'Transferência'})], realized:[entry('Ignorado',200,{origem:'fluxo',tipoRegistro:'realizado',tipoOriginal:IGNORADO_ENTRADA})] })[0];
    expect(day.operacoes).toBe(0); // previsão antiga de operação não é realizada
    expect(day.ignorados).toBe(200);
    expect(Object.values(day.details!).flat()).toEqual([]);
  });
  it('identifica o histórico como resumo mensal no último dia e não inventa pagamentos', () => {
    const day = buildDailyRows({ ...base, monthSources:{'2026-12':'historico'}, historicalRows:[{month:'2026-12',tipo_valor:'receita',valor:500}] })[1];
    expect(day.entradaRealizada).toBe(500);
    expect(day.details?.entradaRealizada[0]).toMatchObject({descricao:'Resumo mensal — receita',historico:true,valor:500});
  });
  it('não duplica o histórico quando já há realizado diário', () => {
    const rows = buildDailyRows({ ...base, monthSources:{'2026-12':'historico'}, historicalRows:[{month:'2026-12',tipo_valor:'receita',valor:500}], realized:[entry('Real',100,{origem:'fluxo',tipoRegistro:'realizado'})] });
    expect(rows.flatMap(day => day.details?.entradaRealizada ?? []).map(item => item.descricao)).toEqual(['Real']);
  });
});
