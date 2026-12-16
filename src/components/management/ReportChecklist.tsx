import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { CheckCircle2, Circle, Copy, MinusCircle, Sparkles, Loader2 } from 'lucide-react';
import { useProjectedEntries } from '@/hooks/useProjectedEntries';
import { useTypeClassifications } from '@/hooks/useFinancialData';
import { buildReportFacts, buildProjectionFacts, unknownNumbers, profitabilityFacts, commercialFacts, paymentMethodFacts, type KpiSeries } from '@/lib/reportNarrativeFacts';
import { usePeriodMovementCtx } from '@/hooks/usePeriodMovementCtx';
import { buildMonthMovement, resolveMonthSource, computeSaldoInicial } from '@/lib/periodMovement';
import { dailyFlowByMonth } from '@/lib/reportNarrativeFacts';
import { getSaldoImpact } from '@/lib/classificationUtils';
import { useEntries } from '@/hooks/useFinancialData';
import type { ProjectedEntry } from '@/lib/projectionEngine';
import { useRealizedEntries } from '@/hooks/useRealizedEntries';
import { buildExpenseCategorySeries, buildExpenseGroupMap } from '@/lib/expenseAnalysis';

const shiftMonthKey = (m: string, n: number) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
import { computeProfitability } from '@/lib/profitability';
import { useIntegralRevenue } from '@/hooks/useAutoProfitability';
import { fetchBankAccounts } from '@/hooks/useBankPilot';
import { confirmedBankBalance } from '@/lib/bankStatements/confirmedBalance';
import type { ChecklistItem, ClosingStepTemplate } from '@/hooks/useClosingSteps';
import { useSetChecklistStatus } from '@/hooks/useClosingSteps';
import { isFuturasTooEarly, FUTURAS_VALIDADE_DIAS } from '@/lib/teamDeadlines';

const GROUPS: { key: string; label: string }[] = [
  { key: 'projecao', label: '1. Projeção' },
  { key: 'despesas', label: '2. Despesas' },
  { key: 'kpis', label: '3. KPIs' },
  { key: 'receitas', label: '4. Receitas por categoria' },
  { key: 'vendas', label: '5. Vendas' },
  { key: 'contatos', label: '6. Contatos e matrículas' },
  { key: 'envio', label: '7. Análise e envio ao cliente' },
];

const KIND_LABEL: Record<string, string> = { auto: 'Automático', hint: 'Manual · com dica', manual: 'Manual' };

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function useStepHints(schoolId: string | null, month: string) {
  return useQuery({
    queryKey: ['report-step-hints', schoolId, month],
    enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_report_step_hints', { _school_id: schoolId!, _month: month });
      if (error) throw error;
      return new Map((data ?? []).map(h => [h.step_key, h.has_data]));
    },
  });
}

interface Props {
  schoolId: string;
  schoolName: string;
  month: string;
  monthLabel: string;
  checklist: ChecklistItem[];
  templates: ClosingStepTemplate[];
}

