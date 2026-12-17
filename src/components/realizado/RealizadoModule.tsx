import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import { lazyWithReload } from '@/lib/lazyWithReload';
import { Suspense, useEffect, useState, useCallback, useMemo } from 'react';
import { useGlobalPeriod } from '@/contexts/GlobalPeriodContext';
import { useExpenseDetailConfig } from '@/hooks/useExpenseDetail';
import { ExportPdfSection } from '@/components/ExportPdfSection';
// SharedMonthProvider is now provided at the app root (Index.tsx) so the
// global period filter reaches every tab.
import { Settings, ChevronLeft, Gauge, ArrowRightLeft, CreditCard, FileDown, BarChart3, Wallet, Target, Layers, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MobileTabStrip } from '@/components/mobile/MobileTabStrip';
import { motion } from 'framer-motion';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { usePresentation } from '@/components/presentation-provider';
import { useAuth } from '@/hooks/useAuth';

const lazyNamed = <T extends Record<string, unknown>, K extends keyof T>(loader: () => Promise<T>, name: K) =>
  lazyWithReload(async () => ({ default: (await loader())[name] as React.ComponentType<any> }));
const PlanoDeContas = lazyNamed(() => import('./PlanoDeContas'), 'PlanoDeContas');
const ImportacaoRealizado = lazyNamed(() => import('./ImportacaoRealizado'), 'ImportacaoRealizado');
const RelatorioRealizado = lazyNamed(() => import('./RelatorioRealizado'), 'RelatorioRealizado');
const HistoricoUploads = lazyNamed(() => import('./HistoricoUploads'), 'HistoricoUploads');
const TiposHistorico = lazyNamed(() => import('./TiposHistorico'), 'TiposHistorico');
const ExportacaoDados = lazyNamed(() => import('./ExportacaoDados'), 'ExportacaoDados');
const RegrasCategorizacao = lazyNamed(() => import('./RegrasCategorizacao'), 'RegrasCategorizacao');
const ConversaoDashboard = lazyNamed(() => import('./ConversaoDashboard'), 'ConversaoDashboard');
const IndicadoresDashboard = lazyNamed(() => import('@/components/indicadores/IndicadoresDashboard'), 'IndicadoresDashboard');
const VendasDashboard = lazyNamed(() => import('@/components/vendas/VendasDashboard'), 'VendasDashboard');
const AnaliseVendasDashboard = lazyNamed(() => import('@/components/analise-vendas/AnaliseVendasDashboard'), 'AnaliseVendasDashboard');
const RecebimentoCategoria = lazyNamed(() => import('./RecebimentoCategoria'), 'RecebimentoCategoria');
const ExportPdfDialog = lazyNamed(() => import('./ExportPdfDialog'), 'ExportPdfDialog');
const IconLibraryManager = lazyNamed(() => import('@/components/icons/IconLibraryManager'), 'IconLibraryManager');
const FechamentoMeses = lazyNamed(() => import('./FechamentoMeses'), 'FechamentoMeses');
const TetoGastos = lazyNamed(() => import('./TetoGastos'), 'TetoGastos');
const DetalhamentoDespesas = lazyNamed(() => import('./DetalhamentoDespesas'), 'DetalhamentoDespesas');
const DetalhamentoConfig = lazyNamed(() => import('./DetalhamentoConfig'), 'DetalhamentoConfig');
const ProdutosMaisVendidos = lazyNamed(() => import('./ProdutosMaisVendidos'), 'ProdutosMaisVendidos');

const ScreenLoading = () => <div className="min-h-48 flex items-center justify-center text-sm text-muted-foreground">Carregando dados…</div>;

interface Props {
  schoolId: string;
  /** Controle externo (navegação mobile) */
  view?: MainView;
  onViewChange?: (v: MainView) => void;
}

type ConfigTab = 'plano' | 'importacao' | 'regras' | 'historico' | 'fechamento' | 'dados' | 'detalhamento' | 'icones';
export type MainView = 'relatorio' | 'indicadores' | 'conversao' | 'vendas' | 'analise_vendas' | 'recebimento_categoria' | 'teto_gastos' | 'detalhamento' | 'produtos_vendidos';

