import { todayInSaoPaulo } from '@/lib/projectionReplace';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { FinancialEntry, School, TypeClassification, PaymentDelayRule, ExclusionRule, UploadRecord, AuditLogEntry } from '@/types/financial';
import { fetchAllRows } from '@/lib/fetchAll';
import { useEntityFilter, applyEntityFilterShared, scaleSharedRows } from '@/contexts/GlobalPeriodContext';
import { applyCashflowOverlay, type CashflowOverlayRow } from '@/lib/bankCashflowOverlay';
import { entityTransferRows, filterCashflowByEntity, isEntityView, type EntityTransferTx } from '@/lib/entityCashflow';
import { syncWeekendAllowedSchools, setSchoolAllowsWeekend } from '@/lib/dateUtils';

// Bump when the canonical fetch strategy changes so React Query does not keep
// totals computed from old, non-deterministic paginated responses in memory.
const DATA_FETCH_VERSION = 'fluxo-forecast-cutoff-v7';

// ─── Schools ────────────────────────────────────────
export function useSchools() {
  return useQuery({
    queryKey: ['schools'],
    queryFn: async (): Promise<School[]> => {
      const { data, error } = await supabase.from('schools').select('*').order('created_at');
      if (error) throw error;
      const schools = (data ?? []).map(s => ({
        id: s.id,
        nome: s.nome,
        createdAt: s.created_at,
        saldoInicial: Number(s.saldo_inicial) || 0,
        saldoInicialData: s.saldo_inicial_data ?? undefined,
        allowWeekendEntries: !!(s as any).allow_weekend_entries,
      }));
      syncWeekendAllowedSchools(schools);
      return schools;
    },
  });
}

export function useSchool(schoolId: string) {
  return useQuery({
    queryKey: ['schools', schoolId],
    queryFn: async (): Promise<School | null> => {
      const { data, error } = await supabase.from('schools').select('*').eq('id', schoolId).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const school = {
        id: data.id,
        nome: data.nome,
        createdAt: data.created_at,
        saldoInicial: Number(data.saldo_inicial) || 0,
        saldoInicialData: data.saldo_inicial_data ?? undefined,
        allowWeekendEntries: !!(data as any).allow_weekend_entries,
      };
      setSchoolAllowsWeekend(school.id, school.allowWeekendEntries);
      return school;
    },
    enabled: !!schoolId,
  });
}

export function useAddSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (school: { nome: string; restrita?: boolean }) => {
      const { data, error } = await supabase.from('schools').insert({ nome: school.nome, ...(school.restrita ? { restrita: true } : {}) } as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schools'] }),
  });
}

export function useDeleteSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('schools').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schools'] }),
  });
}

export function useUpdateSchool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; saldo_inicial?: number; saldo_inicial_data?: string | null }) => {
      const { error } = await supabase.from('schools').update({
        saldo_inicial: params.saldo_inicial,
        saldo_inicial_data: params.saldo_inicial_data,
      }).eq('id', params.id);
      if (error) throw error;
    },
    onSuccess: (_, params) => {
      qc.invalidateQueries({ queryKey: ['schools'] });
      qc.invalidateQueries({ queryKey: ['schools', params.id] });
    },
  });
}

// ─── Financial Entries ──────────────────────────────
function mapEntry(e: any): FinancialEntry {
  return {
    id: e.id,
    data: e.data,
    descricao: e.descricao,
    valor: Number(e.valor),
    tipo: e.tipo as 'entrada' | 'saida',
    categoria: e.categoria,
    origem: e.origem as FinancialEntry['origem'],
    school_id: e.school_id,
    origem_upload_id: e.origem_upload_id ?? undefined,
    tipoOriginal: e.tipo_original ?? undefined,
    tipoRegistro: (e.tipo_registro as 'realizado' | 'projetado') || 'realizado',
    editadoManualmente: e.editado_manualmente ?? false,
    dataOriginal: e.data_original ?? undefined,
    delayJaAplicado: !!e.delay_rule_applied,
    afetaSaldo: e.afeta_saldo !== false,
  };

}

/**
 * Fonte automática (Fluxo de Caixa bancário): só vale quando a configuração da
 * empresa está 'ativo'. Em qualquer outro status devolve as linhas intactas.
 */
