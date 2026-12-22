import { BANK_SMALL_DIFF_TOLERANCE } from '@/lib/bankStatements/confirmedBalance';
import { Fragment, useCallback, useMemo, useState } from 'react';
import { useProjectedEntries } from '@/hooks/useProjectedEntries';
import { usePeriodMovementCtx } from '@/hooks/usePeriodMovementCtx';
import { useConfirmedBankBalance } from '@/hooks/useConfirmedBankBalance';
import { useEntries, useTypeClassifications } from '@/hooks/useFinancialData';
import { getSaldoImpact } from '@/lib/classificationUtils';
import { resolveEntryLedgerRule } from '@/lib/ledgerEngine';
import { resolveTipoMeta } from '@/lib/tipoMeta';
import {
  resolveMonthSource,
  
  computeSaldoInicial,
  computeSaldoFinal,
  type MovementSource,
} from '@/lib/periodMovement';
import { getAllDaysInMonths, isWeekend, getDayOfWeek, formatDateBR } from '@/lib/dateUtils';
import { motion } from 'framer-motion';
import { ListChecks, Table2 } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { CompactStat } from '@/components/mobile/CompactStat';
import { isReplacedByBankForecast } from '@/lib/periodMovement';
import { buildDailyRows, closingEstimate as estimateClosing } from '@/lib/dailyFlow';
import type { FinancialEntry } from '@/types/financial';
import type { ProjectedEntry } from '@/lib/projectionEngine';
import { IGNORADO_ENTRADA, IGNORADO_SAIDA } from '@/lib/bankCashflowOverlay';
import { DailyMovementDialog, DAILY_DETAIL_LABELS } from '@/components/DailyMovementDialog';
import type { DailyDetailColumn, DayRow } from '@/lib/dailyFlow';
import { PayableDayDialog } from '@/components/PayableDayDialog';
import { useAuth } from '@/hooks/useAuth';
import { countPayablesByDay, countSuggestedPayments, isPayableProjection, payableFromProjection, type PayableDayCount } from '@/lib/payablePayments';
import { usePayablePaymentSuggestions } from '@/hooks/usePayablePayments';
const IGNORADOS_BANCO = new Set([IGNORADO_ENTRADA, IGNORADO_SAIDA]);

