/**
 * Cálculo dia a dia do Fluxo Diário (realizado até o último dia com movimento real,
 * previsto depois). Compartilhado entre Fluxo Diário e Simulação — não duplicar.
 */
import { resolveEntryLedgerRule } from '@/lib/ledgerEngine';
import { resolveTipoMeta } from '@/lib/tipoMeta';
import { isWeekend, getDayOfWeek } from '@/lib/dateUtils';
import { IGNORADO_ENTRADA, IGNORADO_SAIDA } from '@/lib/bankCashflowOverlay';
import type { ProjectedEntry } from '@/lib/projectionEngine';
import type { TypeClassification } from '@/types/financial';
import { remainingDayForecast } from '@/lib/currentDayForecast';

const IGNORADOS_BANCO = new Set([IGNORADO_ENTRADA, IGNORADO_SAIDA]);

export type DailyDetailColumn = 'entradaPrevista' | 'saidaPrevista' | 'entradaRealizada' | 'saidaRealizada';
export interface DailyDetailItem {
  id: string;
  descricao: string;
  categoria: string;
  valor: number;
  origem: string;
  dataOriginal?: string;
  historico?: boolean;
}
export type DailyDetails = Record<DailyDetailColumn, DailyDetailItem[]>;
const emptyDetails = (): DailyDetails => ({ entradaPrevista: [], saidaPrevista: [], entradaRealizada: [], saidaRealizada: [] });

export interface DayRow {
  data: string;
  details?: DailyDetails;
  saldoFinalPrevisto: number;
  saldoFinalRealizado: number;
  saldoFinalProjecao: number;
  entradaPrevista: number;
  entradaRealizada: number;
  saidaPrevista: number;
  saidaRealizada: number;
  operacoes: number;
  ignorados: number;
  saldoFinal: number;
  isWeekend: boolean;
  dayOfWeek: string;
  isAfterCutoff: boolean;
  isCutoff: boolean;
  entradaRestante: number;
  saidaRestante: number;
  includesPendingToday: boolean;
}

export interface BuildDailyRowsInput {
  allDays: string[];
  priorSaldo: number;
  projected: ProjectedEntry[];
  realized: ProjectedEntry[];
  classifications: TypeClassification[];
  historicalRows: { month: string; tipo_valor: string; valor: number | string }[];
  monthSources: Record<string, string>;
  modelItems: any;
  todayStr?: string;
}