async function withCashflowSource(schoolId: string, entries: FinancialEntry[], entityId?: string): Promise<FinancialEntry[]> {
  const db = supabase as any;
  const { data: cfg } = await db.from('school_data_sources')
    .select('status, dashboard_source, daily_flow_source, start_month').eq('school_id', schoolId).maybeSingle();
  if (!cfg || cfg.status !== 'ativo' || cfg.dashboard_source !== 'fluxo_caixa') return entries;
  const [allRows, forecasts] = await Promise.all([fetchAllRows<CashflowOverlayRow & { bank_transaction_id: string; model_item_id: string | null; account_id: string | null }>('bank_cashflow_entries', q => q.eq('school_id', schoolId).order('data'),
    1000, 'id, bank_transaction_id, data, descricao, valor, tipo, tipo_nome, model_item_id, account_id'),
    fetchAllRows<{ id: string }>('bank_transactions', q => q.eq('school_id', schoolId).eq('is_forecast', true), 1000, 'id'),
  ]);
  const forecastIds = new Set(forecasts.map(row => row.id));
  // Filtro de CNPJ: o extrato segue a conta bancária de cada CNPJ; transferências entre CNPJs entram só no Caixa.
  let rows = allRows;
  if (isEntityView(entityId)) {
    const start = `${cfg.start_month}-01`;
    const [{ data: accs }, { data: rateRows }, transfers] = await Promise.all([
      db.from('bank_accounts').select('id, holder_entity_id').eq('school_id', schoolId),
      entityId === 'none' ? Promise.resolve({ data: [] }) : db.from('entity_allocation_rates').select('month, pct').eq('school_id', schoolId).eq('entity_id', entityId),
      fetchAllRows<EntityTransferTx>('bank_transactions', q => q.eq('school_id', schoolId).is('manual_pair_id', null).not('transfer_pair_id', 'is', null).gte('data', start).order('data').order('id'),
        1000, 'id, account_id, data, descricao, valor, tipo, transfer_pair_id'),
    ]);
    const accountEntity = new Map<string, string | null>(((accs ?? []) as any[]).map(a => [a.id, a.holder_entity_id ?? null]));
    const rates = new Map<string, number>(((rateRows ?? []) as any[]).map(r => [r.month, Number(r.pct)]));
    const existing = new Set(allRows.map(r => r.bank_transaction_id));
    rows = [
      ...filterCashflowByEntity(allRows, entityId, accountEntity, rates),
      // Só transferências que o Fluxo de Caixa não gerou como lançamento (as pareadas ficam de fora dele).
      ...entityTransferRows(transfers.filter(t => !existing.has(t.id)), entityId, accountEntity, rates).map(t => ({
        id: `transf-${t.id}`, bank_transaction_id: t.id, data: t.data, descricao: `Transferência entre CNPJs: ${t.descricao}`,
        valor: Math.abs(Number(t.valor)), tipo: t.tipo, tipo_nome: 'Operação', model_item_id: null, account_id: t.account_id,
      })),
    ];
  }
  // Nome do item do modelo das operações (Antecipação, Pró-Labore...) para rotular os cards.
  const itemIds = [...new Set(rows.filter(r => r.tipo_nome === 'Operação' && r.model_item_id).map(r => r.model_item_id as string))];
  const itemName = new Map<string, string>();
  for (let i = 0; i < itemIds.length; i += 200) {
    const { data } = await db.from('financial_model_template_items').select('id, name').in('id', itemIds.slice(i, i + 200));
    for (const it of data ?? []) itemName.set(it.id, it.name);
  }
  return applyCashflowOverlay(entries, rows.map(row => ({
    ...row,
    is_forecast: forecastIds.has(row.bank_transaction_id),
    item_nome: row.model_item_id ? itemName.get(row.model_item_id) ?? null : null,
  })), `${cfg.start_month}-01`, schoolId, todayInSaoPaulo());
}

// Colunas realmente usadas pelas telas (mapEntry). Buscar só estas reduz o
// tráfego e o tempo de carregamento sem alterar nenhum cálculo.
const ENTRY_COLS = 'id, data, descricao, valor, tipo, categoria, origem, school_id, origem_upload_id, tipo_original, tipo_registro, editado_manualmente, data_original, delay_rule_applied, afeta_saldo, entity_id';