export function ReportChecklist({ schoolId, schoolName, month, monthLabel, checklist, templates }: Props) {
  const setStatus = useSetChecklistStatus(schoolId, month);
  const { data: hints } = useStepHints(schoolId, month);
  const { data: projDeadline = null } = useQuery({
    queryKey: ['proj-deadline-active'],
    queryFn: async () => {
      const { data } = await (supabase as any).from('team_announcements').select('ativo,team_announcement_deadlines(rotulo,data)').eq('ativo', true);
      const ds = ((data ?? []) as any[]).flatMap(a => a.team_announcement_deadlines ?? []).filter((d: any) => /proje/i.test(d.rotulo)).map((d: any) => d.data as string).sort();
      return (ds[ds.length - 1] ?? null) as string | null;
    },
  });
  const templateByKey = useMemo(() => new Map(templates.map(t => [t.step_key, t])), [templates]);
  const isOptional = (k: string) => !!templateByKey.get(k)?.optional;
  const countable = checklist.filter(i => !(isOptional(i.step_key) && i.status === 'open'));
  const done = countable.filter(i => i.status !== 'open').length;

  const grouped = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>();
    checklist.forEach(item => {
      const g = templateByKey.get(item.step_key)?.group_key ?? 'extras';
      map.set(g, [...(map.get(g) ?? []), item]);
    });
    map.forEach(list => list.sort((a, b) => (templateByKey.get(a.step_key)?.sort_order ?? 999) - (templateByKey.get(b.step_key)?.sort_order ?? 999)));
    return map;
  }, [checklist, templateByKey]);

  const groups = [...GROUPS, { key: 'extras', label: 'Etapas extras desta empresa' }].filter(g => grouped.has(g.key));

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted-foreground">{done} de {countable.length} etapas concluídas em {monthLabel}.</p>
      {groups.map(group => (
         <div key={group.key} className={`rounded-md border ${group.key === 'envio' ? 'border-primary/40' : 'border-border'}`}>
           <p className={`border-b px-2.5 py-1.5 text-[11px] font-semibold ${group.key === 'envio' ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-muted/30'}`}>{group.label}</p>
          <div className="divide-y divide-border">
            {grouped.get(group.key)!.map(item => {
              const tpl = templateByKey.get(item.step_key);
              const kind = tpl?.check_kind ?? 'manual';
              const hint = hints?.get(item.step_key);
              return (
                <div key={item.id} className="flex items-start gap-2 px-2.5 py-2">
                  {item.status === 'completed' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : item.status === 'not_applicable' ? <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />}
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs ${item.status === 'completed' ? 'text-muted-foreground line-through' : ''}`}>{item.label}</p>
                    <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px]">
                      <span className={`rounded-full px-1.5 py-0.5 ${kind === 'auto' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>{KIND_LABEL[kind] ?? 'Manual'}</span>
                      {tpl?.optional && <span className="rounded-full bg-muted px-1.5 py-0.5 text-muted-foreground">Opcional (temporário)</span>}
                      {kind === 'hint' && hint !== undefined && <span className={`rounded-full px-1.5 py-0.5 ${hint ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>{hint ? 'Já há dados lançados' : 'Ainda sem dados'}</span>}
                       {item.completed_at && <span className="text-muted-foreground">{item.source === 'automatic' ? 'Marcado automaticamente' : 'Marcado pela equipe'} em {new Date(item.completed_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>}
                    </div>
                    {item.note && item.source === 'automatic' && <p className="mt-0.5 text-[10px] text-muted-foreground">{item.note}</p>}
                    {isFuturasTooEarly(item as any, projDeadline) && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 rounded border border-warning/40 bg-warning/10 px-2 py-1 text-[10px] text-warning">
                        <span>Marcada em {new Date(item.completed_at!).toLocaleDateString('pt-BR')}, cedo demais (mais de {FUTURAS_VALIDADE_DIAS} dias antes do prazo). Ainda conta como atrasada — atualize a projeção ou confirme de novo.</span>
                        <Button size="sm" variant="outline" className="h-6 text-[10px]" disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: item.id, status: 'completed' }, { onSuccess: () => toast.success('Projeção confirmada hoje.'), onError: e => toast.error(e instanceof Error ? e.message : 'Não foi possível atualizar.') })}>Confirmar hoje</Button>
                      </div>
                    )}
                  </div>
                  <Select value={item.status} onValueChange={value => setStatus.mutate({ id: item.id, status: value as ChecklistItem['status'] }, { onError: e => toast.error(e instanceof Error ? e.message : 'Não foi possível atualizar.') })}>
                    <SelectTrigger className="h-7 w-[120px] text-[11px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Pendente</SelectItem>
                      <SelectItem value="completed">Concluída</SelectItem>
                      <SelectItem value="not_applicable">Não se aplica</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
          {group.key === 'envio' && <ReportAnalysis schoolId={schoolId} schoolName={schoolName} month={month} monthLabel={monthLabel} />}
        </div>
      ))}
    </div>
  );
}

export function ReportAnalysis({ schoolId, schoolName, month, monthLabel }: { schoolId: string; schoolName: string; month: string; monthLabel: string }) {
  const qc = useQueryClient();
  const { entries, saldoInicial } = useProjectedEntries(schoolId);
  const { data: classifications = [] } = useTypeClassifications(schoolId);
  const { data: rawEntries = [] } = useEntries(schoolId);
  const { data: realizedExpenses = [], isLoading: expensesLoading } = useRealizedEntries(schoolId);
  const { data: expenseAccounts = [], isLoading: expenseAccountsLoading } = useQuery({
    queryKey: ['chart_of_accounts', schoolId],
    queryFn: async () => {
      const { data, error } = await supabase.from('chart_of_accounts').select('*').eq('school_id', schoolId);
      if (error) throw error;
      return data;
    },
  });
  const expenseCategories = useMemo(
    () => buildExpenseCategorySeries(realizedExpenses, buildExpenseGroupMap(expenseAccounts)),
    [realizedExpenses, expenseAccounts],
  );
  const [kind, setKind] = useState<'relatorio' | 'projecao'>('relatorio');
  const [text, setText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [lastFacts, setLastFacts] = useState('');
  const { ctx, isInModel, isLoading: mvLoading } = usePeriodMovementCtx(schoolId);
  const { values: integral } = useIntegralRevenue(schoolId);
  const [guide, setGuide] = useState('');

  const { data: savedGuide } = useQuery({
    queryKey: ['report-guidelines', schoolId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('report_writing_guidelines').select('content').eq('school_id', schoolId).maybeSingle();
      if (error) throw error;
      return (data?.content as string) ?? '';
    },
  });
  useEffect(() => { if (savedGuide !== undefined) setGuide(savedGuide); }, [savedGuide]);
  const saveGuide = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await (supabase as any).from('report_writing_guidelines').upsert({ school_id: schoolId, content: guide, updated_by: auth.user?.id ?? null, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['report-guidelines', schoolId] }); toast.success('Orientações salvas.'); },
    onError: e => toast.error(e instanceof Error ? e.message : 'Não foi possível salvar.'),
  });

  // Exemplos de estilo: textos editados e salvos pela equipe (própria empresa primeiro).
  const { data: examples = [] } = useQuery({
    queryKey: ['report-examples', schoolId, kind, month],
    queryFn: async () => {
      const base = () => supabase.from('monthly_report_analyses').select('content,school_id,month').eq('kind', kind).not('edited_by', 'is', null).neq('content', '').order('updated_at', { ascending: false });
      const [own, others] = await Promise.all([base().eq('school_id', schoolId).neq('month', month).limit(3), base().neq('school_id', schoolId).limit(3)]);
      return [...(own.data ?? []), ...(others.data ?? [])].slice(0, 3).map(r => r.content as string);
    },
  });

  const { data: saved } = useQuery({
    queryKey: ['report-analysis', schoolId, month, kind],
    queryFn: async () => {
      const { data, error } = await supabase.from('monthly_report_analyses').select('content').eq('school_id', schoolId).eq('month', month).eq('kind', kind).maybeSingle();
      if (error) throw error;
      return data?.content ?? '';
    },
  });
  useEffect(() => { if (saved !== undefined) setText(saved); }, [saved]);

  const { data: kpis = [] } = useQuery({
    queryKey: ['report-analysis-kpis', schoolId],
    queryFn: async (): Promise<KpiSeries[]> => {
      const [{ data: defs, error: e1 }, { data: vals, error: e2 }] = await Promise.all([
        supabase.from('kpi_definitions').select('id,name,value_type,decimals,enabled,sort_order').eq('school_id', schoolId).eq('enabled', true).order('sort_order'),
        supabase.from('kpi_values').select('kpi_definition_id,month,value').eq('school_id', schoolId),
      ]);
      if (e1) throw e1; if (e2) throw e2;
      return (defs ?? []).map(d => ({
        name: d.name, valueType: d.value_type, decimals: d.decimals,
        values: Object.fromEntries((vals ?? []).filter(v => v.kpi_definition_id === d.id).map(v => [v.month, Number(v.value)])),
      }));
    },
  });

  const { data: extraFacts } = useQuery({
    queryKey: ['report-analysis-commercial', schoolId],
    enabled: kind === 'relatorio',
    queryFn: async () => {
      const db = supabase as any;
      const [conv, hist, sales, methods] = await Promise.all([
        db.from('conversion_data').select('month, tipo, contatos, matriculas').eq('school_id', schoolId),
        db.from('commercial_history_monthly').select('year, month, metric, value').eq('school_id', schoolId),
        db.from('sales_data').select('month, method_key, value').eq('school_id', schoolId),
        db.from('sales_payment_methods').select('method_key, label').eq('school_id', schoolId),
      ]);
      return { conv: conv.data ?? [], hist: hist.data ?? [], sales: sales.data ?? [], methods: methods.data ?? [] };
    },
  });

  const save = useMutation({
    mutationFn: async (content: string) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await supabase.from('monthly_report_analyses').upsert({ school_id: schoolId, month, kind, content, edited_by: auth.user?.id ?? null, updated_at: new Date().toISOString() }, { onConflict: 'school_id,month,kind' });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['report-analysis', schoolId, month, kind] }); toast.success('Análise salva.'); },
    onError: e => toast.error(e instanceof Error ? e.message : 'Não foi possível salvar.'),
  });

  const { data: projExtra } = useQuery({
    queryKey: ['report-projection-extra', schoolId],
    enabled: kind === 'projecao',
    queryFn: async () => {
      const db = supabase as any;
      const { data: source } = await db.from('school_data_sources').select('status, dashboard_source').eq('school_id', schoolId).maybeSingle();
      const usesBank = source?.status === 'ativo' && source?.dashboard_source === 'fluxo_caixa';
      const accounts = usesBank ? (await fetchBankAccounts(schoolId)).filter(a => a.ativa) : [];
      const bankBase = usesBank && accounts.length ? confirmedBankBalance(accounts, { allowStaleSporadic: true }) : null;
      const { data: prods } = await db.from('simulation_products').select('id,nome').eq('school_id', schoolId);
      const ids = (prods ?? []).map((x: any) => x.id);
      const { data: qs } = ids.length ? await db.from('simulation_monthly_quantities').select('product_id,month,quantity').in('product_id', ids) : { data: [] };
      const simulation = (prods ?? []).map((pr: any) => ({ nome: pr.nome ?? '', quantities: Object.fromEntries((qs ?? []).filter((q: any) => q.product_id === pr.id).map((q: any) => [String(q.month).slice(0, 7), Number(q.quantity) || 0])) }));
      return { bankBase, simulation };
    },
  });

  // Fatos oficiais: totais da SSOT (projectionEngine + ledgerEngine), sem recálculo próprio.
  const facts = useMemo(() => {
    const today = new Date().toLocaleDateString('sv-SE');
    const lines = kind === 'relatorio'
      ? (() => {
          const mv = mvLoading ? null : buildMonthMovement(month, ctx, { isInModel });
          const prof = mv && mv.source !== 'vazio' ? computeProfitability(mv, integral[month]) : null;
          const ri = integral[month];
          const profLines = ri ? [] : prof ? profitabilityFacts({ operacional: prof.lucro_operacional, total: prof.lucro_total, integral: null }) : [];
          const kp = profLines.length || ri ? kpis.filter(k => !/lucrativ/i.test(k.name)) : kpis;
          if (!mv) return [];
          const totalsFor = (m: string) => { const x = m === month ? mv : buildMonthMovement(m, ctx, { isInModel }); return x.source === 'vazio' ? { receitas: 0, despesas: 0 } : { receitas: x.receitas, despesas: x.despesas }; };
          return [...buildReportFacts({ schoolName, month, entries, classifications, kpis: kp, receitaIntegral: ri, totalsFor, expenseCategories }), ...profLines,
            ...(extraFacts ? commercialFacts(month, extraFacts.conv, extraFacts.hist) : []),
            // Forma de pagamento no texto só nas Joinville (pedido da equipe).
            ...(extraFacts && /joinville/i.test(schoolName) ? paymentMethodFacts(month, extraFacts.sales, extraFacts.methods) : [])];
        })()
      : (() => {
          // Mesmos números do Fluxo Diário (realizado até o último dia com movimento + previsto depois).
          const cur = shiftMonthKey(month, 1);
          const realized = rawEntries
            .filter(e => e.origem === 'fluxo' && e.tipoRegistro !== 'projetado')
            .map(e => ({ ...e, dataProjetada: e.data, impacto: getSaldoImpact(e, classifications) }) as ProjectedEntry)
            .filter(e => e.impacto !== 0);
          const flow = mvLoading ? undefined : dailyFlowByMonth({
            months: [cur, shiftMonthKey(cur, 1), shiftMonthKey(cur, 2)], projectedEntries: entries, realized, classifications,
            historicalRows: ctx.historicalRows as any, modelItems: ctx.modelItems, today,
            sourceOf: m => resolveMonthSource(m, ctx), saldoInicialOf: m => computeSaldoInicial(m, ctx, { isInModel }),
          });
          return buildProjectionFacts({ schoolName, closedMonth: month, entries, classifications, saldoInicial, today, bankBase: projExtra?.bankBase, simulation: projExtra?.simulation, flow });
        })();
    return lines.join('\n');
  }, [kind, entries, rawEntries, classifications, kpis, month, schoolName, saldoInicial, ctx, isInModel, mvLoading, integral, projExtra, extraFacts, expenseCategories]);

  const warnings = useMemo(() => (text && lastFacts ? unknownNumbers(text, lastFacts) : []), [text, lastFacts]);

  const generate = async () => {
    if (kind === 'relatorio') {
      if (mvLoading || expensesLoading || expenseAccountsLoading || !facts) { toast.error('Dados do mês ainda carregando, tente em instantes.'); return; }
      const mv = buildMonthMovement(month, ctx, { isInModel });
      if (mv.source === 'vazio' || !mv.receitas || !mv.despesas) { toast.error('Receitas ou despesas do mês estão zeradas — confira os lançamentos antes de gerar o texto.'); return; }
    }
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('draft-monthly-analysis', { body: { schoolName, monthLabel, facts, kind, examples, guidelines: guide } });
      if (error || !data?.text) throw new Error(data?.error === 'credits' ? 'Créditos de IA esgotados.' : data?.error === 'rate_limit' ? 'Muitas solicitações, tente em instantes.' : 'Não foi possível gerar o rascunho.');
      setText(data.text);
      setLastFacts(facts);
      toast.success('Rascunho gerado. Revise antes de enviar.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar o rascunho.');
    } finally {
      setGenerating(false);
    }
  };

  return (
     <div id={`report-analysis-${schoolId}`} className="scroll-mt-4 space-y-2 border-t border-border bg-primary/[0.04] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
         <div className="flex items-center gap-2">
          <p className="text-xs font-semibold">Texto para o cliente</p>
          <div className="flex rounded-md border border-border p-0.5">
            {(['relatorio', 'projecao'] as const).map(k => (
              <button key={k} type="button" onClick={() => setKind(k)} className={`rounded px-2 py-0.5 text-[11px] ${kind === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{k === 'relatorio' ? 'Relatório' : 'Projeção'}</button>
            ))}
          </div>
        </div>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => void generate()} disabled={generating || mvLoading || expensesLoading || expenseAccountsLoading}>{generating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}{kind === 'relatorio' ? 'Gerar texto do Relatório' : 'Gerar texto da Projeção'}</Button>
          <Button size="sm" variant="ghost" className="h-7 gap-1 text-[11px]" onClick={() => { void navigator.clipboard.writeText(text); toast.success('Texto copiado.'); }} disabled={!text}><Copy className="h-3 w-3" />Copiar</Button>
        </div>
      </div>
       <Textarea value={text} onChange={e => setText(e.target.value)} rows={12} className="text-xs" aria-label="Texto da análise para o cliente" placeholder="Gere um rascunho ou escreva a análise do mês." />
      {warnings.length > 0 && (
        <p className="rounded border border-accent/40 bg-accent/10 p-1.5 text-[11px]">Confira antes de enviar: estes números não vieram do cálculo da plataforma — {warnings.join(', ')}</p>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] text-muted-foreground">{text.length} caracteres · Os números vêm do cálculo oficial; a IA só redige. Revise antes de enviar.</p>
        <Button size="sm" className="h-7 text-[11px]" onClick={() => save.mutate(text)} disabled={save.isPending}>Salvar texto</Button>
      </div>
      <p className="text-[10px] text-muted-foreground">Ao salvar seu texto corrigido, ele vira exemplo de estilo para os próximos rascunhos (os números nunca são reaproveitados).</p>
      <details className="rounded border border-border bg-background p-2">
        <summary className="cursor-pointer text-[11px] font-medium">Orientações desta empresa para a IA</summary>
        <Textarea value={guide} onChange={e => setGuide(e.target.value)} rows={3} className="mt-2 text-xs" placeholder="Ex.: sempre comentar a franqueadora; usar receita integral na lucratividade." />
        <div className="mt-1 flex justify-end"><Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => saveGuide.mutate()} disabled={saveGuide.isPending}>Salvar orientações</Button></div>
      </details>
    </div>
  );
}