export function buildDailyRows({ allDays, priorSaldo, projected, realized, classifications, historicalRows, monthSources, modelItems, todayStr = new Date().toISOString().slice(0, 10) }: BuildDailyRowsInput): DayRow[] {
  const pendingToday = remainingDayForecast(projected.filter(e => e.dataProjetada === todayStr), realized, todayStr, classifications);
  const daySet = new Set(allDays);
  const detailsByDate: Record<string, DailyDetails> = {};
  const byDate: Record<string, { entradaPrevista: number; entradaRealizada: number; saidaPrevista: number; saidaRealizada: number; operacoesPrev: number; operacoesReal: number; ignorados: number }> = {};
  const ensureDay = (data: string) => {
    if (!detailsByDate[data]) detailsByDate[data] = emptyDetails();
    if (!byDate[data]) byDate[data] = { entradaPrevista: 0, entradaRealizada: 0, saidaPrevista: 0, saidaRealizada: 0, operacoesPrev: 0, operacoesReal: 0, ignorados: 0 };
    return byDate[data];
  };
  // Meses com fluxo realizado dia a dia: histórico mensal não soma de novo.
  const mesesComFluxoDiario = new Set(realized.map(e => e.data.slice(0, 7)));
  historicalRows.forEach(r => {
    if (monthSources[r.month] !== 'historico') return;
    if (mesesComFluxoDiario.has(r.month)) return;
    const monthDays = allDays.filter(d => d.startsWith(r.month));
    const data = monthDays[monthDays.length - 1];
    if (!data) return;
    const meta = resolveTipoMeta(r.tipo_valor, classifications, modelItems);
    if (!meta.impactaCaixa) return;
    const valor = Number(r.valor) || 0;
    if (valor === 0) return;
    const d = ensureDay(data);
    if (!meta.entraNoResultado) d.operacoesReal += meta.sinal === 'somar' ? valor : -valor;
    else {
      const column = meta.sinal === 'somar' ? 'entradaRealizada' : 'saidaRealizada';
      d[column] += valor;
      detailsByDate[data][column].push({ id: `historico-${r.month}-${r.tipo_valor}-${detailsByDate[data][column].length}`, descricao: `Resumo mensal — ${r.tipo_valor}`, categoria: r.tipo_valor, valor, origem: 'Histórico mensal', historico: true });
    }
  });
  projected.forEach(e => {
    const data = e.dataProjetada;
    if (!daySet.has(data)) return;
    ensureDay(data);
    const impact = e.impacto;
    if (impact === 0) return;
    if (!resolveEntryLedgerRule(e, classifications).entraNoResultado) { byDate[data].operacoesPrev += impact; return; }
    const column = impact > 0 ? 'entradaPrevista' : 'saidaPrevista';
    byDate[data][column] += Math.abs(impact);
    detailsByDate[data][column].push({ id: `${e.id}-${data}`, descricao: e.descricao, categoria: e.categoria, valor: Math.abs(impact), origem: e.origem, dataOriginal: e.dataOriginal });
  });
  realized.forEach(e => {
    const data = e.data;
    if (!daySet.has(data)) return;
    ensureDay(data);
    const impact = e.impacto;
    if (impact === 0) return;
    if (IGNORADOS_BANCO.has((e as any).tipoOriginal ?? '')) { byDate[data].ignorados += impact; return; }
    if (!resolveEntryLedgerRule(e, classifications).entraNoResultado) { byDate[data].operacoesReal += impact; return; }
    const column = impact > 0 ? 'entradaRealizada' : 'saidaRealizada';
    byDate[data][column] += Math.abs(impact);
    detailsByDate[data][column].push({ id: e.id, descricao: e.descricao, categoria: e.categoria, valor: Math.abs(impact), origem: e.origem });
  });
  // Cutoff: último dia com QUALQUER movimento realizado.
  // Lançamentos do extrato com data futura (agendados) não empurram o corte além de hoje.
  const cutoffIdx = allDays.reduce((last, data, i) => {
    if (data > todayStr) return last;
    const d = byDate[data];
    if (d && (d.entradaRealizada > 0 || d.saidaRealizada > 0 || d.operacoesReal !== 0 || d.ignorados !== 0)) return i;
    return last;
  }, -1);
  let saldo = priorSaldo, saldoPrev = priorSaldo, saldoReal = priorSaldo, saldoProj = priorSaldo;
  return allDays.map((data, i) => {
    const d = byDate[data] || { entradaPrevista: 0, entradaRealizada: 0, saidaPrevista: 0, saidaRealizada: 0, operacoesPrev: 0, operacoesReal: 0, ignorados: 0 };
    const isAfterCutoff = cutoffIdx < 0 || i > cutoffIdx;
    const includesPendingToday = data === todayStr;
    const pending = includesPendingToday ? pendingToday.filter(e => e.dataProjetada === data) : [];
    const remaining = pending.reduce((a, e) => {
      if (!resolveEntryLedgerRule(e, classifications).entraNoResultado) a.op += e.impacto;
      else if (e.impacto > 0) a.e += e.impacto;
      else a.s += Math.abs(e.impacto);
      return a;
    }, { e: 0, s: 0, op: 0 });
    const entradaRestante = includesPendingToday ? remaining.e : isAfterCutoff ? d.entradaPrevista : 0;
    const saidaRestante = includesPendingToday ? remaining.s : isAfterCutoff ? d.saidaPrevista : 0;
    // Até o último dia realizado, Operações mostra só o que aconteceu (previsões antigas não somam).
    const operacoes = includesPendingToday ? d.operacoesReal + remaining.op : cutoffIdx >= 0 && !isAfterCutoff ? d.operacoesReal : d.operacoesPrev + d.operacoesReal;
    saldo += (d.entradaPrevista + d.entradaRealizada) - (d.saidaPrevista + d.saidaRealizada) + d.operacoesPrev + d.operacoesReal + d.ignorados;
    saldoPrev += d.entradaPrevista - d.saidaPrevista + d.operacoesPrev;
    saldoReal += d.entradaRealizada - d.saidaRealizada + d.operacoesReal + d.ignorados;
    if (includesPendingToday) saldoProj += d.entradaRealizada - d.saidaRealizada + d.operacoesReal + d.ignorados + remaining.e - remaining.s + remaining.op;
    else if (!isAfterCutoff) saldoProj += d.entradaRealizada - d.saidaRealizada + d.operacoesReal + d.ignorados;
    // Depois do corte, o agendado no extrato conta como previsão do seu dia.
    else saldoProj += d.entradaPrevista - d.saidaPrevista + d.operacoesPrev + d.entradaRealizada - d.saidaRealizada + d.operacoesReal + d.ignorados;
    return {
      data, details: detailsByDate[data] ?? emptyDetails(), entradaPrevista: d.entradaPrevista, entradaRealizada: d.entradaRealizada, saidaPrevista: d.saidaPrevista, saidaRealizada: d.saidaRealizada,
      operacoes, ignorados: d.ignorados, saldoFinal: saldo, saldoFinalPrevisto: saldoPrev, saldoFinalRealizado: saldoReal, saldoFinalProjecao: saldoProj,
      isWeekend: isWeekend(data), dayOfWeek: getDayOfWeek(data), isAfterCutoff,
      entradaRestante, saidaRestante, includesPendingToday,
      isCutoff: i === cutoffIdx && cutoffIdx >= 0 && cutoffIdx < allDays.length - 1,
    };
  });
}

/** Previsto de fechamento: realizado até o corte + previsto só dos dias futuros. */
export function closingEstimate(rows: DayRow[]) {
  const t = rows.reduce((a, d) => ({ er: a.er + d.entradaRealizada, sr: a.sr + d.saidaRealizada, op: a.op + d.operacoes }), { er: 0, sr: 0, op: 0 });
  const rest = rows.reduce((a, d) => ({ e: a.e + d.entradaRestante, s: a.s + d.saidaRestante }), { e: 0, s: 0 });
  return { entrada: t.er + rest.e, saida: t.sr + rest.s, entradaRealizada: t.er, entradaRestante: rest.e, operacoes: t.op };
}