export function useEntries(schoolId: string) {
  const entityId = useEntityFilter();
  return useQuery({
    queryKey: ['entries', schoolId, DATA_FETCH_VERSION, entityId],
    queryFn: async ({ signal }): Promise<FinancialEntry[]> => {
      const data = await fetchAllRows<any>('financial_entries', q =>
        applyEntityFilterShared(q.eq('school_id', schoolId), entityId).order('data'),
        1000, ENTRY_COLS, signal,
      );
      return withCashflowSource(schoolId, (await scaleSharedRows(data, entityId, schoolId)).map(mapEntry), entityId);
    },
    enabled: !!schoolId,
  });
}

/** Linhas da planilha sem a troca de fonte (usado só na prévia de ativação). */
export function useRawEntriesFromBaseDate(schoolId: string, baseDate?: string, enabled = true) {
  return useQuery({
    queryKey: ['entries', schoolId, 'raw', baseDate, DATA_FETCH_VERSION],
    queryFn: async ({ signal }): Promise<FinancialEntry[]> => {
      const data = await fetchAllRows<any>('financial_entries', q => {
        let qq = q.eq('school_id', schoolId);
        if (baseDate) qq = qq.gte('data', baseDate);
        return qq.order('data');
      }, 1000, ENTRY_COLS, signal);
      return data.map(mapEntry);
    },
    enabled: !!schoolId && enabled,
  });
}

export function useEntriesFromBaseDate(schoolId: string, baseDate?: string) {
  const entityId = useEntityFilter();
  return useQuery({
    queryKey: ['entries', schoolId, 'fromBase', baseDate, DATA_FETCH_VERSION, entityId],
    queryFn: async ({ signal }): Promise<FinancialEntry[]> => {
      // If baseDate is set, filter strictly from it. Empty result = empty result
      // (no silent fallback to all-time data — avoids mixing periods).
      const data = await fetchAllRows<any>('financial_entries', q => {
        let qq = applyEntityFilterShared(q.eq('school_id', schoolId), entityId);
        if (baseDate) qq = qq.gte('data', baseDate);
        return qq.order('data');
      }, 1000, ENTRY_COLS, signal);
      return withCashflowSource(schoolId, (await scaleSharedRows(data, entityId, schoolId)).map(mapEntry), entityId);
    },
    enabled: !!schoolId,
  });
}

export function useAddEntries() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entries: FinancialEntry[]) => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id ?? null;
      const rows = entries.map(e => {
        const isImport = !!e.origem_upload_id && e.origem !== 'manual';
        return {
          id: e.id,
          school_id: e.school_id,
          data: e.data,
          descricao: e.descricao,
          valor: e.valor,
          tipo: e.tipo,
          categoria: e.categoria,
          origem: e.origem,
          origem_upload_id: e.origem_upload_id || null,
          tipo_original: e.tipoOriginal || null,
          tipo_registro: e.tipoRegistro || 'realizado',
          editado_manualmente: e.editadoManualmente || false,
          afeta_saldo: e.afetaSaldo !== false,
          // Rastreabilidade (SSOT): toda gravação carrega origem explícita
          source_kind: isImport ? 'import' : (e.editadoManualmente ? 'manual_edit' : 'manual'),
          source_file: (e as any).sourceFile ?? null,
          imported_at: isImport ? new Date().toISOString() : null,
          created_by: userId,
        };
      });
      for (let i = 0; i < rows.length; i += 500) {
        const batch = rows.slice(i, i + 500);
        const { error } = await supabase.from('financial_entries').insert(batch);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['entries'] }),
  });
}

