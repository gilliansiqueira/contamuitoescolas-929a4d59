import { useSearchParams } from 'react-router-dom';
import { CardPendingList } from './CardPendingList';
import { supabase } from '@/integrations/supabase/client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Check, Ban, Undo2, History, MessageSquare, ArrowLeftRight, PiggyBank, Pencil, Layers, Split, Plus, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useSetReconStatus, useSetTransferPair, useSetMovementKind, useUpdateTxText, useSetSplits, fetchReconHistory, autoPairTransfers, useInvalidateBank, useOwnTransferNames, useSchoolModelItems, useSetModelItem, useSetSplitModelItem } from '@/hooks/useBankPilot';
import { runningBalances, suggestTransferPairs, isAutoInvest, isOperacao, isOwnTransfer, suggestOwnName, detectOwnTransfer, displayDesc, type BankAccount, type BankTx, type ReconStatus, type SplitCategoria } from '@/lib/bankStatements/bankCashflowEngine';
import { fmtBRL, fmtDate, fmtDateTime, StatusBadge, STATUS_LABEL } from './shared';
import { useJustificationReasons, useSetJustification, useCloseReconDay, useReconDayClosures, needsJustification, JUSTIFICATION_START, type MissingJustification } from '@/hooks/useReconJustification';
import { Tag, CalendarCheck } from 'lucide-react';
import { resolveTipoMeta } from '@/lib/tipoMeta';
import { Download, FileClock } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSchoolFeature, useDataSource } from '@/hooks/useBankPilot';
import { exportPendenciasXlsx } from '@/lib/bankStatements/exportPendencias';
import { useCardCoverage } from '@/hooks/useCardCoverage';
import { CardDepositCards } from './CardDepositCards';
import { cardState, cardBadge, pendingSummary, blocksWholeReconcile } from '@/lib/cardDeposit';
import { useAuth } from '@/hooks/useAuth';
import { exportMovementsXlsx, type MovementExportRow, type AccountSummaryRow } from '@/lib/bankStatements/exportMovements';

export interface TableFocus { importId: string; from: string; to: string; nonce: number }
interface Props { schoolId: string; accounts: BankAccount[]; txs: BankTx[]; defaultFrom: string; defaultTo: string; focus?: TableFocus | null }