interface DailyFlowTableProps {
  schoolId: string;
  selectedMonth: string;
}

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function DailyFlowTable({ schoolId, selectedMonth }: DailyFlowTableProps) {
  const isMobile = useIsMobile();
  const { isAdmin } = useAuth();
  const [openDetail, setOpenDetail] = useState<{ date: string; column: DailyDetailColumn } | null>(null);
  const [openRange, setOpenRange] = useState<{ from: string; to: string } | null>(null);
  const setOpenDay = (day: string) => setOpenRange({ from: day, to: day });
  const { entries: projectedEntries, paidPayableEntries, payableMarksByKey, isLoading: projectionLoading } = useProjectedEntries(schoolId);
  const { data: rawEntries = [], isLoading: entriesLoading } = useEntries(schoolId);
  const { data: classifications = [] } = useTypeClassifications(schoolId);
  const { ctx: movementCtx, isInModel } = usePeriodMovementCtx(schoolId);
  const { confirmed: confirmedBalance } = useConfirmedBankBalance(schoolId);

  const historicalRows = movementCtx.historicalRows;
  const snapshotMap = movementCtx.snapshotMap;
  const modelItems = movementCtx.modelItems;

  const months = useMemo(() => {
    if (selectedMonth === 'all') {
      const set = new Set<string>();
      projectedEntries.forEach(e => set.add(e.dataProjetada.slice(0, 7)));
      rawEntries.forEach(e => set.add(e.data.slice(0, 7)));
      historicalRows.forEach(r => set.add(r.month));
      snapshotMap.forEach((_, month) => set.add(month));
      return Array.from(set).sort();
    }
    return selectedMonth.split(',').filter(Boolean).sort();
  }, [selectedMonth, projectedEntries, rawEntries, historicalRows, snapshotMap]);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // SSOT: fonte por mês.
  const monthSources = useMemo<Record<string, MovementSource>>(() => {
    const result: Record<string, MovementSource> = {};
    for (const m of months) result[m] = resolveMonthSource(m, movementCtx);
    return result;
  }, [months, movementCtx]);

  // No Fluxo Diário mostramos SEMPRE tudo que existir: projeções nas colunas
  // "Prevista" e fluxo/manual nas colunas "Realizada", em qualquer mês. A
  // regra SSOT de "fluxo substitui projeção" vale para os cards de Saldo
  // Final do período (que continuam usando periodMovement).
  const monthHasData = useCallback(
    (e: ProjectedEntry) => {
      const src = monthSources[e.dataProjetada.slice(0, 7)];
      return !!src && src !== 'vazio';
    },
    [monthSources]
  );

  const adjustedProjectedEntries = useMemo(
    () => projectedEntries.filter(e => {
      if ((e.origem === 'fluxo' && e.tipoRegistro !== 'projetado') || e.impacto === 0) return false;
      if (isReplacedByBankForecast(e, movementCtx, todayStr)) return false;
      return monthHasData(e);
    }),
    [projectedEntries, monthHasData, movementCtx, todayStr]
  );

  const realizedEntries = useMemo(
    () => rawEntries
       .filter(e => e.origem === 'fluxo' && e.tipoRegistro !== 'projetado')
      .map(e => ({ ...e, dataProjetada: e.data, impacto: getSaldoImpact(e, classifications) }) as ProjectedEntry)
      .filter(e => e.impacto !== 0),
    [rawEntries, classifications]
  );

  const allDays = useMemo(() => getAllDaysInMonths(months), [months]);

  // SSOT: saldo inicial e final vindos direto da mesma função canônica.
  const saldoInicialPeriodo = useMemo(() => {
    if (months.length === 0) return movementCtx.saldoInicialBase;
    return computeSaldoInicial(months[0], movementCtx, { isInModel });
  }, [months, movementCtx, isInModel]);

  const saldoFinalPeriodoSSOT = useMemo(() => {
    if (months.length === 0) return saldoInicialPeriodo;
    return computeSaldoFinal(months[months.length - 1], movementCtx, { isInModel });
  }, [months, movementCtx, isInModel, saldoInicialPeriodo]);


  const dailyData = useMemo(() => buildDailyRows({
    allDays, priorSaldo: saldoInicialPeriodo, projected: adjustedProjectedEntries, realized: realizedEntries,
    classifications, historicalRows: historicalRows as any, monthSources, modelItems,
  }), [allDays, adjustedProjectedEntries, realizedEntries, saldoInicialPeriodo, classifications, historicalRows, monthSources, modelItems]);

  const detailDay = openDetail ? dailyData.find(day => day.data === openDetail.date) : undefined;
  const detailDialog = detailDay && openDetail && <DailyMovementDialog key={`${schoolId}-${openDetail.date}-${openDetail.column}`} day={detailDay} column={openDetail.column} onClose={() => setOpenDetail(null)} />;
  const detailValue = (day: DayRow, column: DailyDetailColumn) => <button type="button" onClick={() => setOpenDetail({ date: day.data, column })} className="rounded underline decoration-dotted underline-offset-2 hover:decoration-solid focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`Ver ${DAILY_DETAIL_LABELS[column].toLowerCase()} de ${formatDateBR(day.data)}`} title="Ver os lançamentos deste valor">{formatCurrency(day[column])}</button>;

  // Saldo final oficial vem da SSOT (invariante saldoInicial(M+1) = saldoFinal(M)).
  const saldoFinalPeriodo = saldoFinalPeriodoSSOT;
  const lastMonth = months[months.length - 1];
   const lastCutoff = dailyData.find(d => d.data === confirmedBalance?.date);
  const confirmedForPeriod = selectedMonth !== 'all' && lastMonth === confirmedBalance?.date.slice(0, 7)
     && lastCutoff && projectedEntries.some(e => e.origem === 'fluxo' && e.tipoRegistro !== 'projetado' && e.dataProjetada === confirmedBalance.date)
     ? confirmedBalance : null;
  const bankDifference = confirmedForPeriod
    ? Math.round((confirmedForPeriod.balance - lastCutoff.saldoFinalRealizado) * 100) / 100 : 0;

  const totals = useMemo(() => dailyData.reduce((acc, d) => ({
    entradaPrevista: acc.entradaPrevista + d.entradaPrevista,
    entradaRealizada: acc.entradaRealizada + d.entradaRealizada,
    saidaPrevista: acc.saidaPrevista + d.saidaPrevista,
    saidaRealizada: acc.saidaRealizada + d.saidaRealizada,
    operacoes: acc.operacoes + d.operacoes,
    ignorados: acc.ignorados + d.ignorados,
  }), { entradaPrevista: 0, entradaRealizada: 0, saidaPrevista: 0, saidaRealizada: 0, operacoes: 0, ignorados: 0 }), [dailyData]);

  // Previsto de fechamento: realizado + pendente de hoje + dias futuros (SSOT).
  // Sem nenhum realizado no período, todo o previsto conta como "restante".
  const closingEstimate = useMemo(() => estimateClosing(dailyData), [dailyData]);


  // Contas previstas por dia (só exibição): mesma lista que a janela de baixa usa.
  const payableCounts = useMemo(
    () => countPayablesByDay(adjustedProjectedEntries, paidPayableEntries, classifications),
    [adjustedProjectedEntries, paidPayableEntries, classifications],
  );
  // Dias cuja previsão ainda pesa no fechamento: hoje e os dias depois do último realizado.
  const pendingDays = useMemo(() => dailyData.filter(d => d.isAfterCutoff || d.includesPendingToday).map(d => d.data), [dailyData]);
  const pendingDaySet = useMemo(() => new Set(pendingDays), [pendingDays]);
  // Só depois de carregar o realizado: antes disso o corte ainda não existe e todo dia pareceria previsão.
  const payablesReady = !projectionLoading && !entriesLoading;
  const pendingPayables = useMemo(() => !payablesReady ? [] : adjustedProjectedEntries
    .filter(e => pendingDaySet.has(e.dataProjetada) && isPayableProjection(e, classifications))
    .map(payableFromProjection), [payablesReady, pendingDaySet, adjustedProjectedEntries, classifications]);
  const pendingPayablesTotal = pendingPayables.reduce((sum, p) => sum + p.valor, 0);
  const { suggestions: pendingSuggestions } = usePayablePaymentSuggestions(schoolId, pendingPayables, isAdmin && pendingPayables.length > 0);
  const suggestedCount = useMemo(() => countSuggestedPayments(pendingSuggestions.values()), [pendingSuggestions]);

  const payableNotice = isAdmin && pendingPayables.length > 0 && (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-xs" data-export-hide>
      <p className="min-w-0 flex-1 basis-full sm:basis-0">
        <span className="font-semibold">{pendingPayables.length === 1 ? '1 conta prevista em aberto' : `${pendingPayables.length} contas previstas em aberto`} neste período ({formatCurrency(pendingPayablesTotal)}).</span>{' '}
        {suggestedCount > 0 && <>{suggestedCount === 1 ? '1 parece' : `${suggestedCount} parecem`} já ter saído no extrato. </>}
        Se alguma já foi paga, marque para ela sair do fechamento previsto.
      </p>
      <button type="button" onClick={() => setOpenRange({ from: pendingDays[0], to: pendingDays[pendingDays.length - 1] })} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring">
        <ListChecks className="h-4 w-4" />Conferir contas em aberto
      </button>
    </div>
  );
  // Em dias já realizados a previsão não pesa mais no fechamento: o botão só aparece se houver baixa para desfazer.
  const payableButton = (day: string, count: PayableDayCount | undefined) => isAdmin && payablesReady && count && ((count.open > 0 && pendingDaySet.has(day)) || count.paid > 0) && (
    <button type="button" data-export-hide onClick={() => setOpenDay(day)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-primary/40 bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`Ver contas de ${formatDateBR(day)}`}>
      <ListChecks className="h-3 w-3" />
      {count.open > 0 && pendingDaySet.has(day) ? `Ver contas (${count.open})` : 'Ver contas'}{count.paid > 0 ? ` · ${count.paid} ${count.paid === 1 ? 'paga' : 'pagas'}` : ''}
    </button>
  );

  if (allDays.length === 0) {
    return (
      <div className="glass-card rounded-xl p-8 text-center text-muted-foreground text-sm">
        Selecione um período para visualizar o fluxo diário.
      </div>
    );
  }

  if (isMobile) {
    const movementDays = dailyData.filter(
      d => d.entradaPrevista > 0 || d.entradaRealizada > 0 || d.saidaPrevista > 0 || d.saidaRealizada > 0 || d.operacoes !== 0
    );
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <CompactStat
            label="Saldo inicial"
            value={formatCurrency(saldoInicialPeriodo)}
            valueClassName={saldoInicialPeriodo >= 0 ? 'text-foreground' : 'text-destructive'}
          />
          <CompactStat
            label="Fechamento previsto"
            value={formatCurrency(saldoFinalPeriodo)}
            valueClassName={saldoFinalPeriodo >= 0 ? 'text-primary' : 'text-destructive'}
          />
          {confirmedForPeriod && <CompactStat label={`Saldo bancário em ${formatDateBR(confirmedForPeriod.date)}`} value={formatCurrency(confirmedForPeriod.balance)} valueClassName="text-success" />}
          {confirmedForPeriod && Math.abs(bankDifference) >= 0.005 && <CompactStat label={Math.abs(bankDifference) <= BANK_SMALL_DIFF_TOLERANCE ? 'A confirmar no próximo extrato' : 'Diferença a conferir'} value={formatCurrency(Math.abs(bankDifference))} valueClassName="text-warning" />}
          <CompactStat label="Entrada prevista" value={formatCurrency(totals.entradaPrevista)} valueClassName="text-blue-600 dark:text-blue-300" />
          <CompactStat label="Entrada realizada" value={formatCurrency(totals.entradaRealizada)} valueClassName="text-primary" />
          <CompactStat label="Saída prevista" value={formatCurrency(totals.saidaPrevista)} valueClassName="text-orange-500" />
          <CompactStat label="Saída realizada" value={formatCurrency(totals.saidaRealizada)} valueClassName="text-destructive" />
        </div>

        <p className="text-xs text-muted-foreground" data-export-hide>Clique nos valores para ver os lançamentos do dia.</p>
        {payableNotice}

        <div className="flex items-center justify-between px-1">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Dias com movimento</h3>
          <span className="text-[10px] text-muted-foreground">{movementDays.length} de {allDays.length} dias</span>
        </div>

        <div className="space-y-2">
          {movementDays.length === 0 && (
            <div className="glass-card rounded-lg p-4 text-center text-xs text-muted-foreground">
              Nenhum movimento no período.
            </div>
          )}
          {movementDays.map(day => {
            const showReal = !day.isAfterCutoff;
            return (
              <div key={day.data} className={`glass-card rounded-lg px-3 py-2 ${day.saldoFinalProjecao < 0 ? 'bg-destructive/5' : ''}`}>
                <button type="button" onClick={() => isAdmin ? setOpenDay(day.data) : setOpenDetail({ date: day.data, column: day.entradaRealizada > 0 ? 'entradaRealizada' : 'entradaPrevista' })} className="mb-1.5 flex w-full items-center justify-between gap-2 rounded text-left focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`${isAdmin ? 'Abrir contas previstas' : 'Ver lançamentos'} de ${formatDateBR(day.data)}`}>
                  <span className="text-xs font-semibold text-foreground">
                    {formatDateBR(day.data)} <span className="text-muted-foreground font-normal">· {day.dayOfWeek}</span>
                  </span>
                  <span className={`text-xs font-display font-bold ${day.saldoFinalProjecao >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                    {formatCurrency(day.saldoFinalProjecao)}
                  </span>
                </button>
                {payableCounts.has(day.data) && <div className="mb-1.5">{payableButton(day.data, payableCounts.get(day.data))}</div>}
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px]">
                  {day.entradaPrevista > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Ent. prev.</span><span className="text-blue-600 dark:text-blue-300 font-medium">{detailValue(day, 'entradaPrevista')}</span></div>
                  )}
                  {showReal && day.entradaRealizada > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Ent. real.</span><span className="text-primary font-medium">{detailValue(day, 'entradaRealizada')}</span></div>
                  )}
                  {day.saidaPrevista > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Saí. prev.</span><span className="text-orange-500 font-medium">{detailValue(day, 'saidaPrevista')}</span></div>
                  )}
                  {showReal && day.saidaRealizada > 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Saí. real.</span><span className="text-destructive font-medium">{detailValue(day, 'saidaRealizada')}</span></div>
                  )}
                  {day.ignorados !== 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Ignorados (banco)</span><span className="text-muted-foreground font-medium">{formatCurrency(day.ignorados)}</span></div>
                  )}
                  {day.operacoes !== 0 && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Operações</span><span className="text-purple-600 font-medium">{formatCurrency(day.operacoes)}</span></div>
                  )}
                </div>
                {day.isCutoff && (
                  <p className="mt-1.5 text-[9px] uppercase tracking-wider text-emerald-700 font-semibold">
                    {day.includesPendingToday ? 'Hoje: realizado + previsão pendente' : 'Realizado até aqui · a seguir, previsão'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        {detailDialog}
        {openRange && <PayableDayDialog open onOpenChange={open => { if (!open) setOpenRange(null); }} schoolId={schoolId} date={openRange.from} dateTo={openRange.to} entries={adjustedProjectedEntries} paidEntries={paidPayableEntries} marksByKey={payableMarksByKey} classifications={classifications} canEdit={isAdmin} />}
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-card rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="w-5 h-5 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">Saldo Inicial do Período</span>
          </div>
          <span className={`text-lg font-display font-bold ${saldoInicialPeriodo >= 0 ? 'text-foreground' : 'text-destructive'}`}>
            {formatCurrency(saldoInicialPeriodo)}
          </span>
        </div>
        <div className="glass-card rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="w-5 h-5 text-primary" />
             <span className="text-sm font-medium text-foreground">Fechamento previsto do período</span>
          </div>
          <span className={`text-lg font-display font-bold ${saldoFinalPeriodo >= 0 ? 'text-primary' : 'text-destructive'}`}>
            {formatCurrency(saldoFinalPeriodo)}
          </span>
        </div>
      </div>
      {confirmedForPeriod && <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs">
        <span className="font-semibold">Saldo bancário conferido em {formatDateBR(confirmedForPeriod.date)}: {formatCurrency(confirmedForPeriod.balance)}.</span>{' '}
        {Math.abs(bankDifference) >= 0.005 && <>{Math.abs(bankDifference) <= BANK_SMALL_DIFF_TOLERANCE ? 'A confirmar no próximo extrato' : 'Diferença a conferir com os extratos'}: {formatCurrency(Math.abs(bankDifference))}. </>}
        Fechamento previsto: {formatCurrency(saldoFinalPeriodo)}.
      </div>}

      <p className="text-xs text-muted-foreground" data-export-hide>Clique nos valores para ver os lançamentos do dia.</p>
      {payableNotice}

      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border/50">
          <h3 className="font-display font-semibold text-foreground text-sm">Fluxo Diário Completo</h3>
          <p className="text-xs text-muted-foreground mt-1">{allDays.length} dia(s) no período</p>
        </div>

        <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-card z-10">
              <tr className="bg-surface">
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Data</th>
                <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Dia</th>
                <th className="px-3 py-2.5 text-right font-medium text-blue-600 dark:text-blue-300">Entrada Prevista</th>
                <th className="px-3 py-2.5 text-right font-medium text-primary">Entrada Realizada</th>
                <th className="px-3 py-2.5 text-right font-medium text-orange-500">Saída Prevista</th>
                <th className="px-3 py-2.5 text-right font-medium text-destructive">Saída Realizada</th>
                <th className="px-3 py-2.5 text-right font-medium text-purple-600">Operações</th>
                <th className="px-3 py-2.5 text-right font-medium text-blue-700 dark:text-blue-300">Saldo Final Previsto</th>
                <th className="px-3 py-2.5 text-right font-medium text-primary">Saldo Final Realizado</th>
                <th className="px-3 py-2.5 text-right font-medium text-emerald-600" title="Realizado + previsão pendente de hoje + previsão dos dias seguintes">
                  Saldo Final Projetado
                </th>
              </tr>
            </thead>
            <tbody>
              {dailyData.map(day => {
                const hasMovement = day.entradaPrevista > 0 || day.entradaRealizada > 0 || day.saidaPrevista > 0 || day.saidaRealizada > 0 || day.operacoes !== 0;
                // Realizado só aparece até o corte; Previsto aparece SEMPRE
                // (assim vê-se quanto foi realizado + a previsão para fechar o mês).
                const showReal = !day.isAfterCutoff;
                const showPrev = true;
                return (
                  <Fragment key={day.data}>
                    {day.isCutoff && (
                      <tr key={`${day.data}-cut`} className="bg-emerald-500/5 border-t border-emerald-500/30">
                        <td colSpan={10} className="px-3 py-1.5 text-[10px] uppercase tracking-widest text-emerald-700 font-semibold text-center">
                          {day.includesPendingToday ? `Hoje (${formatDateBR(day.data)}): realizado + previsão pendente` : `↑ Realizado até ${formatDateBR(day.data)} · ↓ Previsão a partir do próximo dia`}
                        </td>
                      </tr>
                    )}
                    <tr
                      key={day.data}
                      className={`border-t border-border/30 ${
                        day.isWeekend ? 'bg-muted/30' : ''
                      } ${day.saldoFinal < 0 ? 'bg-destructive/5' : ''} ${
                        !hasMovement && !day.isWeekend ? 'opacity-60' : ''
                      } ${day.isAfterCutoff ? 'bg-blue-500/[0.03] dark:bg-blue-300/[0.06]' : ''}`}
                    >
                      <td className="px-3 py-2 font-medium text-foreground"><div className="flex flex-wrap items-center gap-2"><>{isAdmin ? <button type="button" onClick={() => setOpenDay(day.data)} className="rounded hover:text-primary hover:underline focus:outline-none focus:ring-2 focus:ring-ring" aria-label={`Abrir contas previstas de ${formatDateBR(day.data)}`}>{formatDateBR(day.data)}</button> : <span>{formatDateBR(day.data)}</span>}</>{payableButton(day.data, payableCounts.get(day.data))}</div></td>
                      <td className={`px-3 py-2 ${day.isWeekend ? 'text-muted-foreground font-semibold' : 'text-muted-foreground'}`}>
                        {day.dayOfWeek}
                      </td>
                      <td className="px-3 py-2 text-right text-blue-600 dark:text-blue-300">
                        {showPrev && day.entradaPrevista > 0 ? detailValue(day, 'entradaPrevista') : '—'}
                      </td>
                      <td className="px-3 py-2 text-right text-primary">
                        {showReal && day.entradaRealizada > 0 ? detailValue(day, 'entradaRealizada') : '—'}
                      </td>
                      <td className="px-3 py-2 text-right text-orange-500">
                        {showPrev && day.saidaPrevista > 0
                          ? detailValue(day, 'saidaPrevista')
                          : '—'}
                      </td>
                      <td className="px-3 py-2 text-right text-destructive">
                        {showReal && day.saidaRealizada > 0 ? detailValue(day, 'saidaRealizada') : '—'}
                      </td>
                      <td className={`px-3 py-2 text-right ${day.operacoes >= 0 ? 'text-purple-600' : 'text-purple-700'}`}>
                        {day.operacoes !== 0 ? formatCurrency(day.operacoes) : '—'}
                        {day.ignorados !== 0 && <div className="text-[10px] text-muted-foreground" title="Ignorado: conta só no saldo">ign. {formatCurrency(day.ignorados)}</div>}
                      </td>
                      <td className={`px-3 py-2 text-right font-semibold ${day.saldoFinalPrevisto >= 0 ? 'text-blue-700 dark:text-blue-300' : 'text-destructive'}`}>
                        {showPrev ? formatCurrency(day.saldoFinalPrevisto) : '—'}
                      </td>
                      <td className={`px-3 py-2 text-right font-semibold ${day.saldoFinalRealizado >= 0 ? 'text-primary' : 'text-destructive'}`}>
                        {showReal ? formatCurrency(day.saldoFinalRealizado) : '—'}
                      </td>
                      <td className={`px-3 py-2 text-right font-bold ${day.saldoFinalProjecao >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                        {formatCurrency(day.saldoFinalProjecao)}
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>

            <tfoot className="sticky bottom-0 bg-card z-10">
              <tr className="border-t-2 border-border bg-muted/40 font-semibold">
                <td className="px-3 py-2.5 text-foreground" colSpan={2}>TOTAIS</td>
                <td className="px-3 py-2.5 text-right text-blue-600 dark:text-blue-300">{formatCurrency(totals.entradaPrevista)}</td>
                <td className="px-3 py-2.5 text-right text-primary">{formatCurrency(totals.entradaRealizada)}</td>
                <td className="px-3 py-2.5 text-right text-orange-500">{formatCurrency(totals.saidaPrevista)}</td>
                <td className="px-3 py-2.5 text-right text-destructive">{formatCurrency(totals.saidaRealizada)}</td>
                <td className="px-3 py-2.5 text-right text-purple-600">{formatCurrency(totals.operacoes)}{totals.ignorados !== 0 && <div className="text-[10px] font-normal text-muted-foreground">Ignorados (banco): {formatCurrency(totals.ignorados)}</div>}</td>
                <td className={`px-3 py-2.5 text-right ${(dailyData.length ? dailyData[dailyData.length-1].saldoFinalPrevisto : saldoInicialPeriodo) >= 0 ? 'text-blue-700 dark:text-blue-300' : 'text-destructive'}`}>{formatCurrency(dailyData.length ? dailyData[dailyData.length-1].saldoFinalPrevisto : saldoInicialPeriodo)}</td>
                <td className={`px-3 py-2.5 text-right ${(dailyData.length ? dailyData[dailyData.length-1].saldoFinalRealizado : saldoInicialPeriodo) >= 0 ? 'text-primary' : 'text-destructive'}`}>{formatCurrency(dailyData.length ? dailyData[dailyData.length-1].saldoFinalRealizado : saldoInicialPeriodo)}</td>
                <td className={`px-3 py-2.5 text-right font-bold ${(dailyData.length ? dailyData[dailyData.length-1].saldoFinalProjecao : saldoInicialPeriodo) >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>{formatCurrency(dailyData.length ? dailyData[dailyData.length-1].saldoFinalProjecao : saldoInicialPeriodo)}</td>
              </tr>
              <tr className="border-t border-border/50 bg-muted/20">
                <td className="px-3 py-2.5 text-foreground font-bold italic" colSpan={2} title="Realizado + previsão pendente de hoje + dias futuros">
                  Previsto de fechamento
                </td>
                <td className="px-3 py-2.5 text-right text-muted-foreground">—</td>
                <td className="px-3 py-2.5 text-right text-primary font-bold italic" title="Entradas realizadas + entradas pendentes de hoje + dias futuros">
                  {formatCurrency(closingEstimate.entrada)}
                </td>
                <td className="px-3 py-2.5 text-right text-muted-foreground">—</td>
                <td className="px-3 py-2.5 text-right text-destructive font-bold italic" title="Saídas realizadas + saídas pendentes de hoje + dias futuros">
                  {formatCurrency(closingEstimate.saida)}
                </td>
                <td className="px-3 py-2.5 text-right text-muted-foreground" colSpan={4}>—</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      {detailDialog}
      {openRange && <PayableDayDialog open onOpenChange={open => { if (!open) setOpenRange(null); }} schoolId={schoolId} date={openRange.from} dateTo={openRange.to} entries={adjustedProjectedEntries} paidEntries={paidPayableEntries} marksByKey={payableMarksByKey} classifications={classifications} canEdit={isAdmin} />}
    </motion.div>
  );
}