export function useUpdateEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; updates: Partial<FinancialEntry> }) => {
      const dbUpdates: any = {};
      if (params.updates.data !== undefined) dbUpdates.data = params.updates.data;
      if (params.updates.descricao !== undefined) dbUpdates.descricao = params.updates.descricao;
      if (params.updates.valor !== undefined) dbUpdates.valor = params.updates.valor;
      if (params.updates.tipo !== undefined) dbUpdates.tipo = params.updates.tipo;
      if (params.updates.categoria !== undefined) dbUpdates.categoria = params.updates.categoria;
      if (params.updates.editadoManualmente !== undefined) dbUpdates.editado_manualmente = params.updates.editadoManualmente;
      if (params.updates.tipoRegistro !== undefined) dbUpdates.tipo_registro = params.updates.tipoRegistro;
      if (params.updates.afetaSaldo !== undefined) dbUpdates.afeta_saldo = params.updates.afetaSaldo;
      const { error } = await supabase.from('financial_entries').update(dbUpdates).eq('id', params.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['entries'] }),
  });
}

export function useDeleteEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('financial_entries').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['entries'] }),
  });
}

// ─── Uploads ────────────────────────────────────────
export function useUploads(schoolId: string) {
  return useQuery({
    queryKey: ['uploads', schoolId],
    queryFn: async (): Promise<UploadRecord[]> => {
      const { data, error } = await supabase
        .from('upload_records')
        .select('*')
        .eq('school_id', schoolId)
        .order('uploaded_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map(u => ({
        id: u.id,
        school_id: u.school_id,
        fileName: u.file_name,
        tipo: u.tipo,
        uploadedAt: u.uploaded_at,
        recordCount: u.record_count,
      }));
    },
    enabled: !!schoolId,
  });
}

export function useAddUpload() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (upload: UploadRecord) => {
      // Reenvio com o mesmo nome NÃO apaga o envio anterior inteiro (isso apagava
      // meses passados, ex.: setembro). A substituição é feita só por data de corte
      // em FileUpload.performImport — nunca perder histórico.
      const row = {
        id: upload.id,
        school_id: upload.school_id,
        file_name: upload.fileName,
        tipo: upload.tipo,
        uploaded_at: upload.uploadedAt,
        record_count: upload.recordCount,
      };
      let { error } = await supabase.from('upload_records').insert(row);
      // Mesmo nome de arquivo já enviado antes (ex.: "cheques.xls" todo mês):
      // guarda este envio com a data/hora no nome, mantendo os dois no histórico.
      if (error?.code === '23505') {
        const stamp = new Date(upload.uploadedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        ({ error } = await supabase.from('upload_records').insert({ ...row, file_name: `${upload.fileName} (${stamp})` }));
      }
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['uploads'] });
      qc.invalidateQueries({ queryKey: ['entries'] });
    },
  });
}

export interface UploadImpact {
  total: number;
  /** Lançamentos com data anterior a hoje — não voltam com um arquivo novo só de contas em aberto. */
  past: number;
  from: string | null;
  to: string | null;
}

/** O que será apagado ao excluir um envio: quantidade, período e quantos são de dias já passados. */
export async function fetchUploadImpact(uploadId: string): Promise<UploadImpact> {
  const base = () => supabase.from('financial_entries').select('id', { count: 'exact', head: true }).eq('origem_upload_id', uploadId);
  const edge = (ascending: boolean) => supabase.from('financial_entries').select('data').eq('origem_upload_id', uploadId).order('data', { ascending }).limit(1);
  const [all, past, first, last] = await Promise.all([base(), base().lt('data', todayInSaoPaulo()), edge(true), edge(false)]);
  const err = all.error || past.error || first.error || last.error;
  if (err) throw err;
  return { total: all.count ?? 0, past: past.count ?? 0, from: first.data?.[0]?.data ?? null, to: last.data?.[0]?.data ?? null };
}

export function useUploadImpact(uploadId: string | null) {
  return useQuery({
    queryKey: ['uploadImpact', uploadId],
    queryFn: () => fetchUploadImpact(uploadId as string),
    enabled: !!uploadId,
    staleTime: 0,
  });
}