const configTabs: { key: ConfigTab; label: string; adminOnly?: boolean }[] = [
  { key: 'plano', label: 'Plano de Contas' },
  { key: 'importacao', label: 'Importação' },
  { key: 'regras', label: 'Regras de Categorização' },
  { key: 'historico', label: 'Histórico' },
  { key: 'fechamento', label: 'Fechamento' },
  { key: 'dados', label: 'Exportar Dados' },
  { key: 'detalhamento', label: 'Detalhamento de Despesas' },
  { key: 'icones', label: 'Biblioteca de Ícones', adminOnly: true },
];

interface TabVisibility {
  relatorio: boolean;
  indicadores: boolean;
  conversao: boolean;
  vendas: boolean;
  analise_vendas: boolean;
  recebimento_categoria: boolean;
  teto_gastos: boolean;
  produtos_vendidos: boolean;
}

function useTabVisibility(schoolId: string) {
  const queryClient = useQueryClient();

  const { data: tabs } = useQuery({
    queryKey: ['module_tabs', schoolId],
    queryFn: async () => {
      const { data, error } = await supabase.from('module_tabs').select('*').eq('school_id', schoolId);
      if (error) throw error;
      return data as { tab_key: string; enabled: boolean }[];
    },
  });

  const visibility = useMemo<TabVisibility>(() => {
    const defaults: TabVisibility = { relatorio: true, indicadores: true, conversao: true, vendas: true, analise_vendas: true, recebimento_categoria: true, teto_gastos: true, produtos_vendidos: false };
    if (!tabs) return defaults;
    tabs.forEach(t => {
      if (t.tab_key in defaults) {
        (defaults as any)[t.tab_key] = t.enabled;
      }
    });
    return defaults;
  }, [tabs]);

  const toggle = useMutation({
    mutationFn: async ({ key, enabled }: { key: string; enabled: boolean }) => {
      const existing = tabs?.find(t => t.tab_key === key);
      if (existing) {
        await supabase.from('module_tabs').update({ enabled }).eq('school_id', schoolId).eq('tab_key', key);
      } else {
        await supabase.from('module_tabs').insert({ school_id: schoolId, tab_key: key, enabled });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['module_tabs', schoolId] }),
  });

  return { visibility, toggle };
}

/** Lista de abas visíveis do Realizado (usada aqui e na navegação mobile). */
export function useRealizadoViews(schoolId: string): { key: MainView; label: string; icon: any }[] {
  const { visibility } = useTabVisibility(schoolId);
  const { enabled: detalhamentoEnabled, label: detalhamentoLabel } = useExpenseDetailConfig(schoolId);

  return useMemo(() => {
    const list: { key: MainView; label: string; icon: any }[] = [
      { key: 'relatorio', label: 'Análise de Despesas', icon: BarChart3 },
    ];
    if (visibility.indicadores) list.push({ key: 'indicadores', label: 'Indicadores', icon: Gauge });
    if (visibility.conversao) list.push({ key: 'conversao', label: 'Conversão', icon: ArrowRightLeft });
    if (visibility.vendas) list.push({ key: 'vendas', label: 'Vendas', icon: CreditCard });
    if (visibility.analise_vendas) list.push({ key: 'analise_vendas', label: 'Análise de Vendas', icon: BarChart3 });
    if (visibility.recebimento_categoria) list.push({ key: 'recebimento_categoria', label: 'Recebimento por Categoria', icon: Wallet });
    if (visibility.teto_gastos) list.push({ key: 'teto_gastos', label: 'Teto de Gastos', icon: Target });
    if (visibility.produtos_vendidos) list.push({ key: 'produtos_vendidos', label: 'Produtos mais vendidos', icon: Trophy });
    if (detalhamentoEnabled) list.push({ key: 'detalhamento', label: detalhamentoLabel, icon: Layers });
    return list;
  }, [visibility, detalhamentoEnabled, detalhamentoLabel]);
}