export function BankTransactionsTable({ schoolId, accounts, txs, defaultFrom, defaultTo, focus }: Props) {
  const [viewParams, setViewParams] = useSearchParams();
  const cardsView = viewParams.get('movView') === 'cards';
  const [accountId, setAccountId] = useState<string>('all');
  const [status, setStatus] = useState<'all' | 'sem_justificativa' | ReconStatus>('all');
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  useEffect(() => { setFrom(defaultFrom); setTo(defaultTo); }, [defaultFrom, defaultTo]);
  const lastTx = useMemo(() => txs.reduce((m, t) => (t.data > m ? t.data : m), ''), [txs]);
  const [search, setSearch] = useState('');
  const [minValor, setMinValor] = useState('');
  const [maxValor, setMaxValor] = useState('');
  const [tipoFilter, setTipoFilter] = useState<'all' | 'entrada' | 'saida'>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [noteTx, setNoteTx] = useState<BankTx | null>(null);
  const [delTx, setDelTx] = useState<BankTx | null>(null);
  const [delReason, setDelReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [history, setHistory] = useState<{ tx: BankTx; rows: Awaited<ReturnType<typeof fetchReconHistory>> } | null>(null);
  const [showPairs, setShowPairs] = useState(false);
  const [showAuto, setShowAuto] = useState(true);
  const [onlyNibo, setOnlyNibo] = useState(false);
  const qcNibo = useQueryClient();
  const { data: niboEnabled = false } = useSchoolFeature(schoolId, 'nibo_pendente');
  const { data: niboSet = new Set<string>() } = useQuery({
    queryKey: ['niboPending', schoolId], enabled: niboEnabled,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('bank_tx_nibo_pending').select('transaction_id').eq('school_id', schoolId);
      if (error) throw error;
      return new Set<string>((data ?? []).map((r: any) => r.transaction_id));
    },
  });
  const toggleNibo = async (ids: string[], on: boolean) => {
    const t = (supabase as any).from('bank_tx_nibo_pending');
    const { error } = on ? await t.upsert(ids.map(id => ({ transaction_id: id, school_id: schoolId })), { onConflict: 'transaction_id' }) : await t.delete().in('transaction_id', ids);
    if (error) { toast.error(error.message); return; }
    toast.success(on ? 'Marcado: falta conciliar no Nibo' : 'Conciliado no Nibo');
    qcNibo.invalidateQueries({ queryKey: ['niboPending', schoolId] });
  };
  const [onlyClientNote, setOnlyClientNote] = useState(false);
  const { data: clientNoteMap = new Map<string, { categoria_texto: string; observacao: string | null; user_email: string | null; updated_at: string }>() } = useQuery({
    queryKey: ['bankTxClientNotes', schoolId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('bank_tx_client_notes').select('bank_transaction_id,categoria_texto,observacao,user_email,updated_at').eq('school_id', schoolId);
      if (error) throw error;
      return new Map<string, any>((data ?? []).map((r: any) => [r.bank_transaction_id, r]));
    },
  });
  const [importFilter, setImportFilter] = useState<string | null>(null);
  useEffect(() => { if (focus) { setImportFilter(focus.importId); setCat('auto'); setAccountId('all'); setFrom(focus.from); setTo(focus.to); } }, [focus?.nonce]);
  const [cat, setCat] = useState<'all' | 'mov' | 'receita' | 'despesa' | 'operacao' | 'transf' | 'auto' | 'aclassificar' | 'ignorar' | 'dividido'>('all');
  const financialFilter = cat === 'receita' || cat === 'despesa';
  const [descTx, setDescTx] = useState<BankTx | null>(null);
  const [descText, setDescText] = useState('');
  const updText = useUpdateTxText(schoolId);
  const { data: dataSource } = useDataSource(schoolId);
  const startMonth = dataSource?.start_month ? `${dataSource.start_month.slice(0, 7)}-01` : null;
  const catOf = (t: BankTx) => isAutoInvest(t) ? 'auto' : isOwnTransfer(t) ? 'transf' : t.splits?.length ? 'dividido' : t.movement_kind === 'ignorar' ? 'ignorar' : isOperacao(t) ? 'operacao' : 'mov';
  const CAT_LABEL: Record<SplitCategoria, string> = { normal: 'Entrada/Saída', operacao: 'Operação', ignorar: 'Ignorar' };
  const setSplitsM = useSetSplits(schoolId);
  const [splitTx, setSplitTx] = useState<BankTx | null>(null);
  const [parts, setParts] = useState<{ valor: string; categoria: SplitCategoria; descricao: string; note: string }[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [cardOpen, setCardOpen] = useState<Set<string>>(new Set());
  const { isAdmin } = useAuth() as any;
  const { data: cardCov = new Map() } = useCardCoverage(schoolId, !!isAdmin);
  const parseBR = (v: string) => { const n = Number(v.replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
  const toBR = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const openSplit = (t: BankTx) => {
    setSplitTx(t);
    setParts(t.splits?.length
      ? t.splits.map(x => ({ valor: toBR(Number(x.valor)), categoria: x.categoria, descricao: x.descricao ?? '', note: x.note ?? '' }))
      : [{ valor: toBR(Number(t.valor)), categoria: 'normal', descricao: '', note: '' }, { valor: '0,00', categoria: 'ignorar', descricao: '', note: '' }]);
  };
  const partsSum = parts.reduce((a, p) => a + parseBR(p.valor), 0);
  const diff = splitTx ? Math.round((Number(splitTx.valor) - partsSum) * 100) / 100 : 0;
  const saveSplit = async (clear = false) => {
    if (!splitTx) return;
    try {
      await setSplitsM.mutateAsync({ txId: splitTx.id, parts: clear ? [] : parts.map(p => ({ valor: parseBR(p.valor), categoria: p.categoria, descricao: p.descricao, note: p.note })) });
      if (!clear) {
        // Parte de Operação com nome igual a um item do modelo já recebe a subcategoria.
        const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
        const { data: created } = await supabase.from('bank_transaction_splits').select('id, categoria, descricao, model_item_id').eq('transaction_id', splitTx.id);
        for (const sp of created ?? []) {
          if (sp.categoria !== 'operacao' || sp.model_item_id || !sp.descricao) continue;
          const it = operationItemsFor(splitTx.tipo).find(i => norm(i.name) === norm(sp.descricao));
          if (it) await setSplitItem.mutateAsync({ splitId: sp.id, itemId: it.id });
        }
      }
      toast.success(clear ? 'Divisão desfeita' : 'Lançamento dividido'); setSplitTx(null);
    } catch (e: any) { toast.error(e.message ?? 'Erro ao dividir'); }
  };
  const saveText = async (id: string, patch: { descricao_editada?: string | null; recon_note?: string | null }) => {
    try { await updText.mutateAsync({ id, ...patch }); toast.success('Salvo'); } catch (e: any) { toast.error(e.message ?? 'Erro ao salvar'); }
  };
  const KIND_LABEL: Record<string, string> = { normal: 'Entrada/Saída', operacao: 'Operação', ignorar: 'Ignorar', transferencia: 'Transferência entre contas', auto_aplicacao: 'Aplicação automática', auto_resgate: 'Resgate automático' };
  /** Muda a categoria e oferece "Desfazer" restaurando o valor anterior de cada linha. */
  const setCategory = async (ids: string[], kind: string) => {
    if (!ids.length) return;
    const prev = new Map<string, string>();
    for (const id of ids) prev.set(id, txs.find(x => x.id === id)?.movement_kind ?? 'normal');
    try {
      await setKind.mutateAsync({ ids, kind: kind as any });
      setSelected(new Set());
      if (kind === 'transferencia') {
        try { const np = await autoPairTransfers(schoolId); invalidateBank(); if (np) toast.info(`${np} transferência(s) pareadas com a outra ponta`); } catch { /* opcional */ }
        const first = txs.find(x => x.id === ids[0]);
        if (first && !detectOwnTransfer(first.descricao, ownNames.map(n => n.padrao))) setRememberName(suggestOwnName(first.descricao));
      }
      if (kind === 'normal' || kind === 'operacao' || kind === 'ignorar') {
        const pairIds = [...new Set(ids.map(id => txs.find(x => x.id === id)?.transfer_pair_id).filter(Boolean))] as string[];
        if (pairIds.length) { const pids = txs.filter(x => x.transfer_pair_id && pairIds.includes(x.transfer_pair_id)).map(x => x.id); await setPair.mutateAsync({ ids: pids, pairId: null }); }
      }
      toast.success(`${ids.length} lançamento(s): ${KIND_LABEL[kind] ?? kind}`, {
        duration: 8000,
        action: { label: 'Desfazer', onClick: async () => {
          const groups = new Map<string, string[]>();
          for (const [id, k] of prev) groups.set(k, [...(groups.get(k) ?? []), id]);
          try { for (const [k, gids] of groups) await setKind.mutateAsync({ ids: gids, kind: k as any }); toast.success('Alteração desfeita'); } catch (e: any) { toast.error(e.message ?? 'Erro ao desfazer'); }
        } },
      });
    } catch (e: any) { toast.error(e.message ?? 'Erro'); }
  };
  const setKind = useSetMovementKind(schoolId);
  const { data: modelItems = [] } = useSchoolModelItems(schoolId);
  const setItem = useSetModelItem(schoolId);
  const setSplitItem = useSetSplitModelItem(schoolId);
  const itemName = useMemo(() => new Map(modelItems.map(i => [i.id, i.name])), [modelItems]);
  // Mesma regra do tipo financeiro do modelo; o sentido do extrato não define Receita/Despesa.
  const financialClass = (itemId?: string | null) => {
    const item = modelItems.find(i => i.id === itemId);
    return item && (item.tipo === 'entrada' || item.tipo === 'saida' || item.tipo === 'ignorar')
      ? resolveTipoMeta(item.name, [], [{ ...item, tipo: item.tipo }]).classificacao : null;
  };
  const visibleParts = (t: BankTx) => t.splits?.filter(sp => sp.categoria === 'normal' && financialClass(sp.model_item_id) === cat) ?? [];
  const matchesFinancial = (t: BankTx) => {
    if (isAutoInvest(t) || isOwnTransfer(t) || t.movement_kind === 'ignorar' || isOperacao(t)) return false;
    return t.splits?.length ? visibleParts(t).length > 0 : financialClass(t.model_item_id) === cat;
  };
  const itemsFor = (tipo: string) => modelItems.filter(i => i.tipo === tipo);
  const operationItemsFor = (tipo: string) => itemsFor(tipo).filter(i => !['receita', 'despesa'].includes(i.name.trim().toLowerCase()));
  /** Neutros no consolidado não precisam de tipo financeiro. */
  const needsItem = (t: BankTx) => !isAutoInvest(t) && !t.transfer_pair_id && t.movement_kind !== 'ignorar';
  const unclassified = (t: BankTx) => needsItem(t) && (t.splits?.length ? t.splits.some(sp => sp.categoria !== 'ignorar' && !sp.model_item_id) : !t.model_item_id);
  const operationPending = txs.filter(t => t.movement_kind === 'operacao' && !t.model_item_id).length;
  const transferPending = txs.filter(t => t.movement_kind === 'transferencia' && !t.transfer_pair_id && !t.transfer_pair_waived && (!startMonth || t.data >= startMonth)).length;
  const opSemSub = (t: BankTx) => t.splits?.length ? t.splits.some(sp => sp.categoria === 'operacao' && !sp.model_item_id) : (t.movement_kind === 'operacao' && !t.model_item_id && !t.transfer_pair_id);
  const splitPending = txs.filter(t => t.splits?.some(sp => sp.categoria === 'operacao' && !sp.model_item_id)).length;
  const applyItem = async (ids: string[], itemId: string | null) => {
    if (!ids.length) return;
    try { await setItem.mutateAsync({ ids, itemId }); toast.success(`${ids.length} lançamento(s): ${itemId ? itemName.get(itemId) : 'A classificar'}`); setSelected(new Set()); }
    catch (e: any) { toast.error(e.message ?? 'Erro ao classificar'); }
  };
  const invalidateBank = useInvalidateBank(schoolId);
  const { data: ownNames = [] } = useOwnTransferNames(schoolId);
  const [rememberName, setRememberName] = useState<string | null>(null);
  const saveOwnName = async () => {
    const v = (rememberName ?? '').trim().toLowerCase();
    if (v.length < 3) return toast.error('Use pelo menos 3 letras');
    const { error } = await (supabase as any).from('bank_own_transfer_names').insert({ school_id: schoolId, padrao: v });
    if (error && !String(error.message).includes('duplicate')) return toast.error(error.message);
    toast.success(`"${v}" será reconhecido nos próximos extratos`); setRememberName(null); invalidateBank();
  };
  const setRecon = useSetReconStatus(schoolId);
  const { data: reasons = [] } = useJustificationReasons();
  const reasonName = useMemo(() => new Map(reasons.map(r => [r.id, r.nome])), [reasons]);
  const setJust = useSetJustification(schoolId);
  const closeDay = useCloseReconDay(schoolId);
  const { data: closures = [] } = useReconDayClosures(schoolId);
  const [justIds, setJustIds] = useState<string[] | null>(null);
  const [justReason, setJustReason] = useState('');
  const [justNote, setJustNote] = useState('');
  const [missing, setMissing] = useState<MissingJustification[] | null>(null);
  const today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const closeTarget = to > today ? today : to;
  const lastClosure = closures.find(c => c.dia === closeTarget);
  const openJustify = (ids: string[]) => {
    const list = ids.map(id => txs.find(t => t.id === id)).filter((t): t is BankTx => !!t && t.recon_status === 'pendente');
    if (!list.length) return toast.error('Selecione lançamentos pendentes');
    setJustIds(list.map(t => t.id)); setJustReason(list.length === 1 ? list[0].justification_reason_id ?? '' : ''); setJustNote(list.length === 1 ? list[0].justification_note ?? '' : '');
  };
  const saveJustify = async () => {
    if (!justIds || !justReason) return toast.error('Escolha um motivo');
    try { await setJust.mutateAsync({ ids: justIds, reasonId: justReason, note: justNote }); toast.success(`${justIds.length} lançamento(s) justificado(s)`); setJustIds(null); setSelected(new Set()); }
    catch (e: any) { toast.error(e.message ?? 'Erro ao justificar'); }
  };
  const runCloseDay = async () => {
    const semSub = txs.filter(t => t.data <= closeTarget && opSemSub(t));
    if (semSub.length) {
      toast.error(`Escolha a subcategoria de ${semSub.length} operação(ões) antes de finalizar o dia: ${semSub.slice(0, 5).map(t => `${fmtDate(t.data)} ${fmtBRL(Number(t.valor))}`).join('; ')}${semSub.length > 5 ? '…' : ''}`, { duration: 10000 });
      return;
    }
    try {
      const miss = await closeDay.mutateAsync(closeTarget);
      if (miss.length) { setMissing(miss); return; }
      toast.success(`Conciliação de ${fmtDate(closeTarget)} finalizada`);
    } catch (e: any) { toast.error(e.message ?? 'Erro ao finalizar'); }
  };
  const pendSum = useMemo(() => pendingSummary(txs as any, cardCov, closeTarget), [txs, cardCov, closeTarget]);
  const hasCardPend = pendSum.cartoes.n > 0 || pendSum.semPlanilha.n > 0;
  const semJust = pendSum.bloqueios.lancamentos + pendSum.bloqueios.cartoes + pendSum.bloqueios.planilhas;
  const setPair = useSetTransferPair(schoolId);

  const accName = useMemo(() => new Map(accounts.map(a => [a.id, a.nome])), [accounts]);
  const balances = useMemo(() => runningBalances(accounts, txs, accountId), [accounts, txs, accountId]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const parseV = (v: string) => { const c = v.replace(/R\$|\s/g, '').replace(/\./g, '').replace(',', '.'); if (!c) return null; const n = Number(c); return Number.isFinite(n) ? n : null; };
    const vMin = parseV(minValor), vMax = parseV(maxValor);
    const inRange = (t: BankTx) => { const v = Math.abs(Number(t.valor)); return (vMin == null || v >= vMin - 0.005) && (vMax == null || v <= vMax + 0.005); };
    return txs
       .filter(t => inRange(t) && (tipoFilter === 'all' || t.tipo === tipoFilter) && (accountId === 'all' || t.account_id === accountId) && t.data >= from && t.data <= to && (status === 'all' || (status === 'sem_justificativa' ? t.recon_status === 'pendente' && !t.justification_reason_id && needsJustification(t) : t.recon_status === status)) && (!q || displayDesc(t).toLowerCase().includes(q) || t.descricao.toLowerCase().includes(q)) && (showAuto || cat === 'auto' || !isAutoInvest(t)) && (cat === 'all' || (cat === 'aclassificar' ? unclassified(t) : cat === 'receita' || cat === 'despesa' ? matchesFinancial(t) : catOf(t) === cat || (cat === 'ignorar' && !!t.splits?.some(sp => sp.categoria === 'ignorar')))) && (!importFilter || t.import_id === importFilter) && (!onlyNibo || niboSet.has(t.id)) && (!onlyClientNote || clientNoteMap.has(t.id)))
      .sort((a, b) => a.data.localeCompare(b.data) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
   }, [txs, accountId, from, to, status, search, showAuto, cat, importFilter, modelItems, onlyNibo, niboSet, onlyClientNote, clientNoteMap, minValor, maxValor, tipoFilter]);

  const exportPendencias = () => {
    const pendRows = rows.filter(t => t.recon_status === 'pendente');
    if (!pendRows.length) { toast.error('Nenhuma pendência no filtro atual'); return; }
    const conta = accountId === 'all' ? 'Todas as contas' : accName.get(accountId) ?? '';
    exportPendenciasXlsx(`Pendencias_${conta.replace(/[^\w-]+/g, '_')}_${fmtDate(from).replace(/\//g, '-')}_a_${fmtDate(to).replace(/\//g, '-')}.xlsx`,
      `Pendências para retorno do cliente · ${conta} · ${fmtDate(from)} a ${fmtDate(to)}`,
      pendRows.map(t => ({ data: t.data, conta: accName.get(t.account_id) ?? '', descricao: displayDesc(t), tipo: t.tipo === 'entrada' ? 'Entrada' : 'Saída', valor: Math.abs(Number(t.valor)),
        motivo: t.justification_reason_id ? reasonName.get(t.justification_reason_id) ?? '' : '', observacao: t.justification_note ?? '' })));
  };

  const tipoLabel = (t: BankTx, itemId: string | null | undefined, categoria?: string) => {
    if (isAutoInvest(t)) return 'Aplicação automática';
    if (categoria === 'ignorar' || (!categoria && t.movement_kind === 'ignorar')) return 'Ignorar';
    if (isOwnTransfer(t) || t.transfer_pair_id) return 'Transferência';
    if (categoria === 'operacao' || (!categoria && isOperacao(t))) return 'Operação';
    const c = financialClass(itemId);
    return c === 'receita' ? 'Receita' : c === 'despesa' ? 'Despesa' : c === 'operacao' ? 'Operação' : c === 'ignorar' ? 'Ignorar' : 'A classificar';
  };
  const exportExcel = () => {
    const out: MovementExportRow[] = [];
    for (const t of rows) {
      const base = { data: t.data, conta: accName.get(t.account_id) ?? '', status: STATUS_LABEL[t.recon_status] ?? t.recon_status,
        justificativa: [t.justification_reason_id ? reasonName.get(t.justification_reason_id) : '', t.justification_note ?? ''].filter(Boolean).join(' — ') };
      const parts = financialFilter && t.splits?.length ? visibleParts(t) : t.splits ?? [];
      if (parts.length) {
        parts.forEach((sp, i) => {
          const v = Math.abs(Number(sp.valor));
          out.push({ ...base, descricao: `${displayDesc(t)}${sp.descricao ? ` · ${sp.descricao}` : ''}`, categoria: itemName.get(sp.model_item_id ?? '') ?? '', tipo: tipoLabel(t, sp.model_item_id, sp.categoria),
            entrada: t.tipo === 'entrada' ? v : 0, saida: t.tipo === 'saida' ? v : 0, saldo: i === parts.length - 1 ? balances.get(t.id) ?? null : null });
        });
      } else {
        const v = Number(t.valor);
        out.push({ ...base, descricao: displayDesc(t), categoria: itemName.get(t.model_item_id ?? '') ?? '', tipo: tipoLabel(t, t.model_item_id),
          entrada: t.tipo === 'entrada' ? v : 0, saida: t.tipo === 'saida' ? v : 0, saldo: balances.get(t.id) ?? null });
      }
    }
    const accs = accounts.filter(a => accountId === 'all' || a.id === accountId);
    const summary: AccountSummaryRow[] = accs.map(a => {
      const own = txs.filter(t => t.account_id === a.id && t.data >= from && t.data <= to)
        .sort((x, y) => x.data.localeCompare(y.data) || x.created_at.localeCompare(y.created_at) || x.id.localeCompare(y.id));
      const bal = runningBalances(accounts, txs, a.id);
      const entradas = own.filter(t => t.tipo === 'entrada').reduce((s, t) => s + Number(t.valor), 0);
      const saidas = own.filter(t => t.tipo === 'saida').reduce((s, t) => s + Number(t.valor), 0);
      const last = own[own.length - 1];
      const saldoFinal = last ? bal.get(last.id) ?? 0 : 0;
      return { conta: a.nome, saldoInicial: Math.round((saldoFinal - entradas + saidas) * 100) / 100, entradas, saidas, saldoFinal };
    }).filter(s => s.entradas || s.saidas || s.saldoFinal);
    const conta = accountId === 'all' ? 'Todas' : (accName.get(accountId) ?? 'Conta');
    exportMovementsXlsx(`Movimentacoes_${conta.replace(/[^\w-]+/g, '_')}_${fmtDate(from).replace(/\//g, '-')}_a_${fmtDate(to).replace(/\//g, '-')}.xlsx`, out, summary);
  };
   useEffect(() => {
     const visible = new Set(rows.map(r => r.id));
     setSelected(current => [...current].some(id => !visible.has(id)) ? new Set([...current].filter(id => visible.has(id))) : current);
   }, [rows]);
  const autoCount = txs.filter(t => isAutoInvest(t) && (accountId === 'all' || t.account_id === accountId) && t.data >= from && t.data <= to).length;

  const pend = rows.filter(r => r.recon_status === 'pendente');
   const displayedValue = (r: BankTx) => financialFilter && r.splits?.length ? visibleParts(r).reduce((sum, sp) => sum + Number(sp.valor), 0) : Number(r.valor);
   const pendValor = pend.reduce((s, r) => s + displayedValue(r), 0);
  const conc = rows.filter(r => r.recon_status === 'conciliado');
   const concValor = conc.reduce((s, r) => s + displayedValue(r), 0);
  /** Conferência de soma pelo sentido do extrato (não é classificação financeira). */
   const ignoredPart = (r: BankTx) => cat === 'ignorar' && r.splits?.length ? r.splits.filter(sp => sp.categoria === 'ignorar').reduce((s, sp) => s + Math.abs(Number(sp.valor)), 0) : Math.abs(displayedValue(r));
  const cross = (list: BankTx[]) => { let e = 0, s2 = 0, ne = 0, ns = 0; for (const r of list) { const v = ignoredPart(r); if (r.tipo === 'entrada') { e += v; ne++; } else { s2 += v; ns++; } } return { e, s: s2, ne, ns, diff: Math.round((e - s2) * 100) / 100 }; };
  const CrossLine = ({ c }: { c: ReturnType<typeof cross> }) => <span className="inline-flex flex-wrap items-center gap-x-2"><span className="text-success">Entradas {fmtBRL(c.e)} ({c.ne})</span>·<span className="text-destructive">Saídas {fmtBRL(c.s)} ({c.ns})</span>·{c.diff === 0 ? <span className="font-semibold text-success">Diferença R$ 0,00 ✓ batem</span> : <span className="font-semibold text-warning">Diferença {fmtBRL(Math.abs(c.diff))} · sobra em {c.diff > 0 ? 'entradas' : 'saídas'}</span>}</span>;

  /** Totais da seleção atual — mesmo conjunto usado pelas ações em lote ([...selected]). */
   const selRows = useMemo(() => rows.filter(t => selected.has(t.id)), [selected, rows]);
  const selByStatus = useMemo(() => {
    const map: Record<ReconStatus, { n: number; valor: number }> = { pendente: { n: 0, valor: 0 }, conciliado: { n: 0, valor: 0 }, nao_se_aplica: { n: 0, valor: 0 } };
    for (const r of selRows) { const b = map[r.recon_status]; b.n += 1; b.valor += displayedValue(r); }
    return map;
   }, [selRows, cat, modelItems]);
  const pairs = useMemo(() => suggestTransferPairs(txs.filter(t => t.data >= from && t.data <= to)), [txs, from, to]);

  const apply = async (ids: string[], st: ReconStatus, note?: string | null) => {
    if (!ids.length) return;
    if (st === 'conciliado') {
      const comCartao = ids.filter(id => blocksWholeReconcile(cardCov.get(id), txs.find(t => t.id === id)?.data));
      if (comCartao.length) { toast.error(`${comCartao.length} depósito(s) de cartão têm cartões em aberto: dê baixa cartão por cartão (clique em "Cartões" na linha).`, { duration: 8000 }); setCardOpen(s => new Set([...s, ...comCartao])); return; }
      const semSub = txs.filter(t => ids.includes(t.id) && opSemSub(t));
      if (semSub.length) { toast.error(`Escolha a subcategoria da operação antes de conciliar (${semSub.length} lançamento(s)).`); return; }
    }
    try {
      await setRecon.mutateAsync({ ids, status: st, note });
      toast.success(`${ids.length} lançamento(s): ${STATUS_LABEL[st]}`);
      setSelected(new Set());
    } catch (e: any) { toast.error(e.message ?? 'Erro ao atualizar'); }
  };

  const toggleAll = () => setSelected(selected.size === rows.length ? new Set() : new Set(rows.map(r => r.id)));

  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [tableWidth, setTableWidth] = useState(0);
  useEffect(() => {
    const el = tableRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setTableWidth(el.scrollWidth));
    ro.observe(el); setTableWidth(el.scrollWidth);
    return () => ro.disconnect();
  }, []);

  const openHistory = async (tx: BankTx) => {
    try { setHistory({ tx, rows: await fetchReconHistory(tx.id) }); } catch { toast.error('Erro ao carregar histórico'); }
  };

  return (
    <div className="space-y-3">
      {isAdmin && <div className="flex gap-2"><Button variant={cardsView ? 'outline' : 'default'} onClick={() => setViewParams(p => { p.delete('movView'); return p; })}>Movimentações do banco</Button><Button variant={cardsView ? 'default' : 'outline'} onClick={() => setViewParams(p => { p.set('movView','cards'); return p; })}>Cartões a baixar ({[...new Map([...cardCov.values()].filter(c=>c.group_id).map(c=>[c.group_id,c.cards_open])).values()].reduce((s,n)=>s+n,0)})</Button></div>}
      {cardsView && isAdmin && <CardPendingList schoolId={schoolId} until={to} from={from} accountId={accountId} />}
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-3">
        <div className="w-48"><label className="text-xs text-muted-foreground">Conta</label>
          <Select value={accountId} onValueChange={setAccountId}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todas (consolidado)</SelectItem>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="w-40"><label className="text-xs text-muted-foreground">Situação</label>
          <Select value={status} onValueChange={v => setStatus(v as any)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todas</SelectItem><SelectItem value="pendente">Só pendentes</SelectItem><SelectItem value="sem_justificativa">Pendentes sem justificativa</SelectItem><SelectItem value="conciliado">Conciliados</SelectItem></SelectContent>
          </Select>
        </div>
        <div className="w-36"><label className="text-xs text-muted-foreground">Tipo</label>
          <Select value={tipoFilter} onValueChange={v => { setSelected(new Set()); setTipoFilter(v as typeof tipoFilter); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="entrada">Entradas (receitas)</SelectItem><SelectItem value="saida">Saídas (despesas)</SelectItem></SelectContent>
          </Select>
        </div>
        <div className="w-44"><label className="text-xs text-muted-foreground">Categoria</label>
          <Select value={cat} onValueChange={v => { setSelected(new Set()); setCat(v as typeof cat); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
             <SelectContent><SelectItem value="all">Todas</SelectItem><SelectItem value="receita">Receitas</SelectItem><SelectItem value="despesa">Despesas</SelectItem><SelectItem value="mov">Entrada / Saída (juntas)</SelectItem><SelectItem value="operacao">Operações</SelectItem><SelectItem value="ignorar">Ignorados</SelectItem><SelectItem value="dividido">Divididos</SelectItem><SelectItem value="transf">Transferências internas</SelectItem><SelectItem value="auto">Aplicação automática</SelectItem><SelectItem value="aclassificar">Tipo financeiro: A classificar</SelectItem></SelectContent>
          </Select>
        </div>
        <div><label className="text-xs text-muted-foreground">De</label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div><label className="text-xs text-muted-foreground">Até</label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
        <div className="min-w-40 flex-1"><label className="text-xs text-muted-foreground">Buscar descrição</label><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ex.: PIX, tarifa…" /></div>
        <div className="w-28"><label className="text-xs text-muted-foreground">Valor de</label><Input inputMode="decimal" value={minValor} onChange={e => setMinValor(e.target.value)} placeholder="0,00" /></div>
        <div className="w-28"><label className="text-xs text-muted-foreground">Valor até</label><Input inputMode="decimal" value={maxValor} onChange={e => setMaxValor(e.target.value)} placeholder="0,00" /></div>
        {(minValor || maxValor) && <Button variant="ghost" size="sm" className="self-end" onClick={() => { setMinValor(''); setMaxValor(''); }} aria-label="Limpar filtro de valor">✕</Button>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {rows.length} lançamentos · <span className="font-semibold text-success">Conciliados {conc.length} ({fmtBRL(concValor)})</span> · <span className="font-semibold text-warning">Pendentes {pend.length} ({fmtBRL(pendValor)})</span> · <CrossLine c={cross(rows)} />
        </p>
        <div className="flex flex-wrap gap-2">
          {clientNoteMap.size > 0 && <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><Checkbox checked={onlyClientNote} onCheckedChange={v => setOnlyClientNote(!!v)} />Com resposta do cliente ({clientNoteMap.size})</label>}
          {niboEnabled && <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><Checkbox checked={onlyNibo} onCheckedChange={v => setOnlyNibo(!!v)} />Só falta no Nibo ({niboSet.size})</label>}
          {autoCount > 0 && <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><Checkbox checked={!showAuto} onCheckedChange={v => setShowAuto(!v)} />Esconder aplicações automáticas ({autoCount})</label>}
          {importFilter && <Button size="sm" variant="secondary" onClick={() => { setImportFilter(null); setCat('all'); }}>Só deste extrato · limpar filtro ✕</Button>}
          {pairs.length > 0 && <Button size="sm" variant="outline" onClick={() => setShowPairs(true)}><ArrowLeftRight className="mr-1 h-4 w-4" />Transferências sugeridas ({pairs.length})</Button>}
          <Button size="sm" variant="outline" disabled={!rows.length} onClick={exportExcel}><Download className="mr-1 h-4 w-4" />Exportar Excel</Button>
          <Button size="sm" variant="outline" disabled={!pend.length} onClick={exportPendencias}><Download className="mr-1 h-4 w-4" />Exportar pendências p/ cliente</Button>
          {selRows.length > 0 && <>
          <Button size="sm" disabled={setRecon.isPending} onClick={() => apply([...selected], 'conciliado')}><Check className="mr-1 h-4 w-4" />Conciliar ({selected.size})</Button>
          <Button size="sm" variant="outline" disabled={setJust.isPending} onClick={() => openJustify([...selected])}><Tag className="mr-1 h-4 w-4" />Justificar</Button>
          <DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" variant="outline" disabled={setKind.isPending}><Layers className="mr-1 h-4 w-4" />Classificar como ▾</Button></DropdownMenuTrigger><DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => setCategory([...selected].filter(id => { const t = txs.find(x => x.id === id); return t && !t.transfer_pair_id && !isAutoInvest(t) && t.movement_kind !== 'normal'; }), 'normal')}>Receita/Despesa normal</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setCategory([...selected].filter(id => { const t = txs.find(x => x.id === id); return t && !t.transfer_pair_id && !isAutoInvest(t); }), 'operacao')}><Layers className="mr-2 h-4 w-4" />Operação</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setCategory([...selected].filter(id => { const t = txs.find(x => x.id === id); return t && !isAutoInvest(t) && !t.splits?.length && t.movement_kind !== 'transferencia'; }), 'transferencia')}><ArrowLeftRight className="mr-2 h-4 w-4" />Transferência entre contas</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setCategory([...selected].filter(id => { const t = txs.find(x => x.id === id); return t && !t.transfer_pair_id && !isAutoInvest(t); }), 'ignorar')}><Ban className="mr-2 h-4 w-4" />Ignorar</DropdownMenuItem>
          </DropdownMenuContent></DropdownMenu>
          <DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" variant="ghost"><Undo2 className="mr-1 h-4 w-4" />Desfazer ▾</Button></DropdownMenuTrigger><DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => apply([...selected], 'pendente')}>Voltar a pendente</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setCategory([...selected].filter(id => txs.find(x => x.id === id)?.movement_kind === 'operacao'), 'normal')}>Tirar de Operação</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setCategory([...selected].filter(id => { const t = txs.find(x => x.id === id); return t && isOwnTransfer(t); }), 'normal')}>Tirar de transferência</DropdownMenuItem>
          </DropdownMenuContent></DropdownMenu>
          </>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm">
        <div>
          <span className="font-semibold">Fechamento do dia {fmtDate(closeTarget)}</span>
          {closeTarget >= JUSTIFICATION_START
            ? semJust > 0
              ? <button type="button" className="ml-2 rounded bg-destructive px-1.5 py-0.5 text-xs font-semibold text-destructive-foreground" onClick={() => { setStatus('sem_justificativa'); setFrom(JUSTIFICATION_START); setTo(closeTarget); }}>{semJust} sem justificativa — ver</button>
              : <span className="ml-2 text-xs text-success">todas as pendências justificadas</span>
            : <span className="ml-2 text-xs text-muted-foreground">justificativa obrigatória a partir de {fmtDate(JUSTIFICATION_START)}</span>}
          {hasCardPend && <span className="ml-2 text-xs text-muted-foreground" data-testid="resumo-pendencias-cartao">· Lançamentos do extrato: <strong className="text-foreground">{pendSum.lancamentos.n}</strong> ({fmtBRL(pendSum.lancamentos.valor)}) · Cartões a baixar: <strong className="text-foreground">{pendSum.cartoes.n}</strong> ({fmtBRL(pendSum.cartoes.valor)}, em {pendSum.cartoes.lotes} lote{pendSum.cartoes.lotes === 1 ? '' : 's'}) · Depósitos sem planilha: <strong className="text-foreground">{pendSum.semPlanilha.n}</strong> ({fmtBRL(pendSum.semPlanilha.valor)})</span>}
          {lastClosure && <span className="ml-2 text-xs text-muted-foreground">· finalizado por {lastClosure.closed_by_email ?? '—'} em {fmtDateTime(lastClosure.closed_at)}</span>}
        </div>
        <Button size="sm" variant={lastClosure ? 'outline' : 'default'} disabled={closeDay.isPending} onClick={runCloseDay}><CalendarCheck className="mr-1 h-4 w-4" />{lastClosure ? 'Finalizar de novo' : 'Finalizar conciliação do dia'}</Button>
      </div>

      {(operationPending > 0 || transferPending > 0 || splitPending > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
          <span className="font-semibold text-foreground">Para revisar:</span>
          {operationPending > 0 && <Button size="sm" variant="outline" onClick={() => setCat('operacao')}>Detalhar operações ({operationPending})</Button>}
          {transferPending > 0 && <Button size="sm" variant="outline" onClick={() => setCat('transf')}>Transferências sem par ({transferPending})</Button>}
          {splitPending > 0 && <Button size="sm" variant="outline" onClick={() => setCat('dividido')}>Partes de operação ({splitPending})</Button>}
        </div>
      )}

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm" data-testid="barra-selecionados">
          <span className="font-semibold text-foreground">
            Selecionados: {selected.size}
          </span>
           <CrossLine c={cross(selRows)} />
           {financialFilter && selRows.some(t => !!t.splits?.length) && <span className="text-xs text-muted-foreground">Os totais mostram apenas as partes desta categoria; conciliar atua no lançamento inteiro.</span>}
          {selByStatus.conciliado.n > 0 && <span className="font-semibold text-success">Conciliados: {selByStatus.conciliado.n} ({fmtBRL(selByStatus.conciliado.valor)})</span>}
          {selByStatus.pendente.n > 0 && <span className="font-semibold text-warning">A conciliar: {selByStatus.pendente.n} ({fmtBRL(selByStatus.pendente.valor)})</span>}
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar seleção ✕</Button>
        </div>
      )}

      <div ref={topScrollRef} className="overflow-x-auto" onScroll={e => { if (tableScrollRef.current) tableScrollRef.current.scrollLeft = e.currentTarget.scrollLeft; }} aria-hidden>
        <div style={{ width: tableWidth, height: 1 }} />
      </div>
      <div ref={tableScrollRef} className="max-h-[75vh] overflow-auto rounded-xl border border-border bg-card" onScroll={e => { if (topScrollRef.current) topScrollRef.current.scrollLeft = e.currentTarget.scrollLeft; }}>
        <table hidden={cardsView} ref={tableRef} className="w-full min-w-[980px] text-sm">
          <thead className="sticky top-0 z-20 bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="sticky left-0 z-30 w-[132px] bg-muted p-2"><div className="flex items-center gap-2"><Checkbox checked={rows.length > 0 && selected.size === rows.length} onCheckedChange={toggleAll} aria-label="Selecionar todos" />Ações</div></th>
              <th className="p-2">Data</th><th className="p-2">Conta</th><th className="p-2">Descrição</th><th className="p-2">Classificação</th>
              <th className="p-2 text-right">Entrada</th><th className="p-2 text-right">Saída</th><th className="p-2 text-right">Saldo</th>
              <th className="p-2">Situação</th><th className="p-2">Conferência</th><th className="p-2" title="Observação">Obs.</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={11} className="p-6 text-center text-muted-foreground">
              Nenhum lançamento de {fmtDate(from)} a {fmtDate(to)}.
              {lastTx && (lastTx < from || lastTx > to) && <Button size="sm" variant="link" onClick={() => { setFrom(`${lastTx.slice(0, 7)}-01`); setTo(lastTx); }}>Ver último extrato</Button>}
            </td></tr>}
             {rows.map(t => (
              <Fragment key={t.id}>
              <tr className={`group border-t border-border hover:bg-muted/20 ${isAutoInvest(t) ? 'opacity-70' : ''}`}>
                <td className="sticky left-0 z-10 bg-card p-2 group-hover:bg-muted">
                  <div className="flex items-center gap-1">
                     <Checkbox checked={selected.has(t.id)} onCheckedChange={() => setSelected(s => { const n = new Set(s); n.has(t.id) ? n.delete(t.id) : n.add(t.id); return n; })} />
                     {t.recon_status !== 'conciliado' && <Button size="sm" variant="ghost" className="h-7 px-1.5 text-success" onClick={() => apply([t.id], 'conciliado')} title="Conciliar lançamento inteiro"><Check className="h-4 w-4" /></Button>}
                    {!isAutoInvest(t) && !t.transfer_pair_id && <Button size="sm" variant="ghost" className="h-7 px-1.5" onClick={() => openSplit(t)} title={t.splits?.length ? 'Editar divisão' : 'Dividir valor'} aria-label="Dividir valor"><Split className="h-4 w-4" /></Button>}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button size="sm" variant="ghost" className="h-7 px-1.5" aria-label="Mais ações"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {t.recon_status === 'pendente' && <DropdownMenuItem onClick={() => openJustify([t.id])}><Tag className="mr-2 h-4 w-4" />Justificar pendência</DropdownMenuItem>}
                        {t.recon_status !== 'pendente' && <DropdownMenuItem onClick={() => apply([t.id], 'pendente')}><Undo2 className="mr-2 h-4 w-4" />Desfazer (pendente)</DropdownMenuItem>}
                        {niboEnabled && <DropdownMenuItem onClick={() => toggleNibo([t.id], !niboSet.has(t.id))}><FileClock className="mr-2 h-4 w-4" />{niboSet.has(t.id) ? 'Já conciliado no Nibo' : 'Falta conciliar no Nibo'}</DropdownMenuItem>}
                        <DropdownMenuItem onClick={() => { setNoteTx(t); setNoteText(t.recon_note ?? ''); }}><MessageSquare className="mr-2 h-4 w-4" />Observação</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setDescTx(t); setDescText(displayDesc(t)); }}><Pencil className="mr-2 h-4 w-4" />Editar descrição</DropdownMenuItem>
                        {!isAutoInvest(t) && !t.transfer_pair_id && <DropdownMenuItem onClick={() => openSplit(t)}><Split className="mr-2 h-4 w-4" />{t.splits?.length ? 'Editar divisão' : 'Dividir valor'}</DropdownMenuItem>}
                        {t.transfer_pair_id && <DropdownMenuItem onClick={() => setPair.mutate({ ids: txs.filter(x => x.transfer_pair_id === t.transfer_pair_id).map(x => x.id), pairId: null })}><ArrowLeftRight className="mr-2 h-4 w-4" />Desfazer transferência interna</DropdownMenuItem>}
                        {isAutoInvest(t)
                          ? <DropdownMenuItem onClick={() => setCategory([t.id], 'normal')}><PiggyBank className="mr-2 h-4 w-4" />Não é aplicação automática</DropdownMenuItem>
                          : !t.transfer_pair_id && <DropdownMenuItem onClick={() => setCategory([t.id], t.tipo === 'saida' ? 'auto_aplicacao' : 'auto_resgate')}><PiggyBank className="mr-2 h-4 w-4" />Marcar como aplicação automática</DropdownMenuItem>}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => openHistory(t)}><History className="mr-2 h-4 w-4" />Histórico</DropdownMenuItem>
                        {t.recon_status !== 'conciliado' && <DropdownMenuItem className="text-destructive" onClick={() => { setDelTx(t); setDelReason(''); }}><Trash2 className="mr-2 h-4 w-4" />Excluir lançamento</DropdownMenuItem>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </td>
                <td className="p-2 whitespace-nowrap">{fmtDate(t.data)}</td>
                <td className="p-2 whitespace-nowrap">{accName.get(t.account_id) ?? '—'}</td>
                <td className="p-2 min-w-52" title="Origem: Extrato"><div className="flex items-start gap-1"><div><span>{displayDesc(t)}</span>{t.is_forecast && (() => { const dias = Math.floor((Date.now() - new Date(t.data + 'T12:00:00').getTime()) / 86400000); return <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${dias > 7 ? 'bg-destructive text-destructive-foreground' : 'bg-accent text-accent-foreground'}`} title="Veio de 'Lançamentos futuros' do PDF. Será substituído pelo lançamento real quando o próximo OFX chegar.">{dias > 7 ? `Previsto há ${dias} dias — revisar` : 'Previsto · aguardando extrato'}</span>; })()}{t.descricao_editada && <p className="text-[11px] text-muted-foreground">Original do banco: {t.descricao}</p>}</div><Button size="sm" variant="ghost" className="h-6 px-1" title="Editar descrição" onClick={() => { setDescTx(t); setDescText(displayDesc(t)); }}><Pencil className="h-3 w-3" /></Button></div></td>
                <td className="p-2 whitespace-nowrap">{t.transfer_pair_id ? <span className="rounded bg-info/15 px-1.5 py-0.5 text-xs font-semibold text-info">Transferência interna</span> : (
                    t.splits?.length ? <Button type="button" size="sm" variant="ghost" className="h-auto gap-1 bg-muted px-1.5 py-0.5 text-xs font-semibold" onClick={() => setExpanded(s => { const n = new Set(s); n.has(t.id) ? n.delete(t.id) : n.add(t.id); return n; })}>{expanded.has(t.id) ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}Dividido em {t.splits.length}{financialFilter && ` · ${fmtBRL(displayedValue(t))} nesta categoria`}</Button> : <Select value={t.movement_kind ?? 'normal'} onValueChange={v => setCategory([t.id], v)}>
                    <SelectTrigger className="h-7 w-40 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="normal">{t.tipo === 'entrada' ? 'Entrada' : 'Saída'}</SelectItem><SelectItem value="operacao">Operação</SelectItem><SelectItem value="ignorar">Ignorar</SelectItem><SelectItem value="transferencia">Transferência entre contas</SelectItem><SelectItem value={t.tipo === 'saida' ? 'auto_aplicacao' : 'auto_resgate'}>{t.tipo === 'saida' ? 'Aplicação automática' : 'Resgate automático'}</SelectItem></SelectContent>
                   </Select>)}
                   {!t.splits?.length && t.movement_kind === 'normal' && <span className="ml-2 text-xs font-semibold text-foreground">{financialClass(t.model_item_id) === 'receita' ? 'Receita' : financialClass(t.model_item_id) === 'despesa' ? 'Despesa' : 'A classificar'}</span>}
                  {!t.splits?.length && t.movement_kind === 'operacao' && <Select value={t.model_item_id ?? 'none'} onValueChange={v => applyItem([t.id], v === 'none' ? null : v)}>
                    <SelectTrigger className={`mt-1 h-7 w-48 text-xs ${!t.model_item_id ? 'border-warning text-warning' : ''}`}><SelectValue placeholder="Escolha a subcategoria" /></SelectTrigger>
                    <SelectContent><SelectItem value="none">Escolha a subcategoria</SelectItem>{operationItemsFor(t.tipo).map(i => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}</SelectContent>
                  </Select>}
                  {clientNoteMap.has(t.id) && (() => { const n = clientNoteMap.get(t.id)!; return <span className="mt-1 flex max-w-72 items-start gap-1 rounded bg-info/15 px-1.5 py-0.5 text-[11px] text-foreground" title={`Cliente${n.user_email ? ` (${n.user_email})` : ''} · ${fmtDateTime(n.updated_at)}`}><MessageSquare className="mt-0.5 h-3 w-3 shrink-0" /><span><b>Cliente:</b> {n.categoria_texto}{n.observacao ? ` — ${n.observacao}` : ''}</span></span>; })()}
                  {t.transfer_pair_id && (() => { const o = txs.find(x => x.transfer_pair_id === t.transfer_pair_id && x.id !== t.id); const me = accName.get(t.account_id) ?? '?'; const other = o ? accName.get(o.account_id) ?? '?' : '?'; return <span className="ml-1 text-[10px] text-muted-foreground">{t.tipo === 'saida' ? `${me} → ${other}` : `${other} → ${me}`}</span>; })()}</td>
                 <td className="p-2 text-right tabular-nums text-success whitespace-nowrap">{t.tipo === 'entrada' ? fmtBRL(displayedValue(t)) : ''}</td>
                 <td className="p-2 text-right tabular-nums text-destructive whitespace-nowrap">{t.tipo === 'saida' ? fmtBRL(displayedValue(t)) : ''}</td>
                <td className="p-2 text-right tabular-nums whitespace-nowrap">{fmtBRL(balances.get(t.id) ?? 0)}</td>
                <td className="p-2"><StatusBadge status={t.recon_status} />
                  {(() => { const cv = cardCov.get(t.id); const st = cardState(cv); if (!st) return null;
                    const tone = st === 'baixado' ? 'bg-success/15 text-success' : st === 'aberto' ? 'bg-warning/20 text-warning' : 'bg-destructive/15 text-destructive';
                    return <button type="button" data-testid="selo-cartoes" onClick={() => setCardOpen(s => { const n = new Set(s); n.has(t.id) ? n.delete(t.id) : n.add(t.id); return n; })} className={`mt-1 flex items-center gap-0.5 whitespace-nowrap rounded px-1.5 py-0.5 text-left text-[10px] font-semibold ${tone}`}>{cardOpen.has(t.id) ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}{cardBadge(cv)}</button>; })()}
                  {niboSet.has(t.id) && <button type="button" onClick={() => toggleNibo([t.id], false)} title="Baixado aqui, mas ainda não conciliado no Nibo. Clique quando conciliar." className="mt-1 block whitespace-nowrap rounded bg-warning/20 px-1.5 py-0.5 text-[10px] font-semibold text-warning">Falta no Nibo</button>}
                  {t.recon_status === 'pendente' && t.justification_reason_id
                    ? <button type="button" onClick={() => openJustify([t.id])} className="mt-1 block max-w-40 truncate rounded bg-info/15 px-1.5 py-0.5 text-left text-[10px] font-semibold text-info" title={`${reasonName.get(t.justification_reason_id) ?? ''}${t.justification_note ? ` — ${t.justification_note}` : ''}${t.justified_at ? ` · ${fmtDateTime(t.justified_at)}` : ''}`}>{reasonName.get(t.justification_reason_id) ?? 'Justificado'}</button>
                    : needsJustification(t) && <button type="button" onClick={() => openJustify([t.id])} className="mt-1 block rounded bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-destructive-foreground">Sem justificativa</button>}
                </td>
                <td className="p-2 text-[11px] leading-tight">{t.recon_by_email ? <><div className="max-w-36 truncate" title={t.recon_by_email}>{t.recon_by_email}</div><div className="text-muted-foreground whitespace-nowrap">{fmtDateTime(t.recon_at)}</div></> : <span className="text-muted-foreground">—</span>}</td>
                <td className="p-2"><Button size="sm" variant="ghost" className={`h-7 px-1.5 ${t.recon_note ? 'text-primary' : 'text-muted-foreground'}`} title={t.recon_note || 'Adicionar observação'} aria-label="Observação" onClick={() => { setNoteTx(t); setNoteText(t.recon_note ?? ''); }}><MessageSquare className={`h-4 w-4 ${t.recon_note ? 'fill-primary/20' : ''}`} /></Button></td>
              </tr>
                 {cardOpen.has(t.id) && cardCov.get(t.id) && <tr className="bg-muted/20"><td className="sticky left-0 bg-card" /><td colSpan={10}><CardDepositCards schoolId={schoolId} coverage={cardCov.get(t.id)!} day={t.data} /></td></tr>}
                 {(expanded.has(t.id) || financialFilter) && (financialFilter ? visibleParts(t) : t.splits ?? []).map(sp => (
                <tr key={sp.id} className={`text-xs ${cat === 'ignorar' && sp.categoria === 'ignorar' ? 'bg-warning/15 font-semibold' : 'bg-muted/20'}`}>
                  <td className="sticky left-0 bg-card" /><td /><td />
                  <td className="p-1.5 pl-6">↳ {sp.descricao || displayDesc(t)}</td>
                   <td className="p-1.5">{sp.categoria === 'normal' ? (financialClass(sp.model_item_id) === 'receita' ? 'Receita' : financialClass(sp.model_item_id) === 'despesa' ? 'Despesa' : 'A classificar') : CAT_LABEL[sp.categoria]}
                    {sp.categoria === 'operacao' && (
                    <Select value={sp.model_item_id ?? 'none'} onValueChange={v => setSplitItem.mutate({ splitId: sp.id, itemId: v === 'none' ? null : v }, { onError: (e: any) => toast.error(e.message ?? 'Erro') })}>
                      <SelectTrigger className={`mt-1 h-7 w-44 text-xs ${!sp.model_item_id ? 'border-warning text-warning' : ''}`}><SelectValue placeholder="Escolha a subcategoria" /></SelectTrigger>
                      <SelectContent><SelectItem value="none">Escolha a subcategoria</SelectItem>{operationItemsFor(t.tipo).map(i => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}</SelectContent>
                    </Select>)}</td>
                  <td className="p-1.5 text-right tabular-nums text-success">{t.tipo === 'entrada' ? fmtBRL(Number(sp.valor)) : ''}</td>
                  <td className="p-1.5 text-right tabular-nums text-destructive">{t.tipo === 'saida' ? fmtBRL(Number(sp.valor)) : ''}</td>
                  <td colSpan={3} />
                  <td className="p-1.5 text-muted-foreground">{sp.note}</td>
                </tr>
              ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!justIds} onOpenChange={o => !o && setJustIds(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Justificar {justIds?.length ?? 0} pendência(s)</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><label className="text-xs text-muted-foreground">Motivo</label>
              <Select value={justReason} onValueChange={setJustReason}>
                <SelectTrigger><SelectValue placeholder="Escolha o motivo" /></SelectTrigger>
                <SelectContent>{reasons.filter(r => r.ativo).map(r => <SelectItem key={r.id} value={r.id}>{r.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><label className="text-xs text-muted-foreground">Observação (opcional)</label>
              <Input value={justNote} maxLength={200} onChange={e => setJustNote(e.target.value)} placeholder="Ex.: cliente vai mandar o comprovante amanhã" />
              <p className="mt-1 text-right text-[10px] text-muted-foreground">{justNote.length}/200</p>
            </div>
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setJustIds(null)}>Cancelar</Button><Button disabled={!justReason || setJust.isPending} onClick={saveJustify}>Salvar justificativa</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!missing} onOpenChange={o => !o && setMissing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Não dá para finalizar: {missing?.length} pendência(s) sem baixa nem justificativa</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Toda pendência a partir de {fmtDate(JUSTIFICATION_START)} precisa de um motivo antes de finalizar o dia. Cartões precisam ser baixados (ou justificados) dentro do depósito, e depósito de cartão sem planilha precisa da planilha de recebimentos.</p>
          <div className="max-h-80 overflow-auto rounded border border-border">
            <table className="w-full text-xs"><thead className="bg-muted text-muted-foreground"><tr><th className="p-2 text-left">Data</th><th className="p-2 text-left">Conta</th><th className="p-2 text-left">Descrição</th><th className="p-2 text-right">Valor</th></tr></thead>
              <tbody>{missing?.map((m, i) => <tr key={`${m.transaction_id}-${i}`} className="border-t border-border"><td className="p-2">{fmtDate(m.data)}</td><td className="p-2">{m.account_name ?? '—'}</td><td className="p-2">{m.descricao}</td><td className={`p-2 text-right tabular-nums ${m.tipo === 'entrada' ? 'text-success' : 'text-destructive'}`}>{m.tipo === 'entrada' ? '' : '-'}{fmtBRL(Number(m.valor))}</td></tr>)}</tbody></table>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setMissing(null)}>Fechar</Button>
            <Button onClick={() => { const ids = [...new Set((missing ?? []).map(m => m.transaction_id))]; setMissing(null); openJustify(ids); }}>Justificar todas</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!delTx} onOpenChange={o => !o && setDelTx(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Excluir lançamento</DialogTitle></DialogHeader>
          {delTx && <p className="text-sm">{fmtDate(delTx.data)} · {accName.get(delTx.account_id) ?? ''} · {displayDesc(delTx)} · <strong>{fmtBRL(Number(delTx.valor))}</strong></p>}
          <p className="text-xs text-muted-foreground">Use só quando o mesmo movimento entrou duas vezes (ex.: valor provisório do banco que mudou no dia seguinte). A exclusão fica registrada no histórico.</p>
          <Textarea value={delReason} onChange={e => setDelReason(e.target.value)} rows={2} placeholder="Motivo (obrigatório)" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelTx(null)}>Cancelar</Button>
            <Button variant="destructive" disabled={!delReason.trim() || deleting} onClick={async () => {
              if (!delTx) return; setDeleting(true);
              const { error } = await (supabase as any).rpc('delete_bank_tx', { _tx_id: delTx.id, _motivo: delReason.trim() });
              setDeleting(false);
              if (error) { toast.error(error.message); return; }
              toast.success('Lançamento excluído'); setDelTx(null); setDelReason(''); invalidateBank();
            }}>Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!noteTx} onOpenChange={o => !o && setNoteTx(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Observação</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{noteTx && displayDesc(noteTx)}</p>
          <Textarea value={noteText} onChange={e => setNoteText(e.target.value)} rows={3} />
          <DialogFooter>
            <Button onClick={async () => { if (noteTx) { await saveText(noteTx.id, { recon_note: noteText }); setNoteTx(null); } }}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!descTx} onOpenChange={o => !o && setDescTx(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar descrição</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">Original do banco (não muda): {descTx?.descricao}</p>
          <Input value={descText} onChange={e => setDescText(e.target.value)} />
          <DialogFooter className="gap-2">
            {descTx?.descricao_editada && <Button variant="ghost" onClick={async () => { await saveText(descTx.id, { descricao_editada: null }); setDescTx(null); }}>Voltar ao original</Button>}
            <Button onClick={async () => { if (descTx) { await saveText(descTx.id, { descricao_editada: descText.trim() === descTx.descricao ? null : descText }); setDescTx(null); } }}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!splitTx} onOpenChange={o => !o && setSplitTx(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Dividir valor</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{splitTx && `${displayDesc(splitTx)} · ${splitTx.tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${fmtBRL(Number(splitTx.valor))} no banco (não muda, o saldo segue o banco).`}</p>
          <div className="space-y-2">
            {parts.map((p, i) => (
              <div key={i} className="grid grid-cols-[110px_140px_1fr_1fr_32px] items-center gap-2">
                <Input value={p.valor} onChange={e => setParts(ps => ps.map((x, j) => j === i ? { ...x, valor: e.target.value } : x))} className="text-right" aria-label="Valor" />
                <Select value={p.categoria} onValueChange={v => setParts(ps => ps.map((x, j) => j === i ? { ...x, categoria: v as SplitCategoria } : x))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="normal">{splitTx?.tipo === 'entrada' ? 'Entrada' : 'Saída'}</SelectItem><SelectItem value="operacao">Operação</SelectItem><SelectItem value="ignorar">Ignorar</SelectItem></SelectContent>
                </Select>
                <Input value={p.descricao} placeholder="Descrição (opcional)" onChange={e => setParts(ps => ps.map((x, j) => j === i ? { ...x, descricao: e.target.value } : x))} />
                <Input value={p.note} placeholder="Observação" onChange={e => setParts(ps => ps.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} />
                <Button size="sm" variant="ghost" disabled={parts.length <= 2} onClick={() => setParts(ps => ps.filter((_, j) => j !== i))} aria-label="Remover parte"><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setParts(ps => [...ps, { valor: toBR(Math.max(diff, 0)), categoria: 'normal', descricao: '', note: '' }])}><Plus className="mr-1 h-4 w-4" />Adicionar parte</Button>
          </div>
          <p className={`text-sm font-semibold ${Math.abs(diff) < 0.005 ? 'text-success' : 'text-destructive'}`}>Soma das partes: {fmtBRL(partsSum)} · Diferença: {fmtBRL(diff)}</p>
          <DialogFooter className="gap-2">
            {splitTx?.splits?.length ? <Button variant="ghost" disabled={setSplitsM.isPending} onClick={() => saveSplit(true)}>Desfazer divisão</Button> : null}
            <Button disabled={Math.abs(diff) >= 0.005 || parts.some(p => parseBR(p.valor) <= 0) || setSplitsM.isPending} onClick={() => saveSplit()}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rememberName !== null} onOpenChange={o => !o && setRememberName(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Lembrar este nome para os próximos extratos?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Lançamentos com este texto na descrição entrarão pré-marcados como transferência entre contas. Use o nome completo da empresa para não pegar fornecedores parecidos.</p>
          <Input value={rememberName ?? ''} onChange={e => setRememberName(e.target.value)} />
          <DialogFooter className="gap-2"><Button variant="ghost" onClick={() => setRememberName(null)}>Agora não</Button><Button onClick={saveOwnName}>Lembrar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!history} onOpenChange={o => !o && setHistory(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Histórico de alterações</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{history && displayDesc(history.tx)}</p>
          {history?.rows.length === 0 ? <p className="text-sm">Sem alterações registradas.</p> : (
            <ul className="space-y-2 text-sm">
              {history?.rows.map(h => (
                <li key={h.id} className="rounded-lg border border-border p-2">
                  {h.old_status !== h.new_status && <p><strong>{STATUS_LABEL[(h.old_status ?? 'pendente') as ReconStatus]}</strong> → <strong>{STATUS_LABEL[h.new_status as ReconStatus]}</strong></p>}
                  <p className="text-xs text-muted-foreground">{h.changed_by_email ?? '—'} · {fmtDateTime(h.changed_at)}</p>
                  {h.note && <p className="text-xs">{h.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showPairs} onOpenChange={setShowPairs}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Transferências entre contas próprias</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Mesmo valor, sentidos opostos, contas diferentes, até 2 dias de diferença. Confirmadas, continuam no saldo de cada conta, mas saem das entradas e saídas do consolidado.</p>
          <ul className="max-h-96 space-y-2 overflow-y-auto text-sm">
            {pairs.map(([s, e]) => (
              <li key={s.id + e.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-2">
                <div>
                  <p>{fmtBRL(Number(s.valor))}: <strong>{accName.get(s.account_id)}</strong> ({fmtDate(s.data)}) → <strong>{accName.get(e.account_id)}</strong> ({fmtDate(e.data)})</p>
                  <p className="text-xs text-muted-foreground">{s.descricao} / {e.descricao}</p>
                </div>
                <Button size="sm" onClick={() => setPair.mutate({ ids: [s.id, e.id], pairId: crypto.randomUUID() }, { onSuccess: () => toast.success('Transferência confirmada') })}>Confirmar</Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