export function useDeleteUpload() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (uploadId: string) => {
      // Levanta o que vai sair ANTES de apagar, para a exclusão ficar registrada (quem, o quê, período).
      const { data: rec, error: e0 } = await supabase.from('upload_records').select('school_id, file_name, tipo').eq('id', uploadId).maybeSingle();
      if (e0) throw e0;
      const impact = await fetchUploadImpact(uploadId);
      const { data: auth } = await supabase.auth.getUser();
      const { error: e1 } = await supabase.from('financial_entries').delete().eq('origem_upload_id', uploadId);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('upload_records').delete().eq('id', uploadId);
      if (e2) throw e2;
      if (rec?.school_id) {
        const br = (d: string | null) => (d ? d.split('-').reverse().join('/') : '—');
        const { error: e3 } = await supabase.from('audit_log').insert({
          school_id: rec.school_id,
          action: 'upload_excluido',
          description: `Envio excluído por ${auth?.user?.email ?? 'usuário desconhecido'}: "${rec.file_name}" (${rec.tipo}) — ${impact.total} lançamento(s) apagado(s), de ${br(impact.from)} a ${br(impact.to)}, ${impact.past} de dias já passados`,
        });
        if (e3) console.error('Falha ao registrar a exclusão do envio:', e3);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['uploads'] });
      qc.invalidateQueries({ queryKey: ['entries'] });
      qc.invalidateQueries({ queryKey: ['auditLog'] });
    },
  });
}

// ─── Type Classifications (adaptador: Templates são a única SSOT) ─────
// A tabela `type_classifications` foi descontinuada. Este hook agora lê os
// itens do Template Financeiro atribuído à escola e adapta para o formato
// TypeClassification usado historicamente pelos consumidores.
export function useTypeClassifications(schoolId: string) {
  return useQuery({
    queryKey: ['typeClassifications', 'from-template', schoolId],
    queryFn: async (): Promise<TypeClassification[]> => {
      if (!schoolId) return [];
      const { data: school } = await supabase
        .from('schools')
        .select('financial_model_template_id' as any)
        .eq('id', schoolId)
        .maybeSingle();
      const tplId = (school as any)?.financial_model_template_id as string | null;
      if (!tplId) return [];
      const { data: items = [], error } = await supabase
        .from('financial_model_template_items' as any)
        .select('*')
        .eq('template_id', tplId);
      if (error) throw error;

      const { normalizeTipo } = await import('@/lib/classificationUtils');
      return (items as any[]).map(it => {
        const isIgnorar = it.tipo === 'ignorar';
        const impactaCaixa = isIgnorar ? false : !!it.impacta_caixa;
        const entraNoResultado = isIgnorar ? false : !!it.entra_no_resultado;
        const classificacao: TypeClassification['classificacao'] =
          isIgnorar ? 'ignorar' :
          entraNoResultado && it.tipo === 'entrada' ? 'receita' :
          entraNoResultado && it.tipo === 'saida' ? 'despesa' :
          impactaCaixa ? 'operacao' : 'ignorar';
        const operacaoSinal: TypeClassification['operacaoSinal'] =
          it.tipo === 'saida' ? 'subtrair' : 'somar';
        return {
          id: it.id,
          school_id: schoolId,
          tipoValor: normalizeTipo(it.name),
          entraNoResultado,
          impactaCaixa,
          classificacao,
          operacaoSinal,
          label: it.name,
        };
      });
    },
    enabled: !!schoolId,
  });
}

// No-op para compatibilidade — edições devem ser feitas nos Templates.
export function useSaveTypeClassification() {
  return useMutation({
    mutationFn: async (_tc: TypeClassification) => {
      return;
    },
  });
}


// ─── Payment Delay Rules ────────────────────────────
export function usePaymentDelayRules(schoolId: string) {
  return useQuery({
    queryKey: ['paymentDelayRules', schoolId],
    queryFn: async (): Promise<PaymentDelayRule[]> => {
      const { data, error } = await supabase
        .from('payment_delay_rules')
        .select('*')
        .eq('school_id', schoolId);
      if (error) throw error;
      return (data ?? []).map(r => ({
        id: r.id,
        school_id: r.school_id,
        formaCobranca: r.forma_cobranca,
        prazo: r.prazo,
        weekendPolicy: ((r as any).weekend_policy ?? 'proximo') as 'anterior' | 'proximo' | 'manter',
      }));
    },
    enabled: !!schoolId,
  });
}