export function RealizadoModule({ schoolId, view, onViewChange }: Props) {
  const { isAdmin } = useAuth();
  const [showConfig, setShowConfig] = useState(false);
  const [configTab, setConfigTab] = useState<ConfigTab>('importacao');
  const [internalView, setInternalView] = useState<MainView>('relatorio');
  const mainView = view ?? internalView;
  const setMainView = useCallback((v: MainView) => {
    setInternalView(v);
    onViewChange?.(v);
  }, [onViewChange]);
  const [showPdfExport, setShowPdfExport] = useState(false);

  // Usa o mês final do filtro global (topo). Fallback: mês atual.
  const globalPeriod = useGlobalPeriod();
  const now = new Date();
  const [exportYearFallback, exportMonthFallback] = [
    now.getFullYear().toString(),
    (now.getMonth() + 1).toString().padStart(2, '0'),
  ];
  const [gY, gM] = (globalPeriod.endMonth ?? '').split('-');
  const exportMonth = gM || exportMonthFallback;
  const exportYear = gY || exportYearFallback;

  const queryClient = useQueryClient();
  const { visibility, toggle } = useTabVisibility(schoolId);
  const { isPresentationMode } = usePresentation();
  const { enabled: detalhamentoEnabled, label: detalhamentoLabel } = useExpenseDetailConfig(schoolId);
  const views = useRealizadoViews(schoolId);

  // Força sair das configurações se ligar apresentação
  if (isPresentationMode && showConfig) {
    setShowConfig(false);
  }

  const handleBackToReport = useCallback(() => {
    setShowConfig(false);
    queryClient.invalidateQueries({ queryKey: ['realized_entries', schoolId] });
    queryClient.invalidateQueries({ queryKey: ['chart_of_accounts', schoolId] });
  }, [queryClient, schoolId]);

  // If current view is hidden, fallback
  const activeView = useMemo(() => {
    if (mainView === 'conversao' && !visibility.conversao) return 'relatorio';
    if (mainView === 'indicadores' && !visibility.indicadores) return 'relatorio';
    if (mainView === 'vendas' && !visibility.vendas) return 'relatorio';
    if (mainView === 'analise_vendas' && !visibility.analise_vendas) return 'relatorio';
    if (mainView === 'recebimento_categoria' && !visibility.recebimento_categoria) return 'relatorio';
    if (mainView === 'teto_gastos' && !visibility.teto_gastos) return 'relatorio';
    if (mainView === 'produtos_vendidos' && !visibility.produtos_vendidos) return 'relatorio';
    if (mainView === 'detalhamento' && !detalhamentoEnabled) return 'relatorio';
    return mainView;
  }, [mainView, visibility, detalhamentoEnabled]);

  useEffect(() => { window.dispatchEvent(new Event('app:screen-change')); }, [activeView, configTab, showConfig]);

  if (showConfig) {
    return (
      <div>
        <div className="flex items-center gap-3 mb-4">
          <Button size="sm" variant="ghost" onClick={handleBackToReport} className="rounded-xl">
            <ChevronLeft className="w-4 h-4 mr-1" /> Voltar ao Relatório
          </Button>
        </div>

        {/* Tab visibility toggles */}
        <div className="mb-5 p-4 rounded-2xl border bg-card">
          <h4 className="text-sm font-semibold mb-3">Abas do Relatório Realizado</h4>
          <div className="space-y-2">
            {[
              { key: 'relatorio', label: 'Análise de Despesas', locked: true },
              { key: 'indicadores', label: 'Indicadores' },
              { key: 'conversao', label: 'Conversão' },
              { key: 'vendas', label: 'Vendas' },
              { key: 'analise_vendas', label: 'Análise de Vendas' },
              { key: 'recebimento_categoria', label: 'Recebimento por Categoria' },
              { key: 'teto_gastos', label: 'Teto de Gastos' },
              { key: 'produtos_vendidos', label: 'Produtos mais vendidos' },
            ].map(tab => (
              <label key={tab.key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={(visibility as any)[tab.key]}
                  disabled={tab.locked}
                  onChange={e => toggle.mutate({ key: tab.key, enabled: e.target.checked })}
                />
                {tab.label}
                {tab.locked && <span className="text-xs text-muted-foreground">(sempre ativa)</span>}
              </label>
            ))}
          </div>
        </div>

        <div className="flex gap-1 mb-4 border-b border-border/50 flex-wrap">
          {configTabs.filter(t => !t.adminOnly || isAdmin).map(t => (
            <button
              key={t.key}
              onClick={() => setConfigTab(t.key)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 rounded-t-lg ${
                configTab === t.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <motion.div key={configTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}>
          <AppErrorBoundary><Suspense fallback={<ScreenLoading />}>
          {configTab === 'plano' && <PlanoDeContas schoolId={schoolId} />}
          {configTab === 'importacao' && <ImportacaoRealizado schoolId={schoolId} />}
          {configTab === 'regras' && <RegrasCategorizacao schoolId={schoolId} />}
          {configTab === 'historico' && (
            <div className="space-y-5">
              <TiposHistorico schoolId={schoolId} />
              <HistoricoUploads schoolId={schoolId} />
            </div>
          )}
          {configTab === 'fechamento' && <FechamentoMeses schoolId={schoolId} />}
          {configTab === 'dados' && <ExportacaoDados schoolId={schoolId} />}
          {configTab === 'detalhamento' && <DetalhamentoConfig schoolId={schoolId} />}
          {configTab === 'icones' && isAdmin && <IconLibraryManager />}
          </Suspense></AppErrorBoundary>
        </motion.div>
      </div>
    );
  }

  return (
    <>
    <div>
      {/* Mobile: faixa deslizável de subabas */}
      <div className="sm:hidden -mx-3 mb-3 border-b border-border/60 bg-card">
        <MobileTabStrip
          items={views}
          active={activeView}
          onChange={(k) => setMainView(k as MainView)}
        />
      </div>
      <div className="sm:hidden flex items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-display font-bold truncate">
          {views.find(v => v.key === activeView)?.label}
        </h2>
        {!isPresentationMode && (
          <Button size="sm" variant="outline" onClick={() => setShowPdfExport(true)} className="rounded-xl shrink-0">
            <FileDown className="w-4 h-4" />
          </Button>
        )}
      </div>

      <div className="hidden sm:flex items-center justify-between mb-5">
        <div className="flex items-center gap-2 flex-wrap">
          {views.map(v => (
            <button
              key={v.key}
              onClick={() => setMainView(v.key)}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
                activeView === v.key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              <v.icon className="w-4 h-4" />
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {!isPresentationMode && (
            <Button size="sm" variant="outline" onClick={() => setShowPdfExport(true)} className="rounded-xl">
              <FileDown className="w-4 h-4 mr-1" /> Exportar PDF
            </Button>
          )}
          {!isPresentationMode && isAdmin && (
            <Button size="sm" variant="outline" onClick={() => setShowConfig(true)} className="rounded-xl">
              <Settings className="w-4 h-4 mr-1" /> Configurações
            </Button>
          )}
        </div>
      </div>
      <motion.div key={activeView} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}>
        <AppErrorBoundary><Suspense fallback={<ScreenLoading />}>
        {activeView === 'relatorio' && <RelatorioRealizado schoolId={schoolId} />}
        {activeView === 'indicadores' && (
          <ExportPdfSection fileName="indicadores"><IndicadoresDashboard schoolId={schoolId} /></ExportPdfSection>
        )}
        {activeView === 'conversao' && (
          <ExportPdfSection fileName="conversao"><ConversaoDashboard schoolId={schoolId} /></ExportPdfSection>
        )}
        {activeView === 'vendas' && (
          <ExportPdfSection fileName="vendas"><VendasDashboard schoolId={schoolId} /></ExportPdfSection>
        )}
        {activeView === 'analise_vendas' && (
          <ExportPdfSection fileName="analise-de-vendas"><AnaliseVendasDashboard schoolId={schoolId} /></ExportPdfSection>
        )}
        {activeView === 'recebimento_categoria' && (
          <ExportPdfSection fileName="recebimento-por-categoria"><RecebimentoCategoria schoolId={schoolId} /></ExportPdfSection>
        )}
        {activeView === 'teto_gastos' && (
          <ExportPdfSection fileName="teto-de-gastos"><TetoGastos schoolId={schoolId} /></ExportPdfSection>
        )}
        {activeView === 'produtos_vendidos' && (
          <ExportPdfSection fileName="produtos-mais-vendidos"><ProdutosMaisVendidos schoolId={schoolId} /></ExportPdfSection>
        )}
        {activeView === 'detalhamento' && (
          <ExportPdfSection fileName="detalhamento-despesas"><DetalhamentoDespesas schoolId={schoolId} /></ExportPdfSection>
        )}
        </Suspense></AppErrorBoundary>
      </motion.div>

      {showPdfExport && <AppErrorBoundary><Suspense fallback={null}><ExportPdfDialog
        open={showPdfExport} 
        onOpenChange={setShowPdfExport} 
        schoolId={schoolId} 
        selectedMonth={exportMonth}
        selectedYear={exportYear}
      /></Suspense></AppErrorBoundary>}
    </div>
    </>
  );
}