export function useSavePaymentDelayRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rule: PaymentDelayRule) => {
      const { error } = await supabase.from('payment_delay_rules').upsert({
        id: rule.id,
        school_id: rule.school_id,
        forma_cobranca: rule.formaCobranca,
        prazo: rule.prazo,
        weekend_policy: rule.weekendPolicy ?? 'proximo',
      } as any, { onConflict: 'school_id,forma_cobranca' });
      if (error) throw error;
    },

    onSuccess: () => qc.invalidateQueries({ queryKey: ['paymentDelayRules'] }),
  });
}

// ─── Exclusion Rules ────────────────────────────────
export function useExclusionRules(schoolId: string) {
  return useQuery({
    queryKey: ['exclusionRules', schoolId],
    queryFn: async (): Promise<ExclusionRule[]> => {
      const { data, error } = await supabase
        .from('exclusion_rules')
        .select('*')
        .eq('school_id', schoolId);
      if (error) throw error;
      return (data ?? []).map(r => ({
        id: r.id,
        school_id: r.school_id,
        tipo: r.tipo as 'receita' | 'despesa',
        campo: r.campo as 'descricao' | 'categoria',
        operador: r.operador as 'contem' | 'igual',
        valor: r.valor,
        acao: r.acao as 'ignorar' | 'recategorizar',
        novaCategoria: r.nova_categoria ?? undefined,
      }));
    },
    enabled: !!schoolId,
  });
}

export function useAddExclusionRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rule: ExclusionRule) => {
      const { error } = await supabase.from('exclusion_rules').insert({
        id: rule.id,
        school_id: rule.school_id,
        tipo: rule.tipo,
        campo: rule.campo,
        operador: rule.operador,
        valor: rule.valor,
        acao: rule.acao,
        nova_categoria: rule.novaCategoria || null,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exclusionRules'] }),
  });
}

export function useDeleteExclusionRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('exclusion_rules').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exclusionRules'] }),
  });
}

// ─── Audit Log ──────────────────────────────────────
export function useAuditLog(schoolId: string) {
  return useQuery({
    queryKey: ['auditLog', schoolId],
    queryFn: async (): Promise<AuditLogEntry[]> => {
      const { data, error } = await supabase
        .from('audit_log')
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map(a => ({
        id: a.id,
        school_id: a.school_id,
        timestamp: a.created_at,
        action: a.action as AuditLogEntry['action'],
        description: a.description,
      }));
    },
    enabled: !!schoolId,
  });
}

export function useAddAuditLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entry: { school_id: string; action: string; description: string }) => {
      const { error } = await supabase.from('audit_log').insert({
        school_id: entry.school_id,
        action: entry.action,
        description: entry.description,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['auditLog'] }),
  });
}

// ─── Fluxo Tipos (derived from entries + histórico financeiro) ──────
export function useFluxoTipos(schoolId: string) {
  return useQuery({
    queryKey: ['fluxoTipos', schoolId, DATA_FETCH_VERSION],
    queryFn: async (): Promise<string[]> => {
      const [entries, hist] = await Promise.all([
        fetchAllRows<any>('financial_entries', q =>
          q.eq('school_id', schoolId).eq('origem', 'fluxo'), 1000, 'tipo, tipo_original'),
        fetchAllRows<any>('historical_monthly', q =>
          q.eq('school_id', schoolId), 1000, 'tipo_valor'),
      ]);
      const { normalizeTipo } = await import('@/lib/classificationUtils');
      const map = new Map<string, string>();
      const add = (raw: string | null | undefined) => {
        if (!raw) return;
        const key = normalizeTipo(String(raw));
        if (!key) return;
        if (!map.has(key)) map.set(key, key);
      };
      entries.forEach(e => { add(e.tipo_original); add(e.tipo); });
      hist.forEach((r: any) => add(r.tipo_valor));
      return Array.from(map.values()).sort();
    },
    enabled: !!schoolId,
  });
}

// ─── Available months (derived from entries + histórico financeiro) ────────
export function useAvailableMonths(schoolId: string) {
  return useQuery({
    queryKey: ['availableMonths', schoolId, DATA_FETCH_VERSION],
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await (supabase as any).rpc('get_available_financial_months', {
        _school_id: schoolId,
      });
      if (error) throw error;
      return (data ?? []).map((row: { month: string }) => row.month).filter(Boolean).sort();
    },
    enabled: !!schoolId,
  });
}
