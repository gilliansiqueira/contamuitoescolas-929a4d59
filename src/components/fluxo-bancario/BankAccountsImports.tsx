import { ImportReviewDialog } from './ImportReviewDialog';
import { coverageWarnings, balanceWarning, reviewWarnings } from '@/lib/importReview';
import { sicoobDescriptionUpdates, isSicoobBank } from '@/lib/bankStatements/sicoobDescription';
import { accountNumberIssue } from '@/lib/bankAccountNumber';
import { fetchAllRows } from '@/lib/fetchAll';
import { findSupersededScheduled } from '@/lib/bankStatements/scheduledReplacement';
import { findProvisionalCharges, isBbCharge, isBbChargeFee, type ChargeRow } from '@/lib/bankStatements/provisionalCharge';
import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CardSheetUploader } from './CardSheetsPanel';
import { isCardDepositText } from '@/lib/cardDeposit';
import { todaySaoPaulo } from '@/hooks/useManagementPortfolio';
import { useQuery } from '@tanstack/react-query';
import { validateAccountRegistration } from '@/lib/bankStatements/accountRegistration';
import { ImportGeneration, checkStatementIdentity, resolveHolder, normalizeAccount, resolveBankCode } from '@/lib/bankStatements/identity';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Plus, Upload, Trash2, Pencil, FileText, Download, AlertTriangle, PiggyBank } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useBankImports, useInvalidateBank, useAutoInvestPatterns, useOwnTransferNames, useSetMovementKind, autoPairTransfers } from '@/hooks/useBankPilot';
import { Checkbox } from '@/components/ui/checkbox';
import { balanceBeforeLaterRows } from '@/lib/bankStatements/statementAnchors';
import { likelyOtherAccount, MIN_LINES_FOR_WRONG_ACCOUNT } from '@/lib/bankStatements/wrongAccount';
import { parseBankFile, todayBankDay, fileHash, computeDedupHashes, parseBRNumber, refCollisionHash, sameRefTx, sameBankEntryText, normalizeDesc, buildBankTemplateXlsx, toIsoDate, type BankParseResult } from '@/lib/bankStatements/parsers';
import { detectMovementKind, detectOwnTransfer, DEFAULT_AUTO_INVEST_PATTERNS, type BankAccount, type BankTx, type MovementKind } from '@/lib/bankStatements/bankCashflowEngine';
import { fmtBRL, fmtDate, fmtDateTime } from './shared';
import { InterApiPanel } from './InterApiPanel';
import { OlistErpPanel } from './OlistErpPanel';
import { AcquirerPanels } from './AcquirerPanels';

const db = supabase as any;

interface Props { schoolId: string; accounts: BankAccount[]; txs?: BankTx[]; onViewAuto?: (importId: string, from: string, to: string) => void }

interface Preview {
  schoolId: string; accountId: string; generation: number; file: File; hash: string; result: BankParseResult; hashes: string[]; existing: Set<string>; kinds: MovementKind[]; fileCharges?: { data: string; valor: number }[]; linkRefs?: { id: string; bankRef: string; replace?: boolean; expectedBankRef?: string }[]; saldoAplicado: string; saldoCalc?: number;
  /** Outra conta da empresa que já tem todas as linhas deste arquivo (provável envio na conta errada). */
  otherAccount?: string;
  sicoobPdf?: boolean;
  /** Banco, agência e conta lidos do arquivo pelo servidor, para completar o cadastro com um clique. */
  learn?: { bankCode: string; branch: string; account: string } | null;
  learnOk?: boolean;
  suggestAccountId?: string;
}

const lastDayPrevMonth = (() => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth(), 0); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; })();
const emptyForm = { id: '', nome: '', banco: '', agencia: '', conta: '', bankCode: '', holderDocument: '', holderEntityId: '', saldo: '', saldoData: lastDayPrevMonth, auto: false, autoSaldo: '', autoData: lastDayPrevMonth, esporadico: false };

export function BankAccountsImports({ schoolId, accounts, txs = [], onViewAuto }: Props) {
  const autoByImport = new Map<string, number>();
  for (const t of txs) if (t.movement_kind === 'auto_aplicacao' || t.movement_kind === 'auto_resgate') autoByImport.set(t.import_id, (autoByImport.get(t.import_id) ?? 0) + 1);
  const { user, isSuperAdmin } = useAuth();
  const { data: imports = [] } = useBankImports(schoolId);
  const invalidate = useInvalidateBank(schoolId);
  const enrichSicoob = async (result: BankParseResult, school: string, account: string) => {
    if (!result.periodoInicio || !result.periodoFim) return 0;
    const stored = await fetchAllRows<any>('bank_transactions', q => q.eq('school_id', school).eq('account_id', account).gte('data', result.periodoInicio).lte('data', result.periodoFim), 1000, 'id,data,tipo,valor,descricao,descricao_editada');
    const updates = sicoobDescriptionUpdates(result.transactions, stored);
    let n = 0;
    for (const u of updates) {
      const { data, error } = await db.from('bank_transactions').update({ descricao_editada: u.descricao }).eq('id', u.id).eq('school_id', school).eq('account_id', account).eq('descricao', u.original).is('descricao_editada', null).select('id');
      if (error) throw new Error('Não foi possível completar todos os nomes. Nenhum valor foi alterado. Reenvie o arquivo para tentar novamente.');
      n += data?.length ?? 0;
    }
    return n;
  };
  const [form, setForm] = useState<typeof emptyForm | null>(null);
  const [accountId, setAccountId] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [cardFile, setCardFile] = useState<File | null>(null);
  const [typeWarning, setTypeWarning] = useState<{ file: File; message: string } | null>(null);
  const generation = useRef(new ImportGeneration());
  const destination = useRef({ schoolId, accountId });
  destination.current = { schoolId, accountId };
  useEffect(() => { generation.current.invalidate(); setPreview(null); setReviewOpen(false); setTypeWarning(null); setCardFile(null); setBusy(false); }, [schoolId, accountId]);
  const serverValidate = async (file: File, hash: string, action: 'validate' | 'confirm', target: { schoolId: string; accountId: string }, extra = {}) => {
    const body = new FormData(); body.append('file', file);
    body.append('payload', JSON.stringify({ ...target, hash, action, ...extra }));
    const { data, error } = await supabase.functions.invoke('bank-statement-import', { body });
    if (error || !data?.ok) {
      let message = data?.error; let suggest: string | undefined = data?.suggestAccountId;
      if (!message && error && 'context' in error) { try { const b = await error.context.json(); message = b.error; suggest = b.suggestAccountId; } catch { /* safe generic error */ } }
      const err: Error & { suggestAccountId?: string } = new Error(message ?? 'Servidor não confirmou o destino. Nada pode ser confirmado; confira o histórico se houve demora.');
      err.suggestAccountId = suggest;
      throw err;
    }
    return data;
  };
  const [entities, setEntities] = useState<{ id: string; nome: string; cnpj: string }[]>([]);
  const [enforced, setEnforced] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    db.from('company_entities').select('id,nome,cnpj').eq('school_id', schoolId).then(({ data }: any) => { if (active) setEntities(data ?? []); });
    db.rpc('bank_import_guard_enforced').then(({ data }: any) => { if (active) setEnforced(data === true); });
    return () => { active = false; };
  }, [schoolId]);
  // Cadastro inconsistente vira aviso (titular não conferido), nunca bloqueio.
  const registered = (a: BankAccount) => resolveHolder(a, a.holder_entity_id ? (entities.find(e => e.id === a.holder_entity_id)?.cnpj ?? null) : undefined);
  const activateGuard = async () => {
    if (!window.confirm('Ative somente após publicar e conferir esta versão na URL pública. A tela antiga deixará de importar. Continuar?')) return;
    const { error } = await db.rpc('set_bank_import_guard_enforced', { _enabled: true });
    if (error) return toast.error('Não foi possível ativar a proteção.');
    setEnforced(true); toast.success('Proteção completa ativada no servidor.');
  };
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const accName = new Map(accounts.map(a => [a.id, a.nome]));
  const { data: patterns } = useAutoInvestPatterns(schoolId);
  const [newPattern, setNewPattern] = useState('');
  const addPattern = async () => {
    const v = newPattern.trim(); if (!v) return;
    const { error } = await db.from('bank_auto_invest_patterns').insert({ school_id: schoolId, padrao: v });
    if (error) return toast.error(error.message);
    setNewPattern(''); invalidate();
  };
  const { data: ownNames = [] } = useOwnTransferNames(schoolId);
  const setKindM = useSetMovementKind(schoolId);
  const [newOwn, setNewOwn] = useState('');
  const addOwn = async () => {
    const v = newOwn.trim().toLowerCase(); if (v.length < 3) return toast.error('Use pelo menos 3 letras');
    const { error } = await db.from('bank_own_transfer_names').insert({ school_id: schoolId, padrao: v });
    if (error) return toast.error(error.message);
    setNewOwn(''); invalidate();
  };
  const removeOwn = async (id: string) => { await db.from('bank_own_transfer_names').delete().eq('id', id); invalidate(); };
  const ownCandidates = txs.filter(t => (t.movement_kind ?? 'normal') === 'normal' && !t.transfer_pair_id && !t.splits?.length && detectOwnTransfer(t.descricao, ownNames.map(n => n.padrao)));
  const applyOwnToExisting = async () => {
    try { await setKindM.mutateAsync({ ids: ownCandidates.map(t => t.id), kind: 'transferencia' }); const np = await autoPairTransfers(schoolId); invalidate(); toast.success(`${ownCandidates.length} lançamento(s) marcados como transferência entre contas${np ? ` · ${np} par(es) encontrados` : ''}`); }
    catch (e: any) { toast.error(e.message ?? 'Erro'); }
  };
  const removePattern = async (id: string) => { await db.from('bank_auto_invest_patterns').delete().eq('id', id); invalidate(); };

  const saveAccount = async () => {
    if (!form?.nome.trim()) return toast.error('Informe o nome da conta');
    try { validateAccountRegistration(form, entities); }
    catch (e) { return toast.error(e instanceof Error ? e.message : 'Confira o cadastro.'); }
    const row = {
      bank_code: resolveBankCode(form.banco, form.bankCode) || null, holder_document: normalizeAccount(form.holderDocument) || null, holder_entity_id: form.holderEntityId || null,
      school_id: schoolId, nome: form.nome.trim(), banco: form.banco.trim(), agencia: form.agencia.trim() || null, conta: form.conta.trim() || null,
      saldo_inicial: parseBRNumber(form.saldo), saldo_inicial_data: form.saldoData || null,
      has_auto_invest: form.auto, auto_invest_saldo_inicial: form.auto ? parseBRNumber(form.autoSaldo) : 0,
      auto_invest_saldo_data: form.auto ? (form.autoData || form.saldoData || null) : null,
      extrato_esporadico: form.esporadico,
    };
    const { error } = form.id ? await db.from('bank_accounts').update(row).eq('id', form.id).eq('school_id', schoolId) : await db.from('bank_accounts').insert(row);
    if (error) return toast.error(error.message);
    toast.success('Conta salva'); setForm(null); invalidate();
  };

  const toggleActive = async (a: BankAccount) => {
    const { error } = await db.from('bank_accounts').update({ ativa: !a.ativa }).eq('id', a.id);
    if (error) toast.error(error.message); else invalidate();
  };

  const informManualBalance = async () => {
    const d = window.prompt('Data do saldo (dd/mm/aaaa):'); if (!d) return;
    const iso = toIsoDate(d); if (!iso) return toast.error('Data inválida');
    const v = window.prompt(`Saldo em conta no fim de ${d}:`); if (v == null || !v.trim()) return;
    const saldo = Math.round(parseBRNumber(v) * 100) / 100;
    const { error } = await db.from('bank_statement_imports').insert({
      school_id: schoolId, account_id: accountId, file_name: `Saldo informado manualmente (${d})`, file_path: null,
      file_hash: `manual-${iso}-${Date.now()}`, formato: 'xlsx', periodo_inicio: iso, periodo_fim: iso, total_linhas: 0,
      inseridas: 0, duplicadas: 0, total_entradas: 0, total_saidas: 0, imported_by: user?.id ?? null, saldo_final_informado: saldo,
    });
    if (error) return toast.error(error.message);
    await db.from('audit_log').insert({ school_id: schoolId, action: 'bank_saldo_manual', description: `Saldo informado manualmente: ${accName.get(accountId)} em ${d} = ${saldo} por ${user?.email ?? 'desconhecido'}` });
    toast.success('Saldo informado salvo'); invalidate();
  };

  const [, setNavParams] = useSearchParams();
  const [cardAsk, setCardAsk] = useState<number | null>(null);
  /** Original file reused only after the uploader explicitly chooses a suggested account. */
  const pendingFile = useRef<File | null>(null);
  const onFile = async (file: File | undefined) => {
    const run = generation.current.invalidate(); setPreview(null);
    if (!file) return;
    if (!accountId) return toast.error('Escolha a conta do extrato antes');
    setBusy(true);
    try {
      // Sem modelo financeiro o banco recusa gravar (não há Receita/Despesa padrão): avisa antes da prévia.
      const { data: sch } = await db.from('schools').select('financial_model_template_id').eq('id', schoolId).maybeSingle();
      if (!sch?.financial_model_template_id) {
        toast.error('Esta empresa está sem modelo financeiro. Escolha o modelo em Configurações → Modelo da empresa e envie o extrato de novo.', { duration: 10000 });
        return;
      }
      const hash = await fileHash(file);
      const { data: dup } = await db.from('bank_statement_imports').select('id, created_at').eq('account_id', accountId).eq('file_hash', hash).maybeSingle();
      const result = await parseBankFile(file);
      if (!generation.current.current(run)) return;
      const sicoobPdf = result.formato === 'pdf' && result.avisos.includes('Sicoob: detalhes dos favorecidos lidos do PDF.');
      const sicoobNames = sicoobPdf || (result.formato === 'ofx' && isSicoobBank(result.banco));
      if (dup) {
        if (sicoobNames && window.confirm('Este arquivo já foi importado. Completar os nomes dos favorecidos que ainda estão sem detalhe, sem alterar valores ou conciliações?')) {
          const n = await enrichSicoob(result, schoolId, accountId);
          toast.success(`${n} descrição(ões) completada(s); nenhum lançamento novo.`); invalidate();
        } else toast.error(`Este arquivo já foi importado nesta conta em ${fmtDateTime(dup.created_at)}.`);
        return;
      }
      const selected = accounts.find(a => a.id === accountId);
      if (!selected) throw new Error('Conta não vinculada à empresa selecionada.');
      // Identity differences are warnings; destination access remains mandatory.
      let localCheck;
      try { localCheck = checkStatementIdentity(result.identity, registered(selected), schoolId, { warningOnly: true }); }
      catch (e) { throw new Error(`Destino: ${selected.nome} (empresa selecionada). ${e instanceof Error ? e.message : 'Identidade incompatível.'}`); }
      const server = await serverValidate(file, hash, 'validate', { schoolId, accountId }, { rows: result.transactions, metadata: { periodo_inicio: result.periodoInicio, periodo_fim: result.periodoFim } });
      if (!generation.current.current(run)) return;
      const identityWarnings: string[] = Array.isArray(server?.warnings) ? server.warnings : localCheck.warnings;
      result.avisos = [...result.avisos, ...identityWarnings.filter(w => !result.avisos.includes(w))];
      if (!result.transactions.length && !result.periodoFim) { toast.error('Nenhum lançamento reconhecido no arquivo. Prefira o OFX do banco (leitura exata); PDF de tela impressa não é legível.'); return; }
      if (!result.transactions.length) result.avisos = [...result.avisos, `Sem movimentação no período (${result.periodoInicio?.split('-').reverse().join('/') ?? '?'} a ${result.periodoFim.split('-').reverse().join('/')}). O extrato fica registrado e a conta passa a valer até essa data.`];
      const hashes = await computeDedupHashes(accountId, result.transactions);
      const existing = new Set<string>();
      const existingRow = new Map<string, { id: string; data: string; tipo: string; valor: number; descricao: string }>();
      for (let i = 0; i < hashes.length; i += 200) {
        const { data } = await db.from('bank_transactions').select('id, dedup_hash, data, tipo, valor, descricao').eq('account_id', accountId).in('dedup_hash', hashes.slice(i, i + 200));
        (data ?? []).forEach((r: any) => { existing.add(r.dedup_hash); existingRow.set(r.dedup_hash, r); });
      }
      // Linhas já gravadas que correspondem de fato a um lançamento deste arquivo (não podem ser usadas de novo).
      const claimed = new Set<string>();
      // Lançamentos cujo código do banco pertence a outro lançamento já gravado (Itaú/Bradesco renumeram a cada download).
      const collided = new Set<number>();
      // Código do banco reaproveitado em outro lançamento: só é duplicado se data, sentido, valor e descrição baterem.
      for (let i = 0; i < hashes.length; i++) {
        const t = result.transactions[i];
        const row = existingRow.get(hashes[i]);
        if (!row) continue;
        if (!t.bankRef || sameRefTx(row, t)) { claimed.add(row.id); continue; }
        existing.delete(hashes[i]);
        const alt = await refCollisionHash(accountId, t);
        hashes[i] = alt;
        const { data: altRow } = await db.from('bank_transactions').select('id').eq('account_id', accountId).eq('dedup_hash', alt).maybeSingle();
        if (altRow) { existing.add(alt); claimed.add(altRow.id); }
        else collided.add(i);
        t.bankRef = undefined; // não regravar o código antigo no lançamento novo
      }
      // PDF sem identificador do banco: não regravar o que já veio por outro arquivo (ex.: OFX)
      // com mesma data, valor e sentido — contando ocorrências, para não descartar lançamentos iguais legítimos.
      // Demais formatos sem identificador: a linha antiga pode ter outra "impressão digital" (leitura/encoding
      // diferente do mesmo extrato). Mesmo dia + sentido + valor + texto equivalente = já existe, uma por vez.
      if (result.formato !== 'pdf' || sicoobPdf) {
        const efet = result.transactions.map((t, i) => ({ t, i })).filter(x => !x.t.futuro && !x.t.bankRef && !existing.has(hashes[x.i]));
        if (efet.length) {
          const datas = efet.map(x => x.t.data).sort();
          const prev = await fetchAllRows<any>('bank_transactions', q => q.eq('account_id', accountId).eq('is_forecast', false).gte('data', datas[0]).lte('data', datas[datas.length - 1]), 1000, 'id, data, valor, tipo, descricao');
          const pool = new Map<string, { id: string; descricao: string }[]>();
          (prev ?? []).forEach((r: any) => { if (claimed.has(r.id)) return; const k = `${r.data}|${r.tipo}|${Number(r.valor).toFixed(2)}`; pool.set(k, [...(pool.get(k) ?? []), r]); });
          efet.forEach(({ t, i }) => {
            const ids = pool.get(`${t.data}|${t.tipo}|${t.valor.toFixed(2)}`);
            const pos = ids?.findIndex(r => sameBankEntryText(r.descricao ?? '', t.descricao)) ?? -1;
            if (ids && pos >= 0) { const [r] = ids.splice(pos, 1); claimed.add(r.id); existing.add(hashes[i]); }
          });
        }
      }
      if (result.formato === 'pdf' && !sicoobPdf) {
        const efet = result.transactions.map((t, i) => ({ t, i })).filter(x => !x.t.futuro && !x.t.bankRef && !existing.has(hashes[x.i]));
        if (efet.length) {
          const datas = efet.map(x => x.t.data).sort();
          const prev = await fetchAllRows<any>('bank_transactions', q => q.eq('account_id', accountId).eq('is_forecast', false).gte('data', datas[0]).lte('data', datas[datas.length - 1]), 1000, 'data, valor, tipo');
          const disp = new Map<string, number>();
          (prev ?? []).forEach((r: any) => { const k = `${r.data}|${r.tipo}|${Number(r.valor).toFixed(2)}`; disp.set(k, (disp.get(k) ?? 0) + 1); });
          // Descontar os que já casaram por hash (mesmo arquivo reenviado).
          result.transactions.forEach((t, i) => { if (existing.has(hashes[i]) && !t.futuro) { const k = `${t.data}|${t.tipo}|${t.valor.toFixed(2)}`; disp.set(k, (disp.get(k) ?? 0) - 1); } });
          efet.forEach(({ t, i }) => { const k = `${t.data}|${t.tipo}|${t.valor.toFixed(2)}`; const n = disp.get(k) ?? 0; if (n > 0) { existing.add(hashes[i]); disp.set(k, n - 1); } });
        }
      }
      // OFX/CSV com identificador do banco: o mesmo lançamento pode já ter entrado por um PDF (sem identificador).
      // Casa por data + valor + sentido com linhas sem bank_ref, uma correspondência por vez, e guarda o vínculo
      // para gravar o identificador na linha antiga ao confirmar.
      const linkRefs: { id: string; bankRef: string; replace?: boolean; expectedBankRef?: string }[] = [];
      // Mesmo número do banco já gravado na conta (ex.: linha vinda do PDF que recebeu o identificador depois) = já existe.
      {
        const comRef = result.transactions.map((t, i) => ({ t, i })).filter(x => x.t.bankRef && !existing.has(hashes[x.i]));
        if (comRef.length) {
          const refs = Array.from(new Set(comRef.map(x => x.t.bankRef!)));
          const achados = new Set<string>();
          for (let k = 0; k < refs.length; k += 200) {
            const { data: rows } = await db.from('bank_transactions').select('bank_ref, data, valor, tipo').eq('account_id', accountId).in('bank_ref', refs.slice(k, k + 200));
            (rows ?? []).forEach((r: any) => r.bank_ref && achados.add(`${r.bank_ref}|${r.data}|${r.tipo}|${Number(r.valor).toFixed(2)}`));
          }
          comRef.forEach(({ t, i }) => { if (achados.has(`${t.bankRef}|${t.data}|${t.tipo}|${t.valor.toFixed(2)}`)) existing.add(hashes[i]); });
        }
      }
      if (result.formato !== 'pdf') {
        const cand = result.transactions.map((t, i) => ({ t, i })).filter(x => !x.t.futuro && x.t.bankRef && !existing.has(hashes[x.i]));
        if (cand.length) {
          const datas = cand.map(x => x.t.data).sort();
          const semRef = await fetchAllRows<any>('bank_transactions', q => q.eq('account_id', accountId).eq('is_forecast', false).is('bank_ref', null).gte('data', datas[0]).lte('data', datas[datas.length - 1]), 1000, 'id, data, valor, tipo');
          const pool = new Map<string, string[]>();
          (semRef ?? []).forEach((r: any) => { const k = `${r.data}|${r.tipo}|${Number(r.valor).toFixed(2)}`; pool.set(k, [...(pool.get(k) ?? []), r.id]); });
          cand.forEach(({ t, i }) => { const k = `${t.data}|${t.tipo}|${t.valor.toFixed(2)}`; const ids = pool.get(k); if (ids?.length) { existing.add(hashes[i]); linkRefs.push({ id: ids.shift()!, bankRef: t.bankRef! }); } });
        }
        // Bancos (ex.: Bradesco) renumeram o FITID a cada download — e o código antigo pode ir para OUTRO lançamento.
        // Casa por data + valor + sentido + descrição com linhas ainda não reconhecidas neste arquivo,
        // consumindo cada linha existente uma única vez (repetições legítimas continuam entrando).
        const cand2 = result.transactions.map((t, i) => ({ t, i })).filter(x => !x.t.futuro && (x.t.bankRef || collided.has(x.i)) && !existing.has(hashes[x.i]));
        if (cand2.length) {
          const datas = cand2.map(x => x.t.data).sort();
          const comRefRows = await fetchAllRows<any>('bank_transactions', q => q.eq('account_id', accountId).eq('is_forecast', false).not('bank_ref', 'is', null).gte('data', datas[0]).lte('data', datas[datas.length - 1]), 1000, 'id, data, valor, tipo, descricao, bank_ref');
          // Mesmo dia + sentido + valor; a descrição pode mudar entre PDF e OFX (hífen, "TRANSF.AUTORIZ.ENTRE C/C" × "TRANSF CC PARA CC",
          // "RESG AUTOMATICO" × "RESG/VENCTO CDB"): casa pelas palavras-chave, nunca juntando pessoas diferentes.
          const linked = new Set(linkRefs.map(l => l.id));
          const pool = new Map<string, { id: string; descricao: string; bankRef: string }[]>();
          (comRefRows ?? []).filter((r: any) => !claimed.has(r.id) && !linked.has(r.id)).forEach((r: any) => {
            const k = `${r.data}|${r.tipo}|${Number(r.valor).toFixed(2)}`; pool.set(k, [...(pool.get(k) ?? []), { id: r.id, descricao: r.descricao ?? '', bankRef: r.bank_ref }]);
          });
          let renumerados = 0;
          // Primeiro os textos idênticos, depois os parecidos — para não "roubar" a linha certa de outro lançamento igual.
          const tryMatch = (strict: boolean) => cand2.forEach(({ t, i }) => {
            if (existing.has(hashes[i])) return;
            const ids = pool.get(`${t.data}|${t.tipo}|${t.valor.toFixed(2)}`);
            if (!ids?.length) return;
            const pos = ids.findIndex(r => strict ? normalizeDesc(r.descricao) === normalizeDesc(t.descricao) : sameBankEntryText(r.descricao, t.descricao));
            if (pos < 0) return;
            const [{ id, bankRef }] = ids.splice(pos, 1); claimed.add(id); existing.add(hashes[i]); renumerados++;
            if (t.bankRef) linkRefs.push({ id, bankRef: t.bankRef, replace: true, expectedBankRef: bankRef });
          });
          tryMatch(true); tryMatch(false);
          if (renumerados) result.avisos = [...(result.avisos ?? []), `${renumerados} lançamento(s) já existiam com código diferente do banco (o banco renumera a cada download) e não serão gravados de novo.`];
        }
      }
      const { data: acc } = await db.from('bank_accounts').select('*').eq('id', accountId).maybeSingle();
      const pats = patterns?.all ?? DEFAULT_AUTO_INVEST_PATTERNS;
      const own = ownNames.map(n => n.padrao);
      const kinds = result.transactions.map(t => {
        const k: MovementKind = acc?.has_auto_invest ? detectMovementKind(t.descricao, t.tipo, pats) : 'normal';
        return k === 'normal' && detectOwnTransfer(t.descricao, own) ? 'transferencia' : k;
      });
      // Cobrança do BB: o extrato do próprio dia traz o valor sem a tarifa; o seguinte traz o valor cheio + tarifa.
      // A linha provisória já gravada será trocada pela definitiva no servidor — aqui só avisa e acerta o saldo esperado.
      let provisional: ReturnType<typeof findProvisionalCharges> = [];
      const fileCharges = result.transactions.filter(t => !t.futuro && t.tipo === 'entrada' && isBbCharge(t.descricao)).map(t => ({ data: t.data, valor: t.valor }));
      {
        const novas = result.transactions.map((t, i) => ({ t, i })).filter(x => !x.t.futuro && !existing.has(hashes[x.i]) && kinds[x.i] === 'normal'
          && ((x.t.tipo === 'entrada' && isBbCharge(x.t.descricao)) || (x.t.tipo === 'saida' && isBbChargeFee(x.t.descricao))));
        const dias = Array.from(new Set(novas.filter(x => x.t.tipo === 'entrada').map(x => x.t.data)));
        if (dias.length && result.periodoFim) {
          const gravadas = await fetchAllRows<any>('bank_transactions', q => q.eq('account_id', accountId).eq('is_forecast', false).eq('movement_kind', 'normal').is('transfer_pair_id', null).is('manual_pair_id', null).in('data', dias), 1000, 'id, data, tipo, valor, descricao, import_id');
          const impIds = Array.from(new Set((gravadas ?? []).map((r: any) => r.import_id).filter(Boolean))) as string[];
          const fimPorImport = new Map<string, string | null>();
          for (let k = 0; k < impIds.length; k += 200) {
            const { data: imps } = await db.from('bank_statement_imports').select('id, periodo_fim').in('id', impIds.slice(k, k + 200));
            (imps ?? []).forEach((r: any) => fimPorImport.set(r.id, r.periodo_fim));
          }
          const rows: ChargeRow[] = [
            ...(gravadas ?? []).map((r: any) => ({ id: r.id, data: r.data, tipo: r.tipo, valor: Number(r.valor), descricao: r.descricao ?? '', importId: r.import_id, periodoFim: fimPorImport.get(r.import_id) })),
            ...novas.filter(x => dias.includes(x.t.data)).map(x => ({ id: `novo-${x.i}`, data: x.t.data, tipo: x.t.tipo, valor: x.t.valor, descricao: x.t.descricao, importId: 'arquivo', periodoFim: result.periodoFim })),
          ];
          provisional = findProvisionalCharges(rows, { importId: 'arquivo', charges: fileCharges }).filter(m => m.newId.startsWith('novo-') && !m.oldId.startsWith('novo-'));
          if (provisional.length) result.avisos = [...(result.avisos ?? []), `${provisional.length} cobrança(s) provisória(s) do Banco do Brasil será(ão) substituída(s) pelo valor definitivo: ${provisional.map(m => `${m.data.split('-').reverse().join('/')} ${fmtBRL(m.oldValor)} → ${fmtBRL(m.newValor)} (tarifa ${fmtBRL(m.tarifa)})`).join('; ')}. A conciliação já feita é mantida.`];
        }
      }
      // Agendado que o banco trocou depois (valor definitivo diferente, ou data mudada): o extrato OFX cobre o dia inteiro,
      // então a linha gravada que não aparece mais nele deixou de existir no banco. Troca só com certeza (servidor decide); o resto é aviso.
      let movS = 0;
      if (result.formato === 'ofx') {
        const hoje = todayBankDay();
        const feitas = result.transactions.filter(t => !t.futuro && t.data < hoje);
        if (feitas.length) {
          const first = feitas.reduce((m, t) => (t.data < m ? t.data : m), feitas[0].data);
          const gravadas = await fetchAllRows<any>('bank_transactions', q => q.eq('account_id', accountId).eq('is_forecast', false).gte('data', first).lt('data', hoje), 1000, 'id, data, tipo, valor, descricao, recon_status, movement_kind, transfer_pair_id, manual_pair_id, import_id');
          const impIds = Array.from(new Set((gravadas ?? []).map((r: any) => r.import_id).filter(Boolean))) as string[];
          const sentBy = new Map<string, string>();
          for (let k = 0; k < impIds.length; k += 200) {
            const { data: imps } = await db.from('bank_statement_imports').select('id, created_at').in('id', impIds.slice(k, k + 200));
            (imps ?? []).forEach((r: any) => sentBy.set(r.id, new Date(new Date(r.created_at).getTime() - 3 * 3600_000).toISOString().slice(0, 10)));
          }
          const sup = findSupersededScheduled(
            (gravadas ?? []).map((r: any) => ({ id: r.id, data: r.data, tipo: r.tipo, valor: Number(r.valor), descricao: r.descricao ?? '', reconStatus: r.recon_status, movementKind: r.movement_kind, paired: !!(r.transfer_pair_id || r.manual_pair_id), sentDay: sentBy.get(r.import_id) ?? null })),
            result.transactions.map((t, i) => ({ data: t.data, tipo: t.tipo, valor: t.valor, descricao: t.descricao, isNew: !t.futuro && !existing.has(hashes[i]) })), hoje);
          const dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
          if (sup.replace.length) {
            result.avisos = [...(result.avisos ?? []), `${sup.replace.length} lançamento(s) agendado(s) será(ão) substituído(s) pelo valor definitivo do banco: ${sup.replace.map(m => `${dm(m.data)} ${fmtBRL(m.oldValor)} → ${fmtBRL(m.newValor)}`).join('; ')}.`];
            const tipoDe = new Map((gravadas ?? []).map((r: any) => [r.id, r.tipo as string]));
            movS = sup.replace.reduce((a, m) => a + (tipoDe.get(m.oldId) === 'entrada' ? 1 : -1) * m.oldValor, 0);
          }
          if (sup.missing.length) {
            const lista = sup.missing.slice(0, 8).map(m => `${dm(m.data)} ${m.tipo === 'entrada' ? 'entrada' : 'saída'} ${fmtBRL(m.valor)} "${(m.descricao ?? '').slice(0, 40)}"`).join('; ');
            result.avisos = [...(result.avisos ?? []), `Atenção: ${sup.missing.length} lançamento(s) gravado(s) não aparece(m) mais neste extrato, que cobre o mesmo período. O banco pode ter mudado a data ou o valor e eles podem estar repetidos: ${lista}${sup.missing.length > 8 ? '; …' : ''}. Nada foi removido; confira antes de conciliar.`];
          }
        }
      }
      // Saldo em conta esperado = saldo inicial + movimento já gravado + movimento novo deste arquivo.
      let saldoCalc: number | undefined;
      if (acc && result.saldoFinalInformado !== undefined && result.saldoComAplicacaoInformado === undefined && result.periodoFim) {
        const fim = result.periodoFim; const ini = acc.saldo_inicial_data;
        const gravados = await fetchAllRows<any>('bank_transactions', q => { let b = q.eq('account_id', accountId).eq('is_forecast', false).lte('data', fim); if (ini) b = b.gt('data', ini); return b; }, 1000, 'valor, tipo');
        const movG = (gravados ?? []).reduce((a: number, r: any) => a + (r.tipo === 'entrada' ? 1 : -1) * Number(r.valor), 0);
        const movN = result.transactions.reduce((a, t, i) => (t.futuro || t.data > fim || existing.has(hashes[i]) || (acc.saldo_inicial_data && t.data <= acc.saldo_inicial_data)) ? a : a + (t.tipo === 'entrada' ? t.valor : -t.valor), 0);
        // A linha provisória sai quando a definitiva entra: não pode contar duas vezes no saldo esperado.
        const movP = provisional.reduce((a, m) => (m.data <= fim && (!ini || m.data > ini)) ? a + m.oldValor : a, 0);
        // Agendado que será trocado pelo definitivo também não conta duas vezes.
        saldoCalc = Math.round((Number(acc.saldo_inicial ?? 0) + movG + movN - movP - movS) * 100) / 100;
      }
      // Saldo do banco que já conta lançamentos com data depois do fim do extrato (Caixa no sábado com débito de segunda):
      // se fecha em centavos, o saldo do fim do período é o calculado e a comparação não acusa diferença falsa.
      if (acc && !acc.has_auto_invest && saldoCalc !== undefined && result.saldoFinalInformado !== undefined && result.periodoFim) {
        const fim = result.periodoFim;
        const hit = balanceBeforeLaterRows(saldoCalc, result.saldoFinalInformado, result.transactions.filter(t => t.data > fim).map(t => ({ data: t.data, tipo: t.tipo, valor: t.valor })));
        if (hit) {
          const br = (d: string) => d.split('-').reverse().join('/');
          result.avisos = [...(result.avisos ?? []), `O saldo do banco (${fmtBRL(result.saldoFinalInformado)}) já conta lançamentos com data até ${br(hit.day)}. Para ${br(fim)} vale ${fmtBRL(hit.saldoNoFim)}, que confere com os lançamentos.`];
          result.saldoFinalInformado = hit.saldoNoFim;
        }
      }
      // Arquivo de outra conta da mesma empresa: todas as linhas já existem lá e nem todas existem aqui. Só avisa e pede confirmação.
      let otherAccount: string | undefined;
      {
        const linhas = result.transactions.map((t, i) => ({ t, i })).filter(x => !x.t.futuro);
        const jaAqui = linhas.filter(x => existing.has(hashes[x.i])).length;
        const outras = accounts.filter(a => a.id !== accountId && !(a as any).is_virtual);
        if (linhas.length >= MIN_LINES_FOR_WRONG_ACCOUNT && jaAqui < linhas.length && outras.length) {
          const datas = linhas.map(x => x.t.data).sort();
          const rows = await fetchAllRows<any>('bank_transactions', q => q.eq('school_id', schoolId).in('account_id', outras.map(a => a.id)).eq('is_forecast', false).gte('data', datas[0]).lte('data', datas[datas.length - 1]), 1000, 'id, account_id, data, tipo, valor, descricao');
          const hit = likelyOtherAccount(linhas.map(x => ({ data: x.t.data, tipo: x.t.tipo, valor: x.t.valor, descricao: x.t.descricao })), jaAqui,
            outras.map(a => ({ accountId: a.id, nome: a.nome, rows: (rows ?? []).filter((r: any) => r.account_id === a.id).map((r: any) => ({ data: r.data, tipo: r.tipo, valor: Number(r.valor), descricao: r.descricao ?? '' })) })));
          if (hit) {
            otherAccount = hit.nome;
            result.avisos = [...(result.avisos ?? []), `Atenção: este arquivo parece ser da conta "${hit.nome}" — todos os ${linhas.length} lançamentos dele já existem lá. Confira a conta escolhida antes de confirmar.`];
          }
        }
      }
      // Bradesco OFX com aplicação: o saldo do arquivo é o total (conta + aplicação). Em conta = calculado.
      // Reconhece pelo nome cadastrado na conta OU pelo código do banco no arquivo (BANKID 237) — contas sem o banco preenchido
      // (ex.: Fazenda Rio Grande) tinham o total gravado como "em conta" e o aplicado somado por cima.
      const isBradesco = /bradesco/i.test(String(acc?.banco ?? '')) || /^0*237$/.test(String(result.banco ?? '').trim()) || /bradesco/i.test(String(result.banco ?? ''));
      if (acc?.has_auto_invest && isBradesco && saldoCalc !== undefined && result.saldoFinalInformado! - saldoCalc >= 0.01) {
        result.avisos = [...(result.avisos ?? []), `Saldo do arquivo (${fmtBRL(result.saldoFinalInformado!)}) tratado como total com aplicação: em conta ${fmtBRL(saldoCalc)}.`];
        result.saldoComAplicacaoInformado = result.saldoFinalInformado;
        result.saldoFinalInformado = saldoCalc;
      }
      if (acc?.has_auto_invest && result.formato === 'ofx' && result.saldoComAplicacaoInformado === undefined && !isBradesco) {
        result.avisos = [...(result.avisos ?? []), 'Este OFX não traz saldo aplicado. Para registrar o aplicado, envie também o PDF do extrato ou informe o saldo pela opção autorizada no histórico.'];
      }
      if (!generation.current.current(run) || destination.current.schoolId !== schoolId || destination.current.accountId !== accountId) return;
      result.avisos = reviewWarnings(result.avisos, coverageWarnings(imports.filter(i => i.account_id === accountId).map(i => ({ from: i.periodo_inicio, to: i.periodo_fim })), { from: result.periodoInicio, to: result.periodoFim }), [balanceWarning(result.saldoComAplicacaoInformado === undefined ? result.saldoFinalInformado : undefined, saldoCalc, result.periodoFim)].filter(Boolean) as string[]);
      setReviewOpen(result.avisos.length > 0 && !result.bloqueiaImportacao);
      setPreview({ schoolId, accountId, generation: run, file, hash, result, hashes, existing, kinds, linkRefs, saldoAplicado: '', saldoCalc, fileCharges, otherAccount, sicoobPdf, learn: server?.learn ?? null, learnOk: !!server?.learn, suggestAccountId: server?.suggestAccountId });
    } catch (e: any) {
      if (/aba Cartões/.test(e?.message ?? '')) setTypeWarning({ file, message: e.message });
      else toast.error(e.message ?? 'Erro ao ler o arquivo');
    } finally { if (generation.current.current(run)) setBusy(false); }
  };

  useEffect(() => {
    const f = pendingFile.current;
    if (!f || !accountId) return;
    pendingFile.current = null; onFile(f);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  const confirmImport = async (reviewed = false) => {
    if (!preview) return;
    if (!generation.current.current(preview.generation) || preview.schoolId !== schoolId || preview.accountId !== accountId) { setPreview(null); return toast.error('Destino mudou. Selecione o arquivo novamente.'); }
    if (preview.result.bloqueiaImportacao) {
      toast.error('A importação está bloqueada porque a leitura não fecha com o saldo do banco.');
      return;
    }
    if (preview.result.avisos.length && !reviewed) { setReviewOpen(true); return; }
    setBusy(true);
    const { file, hash, result, hashes, existing, kinds } = preview;
    try {
      const selected = accounts.find(a => a.id === preview.accountId);
      if (!selected) throw new Error('Conta selecionada não encontrada.');
      checkStatementIdentity(result.identity, registered(selected), preview.schoolId, { warningOnly: true });
      if (await fileHash(file) !== hash) throw new Error('Arquivo mudou. Faça nova conferência.');
      const entradas = result.transactions.filter(t => t.tipo === 'entrada').reduce((s, t) => s + t.valor, 0);
      const saidas = result.transactions.filter(t => t.tipo === 'saida').reduce((s, t) => s + t.valor, 0);
      const novos = result.transactions.map((t, i) => ({ t, h: hashes[i], k: kinds[i] })).filter(x => !existing.has(x.h));
      if (!generation.current.current(preview.generation) || destination.current.schoolId !== preview.schoolId || destination.current.accountId !== preview.accountId) throw new Error('Destino mudou. Faça nova conferência.');
      const imp = await serverValidate(file, hash, 'confirm', { schoolId: preview.schoolId, accountId: preview.accountId }, {
        metadata: { periodo_inicio: result.periodoInicio ?? null, periodo_fim: result.periodoFim ?? null, total_linhas: result.transactions.length,
          duplicadas: result.transactions.length - novos.length, total_entradas: entradas, total_saidas: saidas,
          saldo_final_informado: result.saldoFinalInformado ?? null, saldo_aplicado_informado: result.saldoComAplicacaoInformado ?? null, saldo_retido_informado: result.saldoRetidoInformado ?? null, cobrancas_arquivo: (preview.fileCharges ?? []).slice(0, 2000),
          linhas_arquivo: result.formato === 'ofx' ? result.transactions.filter(t => !t.futuro).slice(0, 5000).map(t => ({ data: t.data, tipo: t.tipo, valor: t.valor })) : undefined },
        rows: novos.map(({ t, h, k }) => ({ data: t.data, descricao: t.descricao, valor: t.valor, tipo: t.tipo, bank_ref: t.bankRef ?? null, dedup_hash: h, movement_kind: k, is_forecast: !!t.futuro })),
        links: preview.linkRefs ?? [],
        learnIdentity: !!(preview.learn && preview.learnOk),
        warningsAcknowledged: reviewed, reviewWarnings: result.avisos,
      });
      if (imp.needsReview) { setPreview({ ...preview, result: { ...result, avisos: reviewWarnings(result.avisos, imp.warnings) } }); setReviewOpen(true); return; }
      setReviewOpen(false);
      if (preview.sicoobPdf || (result.formato === 'ofx' && isSicoobBank(result.banco))) {
        try { const n = await enrichSicoob(result, preview.schoolId, preview.accountId); if (n) toast.info(`${n} nome(s) completado(s) em lançamentos já existentes`); }
        catch (e: any) { toast.warning(e.message); }
      }
      if (imp?.ignoredBeforeStart) toast.info(`${imp.ignoredBeforeStart} lançamento(s) anteriores ao início do acompanhamento foram ignorados`, { duration: 10000 });
      if (imp?.replacedScheduled) toast.info(`${imp.replacedScheduled} lançamento(s) agendado(s) substituído(s) pelo valor definitivo do banco`, { duration: 10000 });
      if (imp?.replacedCharges) toast.info(`${imp.replacedCharges} cobrança(s) provisória(s) do Banco do Brasil substituída(s) pelo valor definitivo`, { duration: 10000 });
      try { const np = await autoPairTransfers(schoolId); if (np) toast.info(`${np} transferência(s) entre contas pareadas com a outra ponta`); } catch { /* pareamento é opcional */ }
      const { data: counts } = await db.from('bank_statement_imports').select('inseridas,duplicadas').eq('id', imp.id).eq('account_id', preview.accountId).eq('school_id', preview.schoolId).maybeSingle();
      { const autoN = novos.filter(n => n.k === 'auto_aplicacao' || n.k === 'auto_resgate').length;
        const trN = novos.filter(n => n.k === 'transferencia').length; if (trN) toast.info(`${trN} lançamento(s) pré-marcados como transferência entre contas`);
        toast.success(counts ? `${counts.inseridas} lançamentos importados · ${counts.duplicadas} já existiam` : 'Importação confirmada. Confira as quantidades no histórico.',
          autoN && onViewAuto ? { duration: 10000, action: { label: 'Ver', onClick: () => onViewAuto(imp.id, result.transactions.reduce((m, t) => t.data < m ? t.data : m, '9999-12-31'), result.transactions.reduce((m, t) => t.data > m ? t.data : m, '0000-01-01')) } } : undefined); }
      // Extrato com depósito de cartão: a planilha de recebimentos do dia é obrigatória — pede na hora se ainda não chegou.
      try {
        const nCartao = novos.filter(n => !n.t.futuro && n.t.tipo === 'entrada' && isCardDepositText(n.t.descricao)).length;
        if (nCartao > 0) {
          const { data: req } = await db.rpc('card_sheets_required', { _school: preview.schoolId, _day: todaySaoPaulo() });
          if (((req ?? []) as any[]).some(r => !r.sent)) setCardAsk(nCartao);
        }
      } catch { /* o aviso é complementar; a tarefa do dia continua cobrando */ }
      setPreview(null); invalidate();
    } catch (e: any) {
      toast.error(e.message ?? 'Erro ao importar');
    } finally { setBusy(false); }
  };

  const { data: deleteReconCount = 0 } = useQuery({
    queryKey: ['bank-import-recon-count', deleteId],
    enabled: !!deleteId,
    queryFn: async () => {
      const { count } = await db.from('bank_transactions').select('id', { count: 'exact', head: true }).eq('import_id', deleteId).eq('recon_status', 'conciliado');
      return count ?? 0;
    },
  });

  const deleteImport = async () => {
    const imp = imports.find(i => i.id === deleteId);
    if (!imp) return;
    const { error } = await db.from('bank_statement_imports').delete().eq('id', imp.id);
    if (error) return toast.error(error.message);
    if (imp.file_path) await supabase.storage.from('bank-statements').remove([imp.file_path]);
    toast.success('Importação e lançamentos vinculados excluídos'); setDeleteId(null); invalidate();
  };

  const download = async (path: string | null) => {
    if (!path) return;
    const { data, error } = await supabase.storage.from('bank-statements').createSignedUrl(path, 60);
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, '_blank');
  };

  const locked = !!form?.id && !isSuperAdmin && !!accounts.find(a => a.id === form.id)?.identity_verified;
  const p = preview?.result;
  const pEnt = p?.transactions.filter(t => t.tipo === 'entrada').reduce((s, t) => s + t.valor, 0) ?? 0;
  const pSai = p?.transactions.filter(t => t.tipo === 'saida').reduce((s, t) => s + t.valor, 0) ?? 0;

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">Contas</h3>
          <Button size="sm" onClick={() => setForm({ ...emptyForm })}><Plus className="mr-1 h-4 w-4" />Nova conta</Button>
        </div>
        {accounts.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma conta cadastrada.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Conta</th><th>Banco</th><th>Ag./Conta</th><th className="text-right">Saldo inicial</th><th>Data do saldo</th><th /></tr></thead>
            <tbody>
              {accounts.map(a => (
                <tr key={a.id} className={`border-t border-border ${a.ativa ? '' : 'opacity-50'}`}>
                  <td className="py-2 font-medium">{a.nome}{a.identity_verified && <span className="ml-1 rounded bg-success/15 px-1.5 text-[10px] font-semibold text-success" title="Banco, agência e conta conferidos pelo extrato. Arquivo de outra conta gera aviso.">Conta conferida</span>}{a.extrato_esporadico && <span className="ml-1 rounded bg-warning/15 px-1.5 text-[10px] font-semibold text-warning-foreground">Extrato esporádico</span>}{a.has_auto_invest && <span className="ml-1 rounded bg-info/15 px-1.5 text-[10px] font-semibold text-info">Aplicação automática · {fmtBRL(Number(a.auto_invest_saldo_inicial ?? 0))}</span>}</td><td>{a.banco}</td><td>{[a.agencia, a.conta].filter(Boolean).join(' / ')}</td>
                  <td className="text-right tabular-nums">{fmtBRL(Number(a.saldo_inicial))}</td><td>{fmtDate(a.saldo_inicial_data)}</td>
                  <td className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setForm({ id: a.id, nome: a.nome, banco: a.banco, agencia: a.agencia ?? '', conta: a.conta ?? '', bankCode: a.bank_code ?? '', holderDocument: a.holder_document ?? '', holderEntityId: a.holder_entity_id ?? '', saldo: String(a.saldo_inicial).replace('.', ','), saldoData: a.saldo_inicial_data ?? '', auto: !!a.has_auto_invest, autoSaldo: String(a.auto_invest_saldo_inicial ?? 0).replace('.', ','), autoData: a.auto_invest_saldo_data ?? '', esporadico: !!a.extrato_esporadico })}><Pencil className="h-4 w-4" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleActive(a)}>{a.ativa ? 'Desativar' : 'Ativar'}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-muted-foreground">O saldo inicial é o saldo da conta no fim do dia informado. Lançamentos até essa data já estão contidos nele.</p>
      </section>

      {isSuperAdmin && enforced !== null && <div className="flex flex-wrap items-center gap-2 text-sm"><span>{enforced ? 'Proteção completa ativa' : 'Transição: a tela antiga permanece disponível'}</span>{!enforced && <Button size="sm" variant="outline" onClick={activateGuard}>Ativar proteção após publicação</Button>}</div>}
      <InterApiPanel schoolId={schoolId} accounts={accounts} onSynced={invalidate} />
      <OlistErpPanel schoolId={schoolId} accounts={accounts} />
      <AcquirerPanels schoolId={schoolId} />

      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-1 text-sm font-semibold text-foreground">Descrições de aplicação automática</h3>
        <p className="mb-2 text-xs text-muted-foreground">Nas contas com aplicação automática, lançamentos com estas descrições viram "Aplicação automática": mexem só na divisão entre saldo em conta e aplicado, e ficam fora de entradas e saídas.</p>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_AUTO_INVEST_PATTERNS.map(p => <span key={p} className="rounded bg-muted px-2 py-0.5 text-xs">{p}</span>)}
          {patterns?.custom.map(p => <span key={p.id} className="inline-flex items-center gap-1 rounded bg-info/15 px-2 py-0.5 text-xs text-info">{p.padrao}<button onClick={() => removePattern(p.id)} aria-label="Remover">×</button></span>)}
        </div>
        <div className="mt-2 flex gap-2"><Input className="max-w-xs" value={newPattern} onChange={e => setNewPattern(e.target.value)} placeholder="Ex.: APLICACAO CDB AUT" /><Button size="sm" variant="outline" onClick={addPattern}>Adicionar</Button></div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-1 text-sm font-semibold text-foreground">Nomes da própria empresa (transferência entre contas)</h3>
        <p className="mb-2 text-xs text-muted-foreground">Lançamentos cuja descrição cita um destes nomes entram pré-marcados como "Transferência entre contas": continuam no saldo de cada conta, mas não são receita nem despesa. Use a razão social completa (ex.: "pegorer idiomas") para não pegar pessoas ou outras empresas com o mesmo sobrenome.</p>
        <div className="flex flex-wrap gap-1.5">
          {ownNames.length === 0 && <span className="text-xs text-muted-foreground">Nenhum nome cadastrado.</span>}
          {ownNames.map(p => <span key={p.id} className="inline-flex items-center gap-1 rounded bg-info/15 px-2 py-0.5 text-xs text-info">{p.padrao}<button onClick={() => removeOwn(p.id)} aria-label="Remover">×</button></span>)}
        </div>
        <div className="mt-2 flex flex-wrap gap-2"><Input className="max-w-xs" value={newOwn} onChange={e => setNewOwn(e.target.value)} placeholder="Ex.: pegorer idiomas" /><Button size="sm" variant="outline" onClick={addOwn}>Adicionar</Button>
          {ownCandidates.length > 0 && <Button size="sm" disabled={setKindM.isPending} onClick={applyOwnToExisting}>Marcar {ownCandidates.length} lançamento(s) já importados</Button>}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold text-foreground">Importar extrato original</h3>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-60"><Label className="text-xs">Conta do extrato</Label>
            <Select value={accountId} onValueChange={id => { generation.current.invalidate(); setPreview(null); setAccountId(id); }}>
              <SelectTrigger><SelectValue placeholder="Escolha a conta" /></SelectTrigger>
              <SelectContent>{accounts.filter(a => a.ativa).map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <label className={`inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground ${busy || !accountId ? 'pointer-events-none opacity-50' : ''}`}>
            <Upload className="h-4 w-4" />{busy ? 'Lendo…' : 'Escolher arquivo (OFX, CSV, Excel, PDF)'}
            <input type="file" className="hidden" accept=".ofx,.csv,.txt,.xlsx,.xls,.pdf" onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <Button variant="outline" size="sm" onClick={() => {
            const selected = accounts.find(a => a.id === accountId);
            if (!selected) return toast.error('Selecione uma conta antes de baixar o modelo.');
            const buffer = buildBankTemplateXlsx(registered(selected));
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'modelo-extrato.xlsx'; a.click(); URL.revokeObjectURL(a.href);
          }}><Download className="mr-1 h-4 w-4" />Baixar modelo Excel</Button>
          {isSuperAdmin && <Button variant="outline" size="sm" disabled={!accountId || busy} onClick={informManualBalance}>Informar saldo da conta numa data</Button>}
        </div>
        <p className="mt-2 rounded-md border border-warning/40 bg-warning/10 p-2 text-sm font-medium text-foreground">Extratos e planilhas de cartões são enviados todos os dias.</p>
        <p className="mt-2 text-xs text-muted-foreground">Aceita OFX, CSV, Excel e PDF (inclusive com senha ou por imagem), como antes. Ninguém precisa digitar agência e conta: no primeiro envio a plataforma lê esses dados no arquivo e pede só a confirmação. Se o arquivo indicar outra conta ou empresa, uma tela avisa e permite conferir o destino ou continuar. A conta não é trocada sem sua escolha. Se não der para conferir, aparece só um aviso. Use "Informar saldo" apenas como último recurso: o valor serve só como saldo conferido e não cria lançamentos.</p>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold text-foreground">Histórico de importações</h3>
        {imports.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma importação.</p> : (
          <ul className="space-y-2">
            {imports.map(i => (
              <li key={i.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/30 p-3">
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-medium">{i.file_name} <span className="text-xs text-muted-foreground">· {accName.get(i.account_id)}</span></p>
                    <p className="text-xs text-muted-foreground">
                      {i.formato.toUpperCase()} · {fmtDate(i.periodo_inicio)} a {fmtDate(i.periodo_fim)} · {i.inseridas} novos, {i.duplicadas} já existiam · entradas {fmtBRL(Number(i.total_entradas))} · saídas {fmtBRL(Number(i.total_saidas))} · {fmtDateTime(i.created_at)}
                    </p>
                    {i.upload_alerts?.warnings?.length ? <details className="mt-1 text-xs text-warning"><summary>Enviado com {i.upload_alerts.warnings.length} aviso(s)</summary><ul className="space-y-1">{i.upload_alerts.warnings.map(w => <li key={w}>{w}</li>)}</ul></details> : null}
                    {(autoByImport.get(i.id) ?? 0) > 0 && (
                      <p className="mt-1 text-xs">{autoByImport.get(i.id)} linha(s) marcadas como aplicação automática{onViewAuto && <Button size="sm" variant="link" className="h-auto p-0 pl-2 text-xs" onClick={() => onViewAuto(i.id, i.periodo_inicio ?? '0000-01-01', i.periodo_fim ?? '9999-12-31')}>Ver e conferir</Button>}</p>
                    )}
                  </div>
                </div>
                <div className="flex">
                  {i.saldo_final_informado != null && (
                    <Button size="sm" variant="ghost" title="Informar saldo aplicado (quando o arquivo não traz)" onClick={async () => {
                      const atual = i.saldo_aplicado_informado != null ? Number(i.saldo_aplicado_informado) - Number(i.saldo_final_informado) : null;
                      const v = window.prompt(`Saldo aplicado em ${fmtDate(i.periodo_fim)} (deixe vazio para voltar ao cálculo automático):`, atual != null ? String(atual.toFixed(2)).replace('.', ',') : '');
                      if (v === null) return;
                      const total = v.trim() === '' ? null : Math.round((Number(i.saldo_final_informado) + parseBRNumber(v)) * 100) / 100;
                      const { error } = await db.from('bank_statement_imports').update({ saldo_aplicado_informado: total }).eq('id', i.id);
                      if (error) return toast.error(error.message);
                      toast.success(total == null ? 'Aplicado volta a ser calculado' : 'Saldo aplicado salvo'); invalidate();
                    }}><PiggyBank className="h-4 w-4" /></Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => download(i.file_path)} title="Baixar arquivo original"><Download className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" className="hover:text-destructive" onClick={() => setDeleteId(i.id)} title="Excluir importação"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={!!form} onOpenChange={o => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{form?.id ? 'Editar conta' : 'Nova conta'}</DialogTitle></DialogHeader>
          {form && (
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label>Nome</Label><Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Sicredi principal" /></div>
              <div className="col-span-2"><Label>Banco</Label><Input disabled={locked} value={form.banco} onChange={e => setForm({ ...form, banco: e.target.value })} placeholder="Ex.: Stone, Banco do Brasil" />{locked && <p className="mt-1 text-xs text-muted-foreground">Banco, agência e conta foram conferidos pelo extrato. Só a proprietária pode alterar.</p>}</div>
              <div><Label>Código do banco (automático para banco conhecido)</Label><Input disabled={locked} maxLength={3} value={form.bankCode} onChange={e => setForm({ ...form, bankCode: e.target.value })} placeholder="237" /></div>
              <div><Label>CPF/CNPJ autorizado do titular (opcional)</Label><Input value={form.holderDocument} onChange={e => setForm({ ...form, holderDocument: e.target.value })} /></div>
              {entities.length > 0 && <div className="col-span-2"><Label>Titular específico desta conta (opcional)</Label><Select value={form.holderEntityId || 'none'} onValueChange={v => setForm({ ...form, holderEntityId: v === 'none' ? '' : v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Usar documento específico da conta</SelectItem>{entities.map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}</SelectContent></Select></div>}
              <div><Label>Agência</Label><Input disabled={locked} value={form.agencia} onChange={e => setForm({ ...form, agencia: e.target.value })} />{accountNumberIssue(form.agencia) && <p className={`mt-1 text-xs ${accountNumberIssue(form.agencia)!.level === 'block' ? 'text-destructive' : 'text-warning'}`}>{accountNumberIssue(form.agencia)!.message}</p>}</div>
              <div><Label>Conta</Label><Input disabled={locked} value={form.conta} onChange={e => setForm({ ...form, conta: e.target.value })} />{accountNumberIssue(form.conta) && <p className={`mt-1 text-xs ${accountNumberIssue(form.conta)!.level === 'block' ? 'text-destructive' : 'text-warning'}`}>{accountNumberIssue(form.conta)!.message}</p>}</div>
              {(!resolveBankCode(form.banco, form.bankCode) || !normalizeAccount(form.agencia) || !normalizeAccount(form.conta)) && <p className="col-span-2 text-xs text-muted-foreground">Caixa e saldos podem ser salvos normalmente. Para importar extratos, complete banco, agência e conta.</p>}
              <div><Label>Saldo inicial</Label><Input value={form.saldo} onChange={e => setForm({ ...form, saldo: e.target.value })} placeholder="1.500,50" /></div>
              <div><Label>Data do saldo (fim do dia)</Label><Input type="date" value={form.saldoData} onChange={e => setForm({ ...form, saldoData: e.target.value })} /></div>
              <p className="col-span-2 -mt-1 text-xs text-muted-foreground">Use o "Saldo anterior" do extrato com a data do dia anterior ao primeiro lançamento (ex.: 31/08 para extrato que começa em 01/09).</p>
              {(() => {
                if (!form.id || !form.saldoData) return null;
                const sameDay = txs.filter(t => t.account_id === form.id && t.data === form.saldoData && !t.is_forecast);
                if (!sameDay.length) return null;
                const net = sameDay.reduce((s, t) => s + (t.tipo === 'entrada' ? 1 : -1) * Number(t.valor), 0);
                return <p className="col-span-2 rounded-md border border-warning/40 bg-warning/10 p-2 text-xs">{sameDay.length} lançamento(s) de {fmtDate(form.saldoData)} ({fmtBRL(net)}) serão desconsiderados, porque já estariam dentro deste saldo. Se o saldo é o "Saldo anterior", use o dia anterior.</p>;
              })()}
              <label className="col-span-2 flex items-center gap-2 text-sm"><Checkbox checked={form.auto} onCheckedChange={v => setForm({ ...form, auto: !!v })} />Esta conta tem aplicação automática</label>
              {form.auto && <>
                <div><Label>Saldo aplicado inicial</Label><Input value={form.autoSaldo} onChange={e => setForm({ ...form, autoSaldo: e.target.value })} placeholder="122.078,73" /></div>
                <div><Label>Data do saldo aplicado</Label><Input type="date" value={form.autoData} onChange={e => setForm({ ...form, autoData: e.target.value })} /></div>
                <p className="col-span-2 text-xs text-muted-foreground">Informe só a parte aplicada (saldo com aplicação menos o saldo em conta).</p>
              </>}
              <label className="col-span-2 flex items-start gap-2 text-sm"><Checkbox checked={form.esporadico} onCheckedChange={v => setForm({ ...form, esporadico: !!v })} /><span>Extrato esporádico<span className="block text-xs text-muted-foreground">O cliente envia o extrato só de vez em quando: a Central não marca a bolinha de vermelho nem cobra extrato no Meu Dia, e o saldo fica valendo o do último extrato até chegar outro.</span></span></label>
            </div>
          )}
          <DialogFooter><Button onClick={saveAccount} disabled={!!form && [form.agencia, form.conta].some(v => accountNumberIssue(v)?.level === 'block')}>Salvar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!preview && !reviewOpen} onOpenChange={o => !o && !busy && setPreview(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Conferência antes de importar</DialogTitle></DialogHeader>
          {preview && p && (
            <div className="space-y-3">
              <p className="text-sm"><strong>{preview.file.name}</strong> → {accName.get(accountId)} · {p.formato.toUpperCase()}{p.banco ? ` · ${p.banco}` : ''}</p>
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">Período</p><p className="font-semibold">{fmtDate(p.periodoInicio)} a {fmtDate(p.periodoFim)}</p></div>
                <div className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">Lançamentos</p><p className="font-semibold">{p.transactions.length} ({p.transactions.length - preview.existing.size} novos)</p></div>
                <div className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">Entradas</p><p className="font-semibold text-success">{fmtBRL(pEnt)}</p></div>
                <div className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">Saídas</p><p className="font-semibold text-destructive">{fmtBRL(pSai)}</p></div>
              </div>
              {preview.learn && (
                <label className="flex items-start gap-2 rounded-md border border-primary/40 bg-primary/5 p-2 text-sm" data-testid="aprender-conta">
                  <Checkbox className="mt-0.5" checked={!!preview.learnOk} onCheckedChange={v => setPreview({ ...preview, learnOk: !!v })} />
                  <span>Este arquivo é do banco <strong>{preview.learn.bankCode}</strong>{preview.learn.branch ? <>, agência <strong>{preview.learn.branch}</strong></> : null}, conta <strong>{preview.learn.account}</strong>. Esta é a conta "<strong>{accName.get(accountId)}</strong>"?
                    <span className="block text-xs text-muted-foreground">Marcado: a plataforma guarda esses dados no cadastro e passa a avisar quando o arquivo indicar outra conta. Desmarque se não tiver certeza.</span></span>
                </label>
              )}
              {p.saldoFinalInformado !== undefined && <p className="text-xs text-muted-foreground">Saldo final informado pelo banco: {fmtBRL(p.saldoFinalInformado)}</p>}
              {p.saldoAtualCabecalho !== undefined && p.saldoAtualCabecalho !== p.saldoFinalInformado && <p className="text-xs text-muted-foreground">Saldo atual no cabeçalho: {fmtBRL(p.saldoAtualCabecalho)} — não usado para criar lançamento.</p>}
              {preview.saldoCalc !== undefined && p.saldoFinalInformado !== undefined && p.saldoComAplicacaoInformado === undefined && Math.abs(p.saldoFinalInformado - preview.saldoCalc) >= 0.01 && (
                <div className="space-y-1 rounded-md bg-warning/15 p-2 text-xs text-warning">
                  <p className="flex items-center gap-1"><AlertTriangle className="h-4 w-4" />O saldo do arquivo ({fmtBRL(p.saldoFinalInformado)}) difere do saldo em conta calculado ({fmtBRL(preview.saldoCalc)}): diferença de {fmtBRL(p.saldoFinalInformado - preview.saldoCalc)}.</p>
                  {isSuperAdmin ? (<>
                    <Button size="sm" variant="outline" onClick={() => setPreview({ ...preview, result: { ...p, saldoFinalInformado: preview.saldoCalc, saldoComAplicacaoInformado: p.saldoFinalInformado } })}>
                      Tratar {fmtBRL(p.saldoFinalInformado - preview.saldoCalc)} como aplicação
                    </Button>
                    <p className="text-muted-foreground">Se não for aplicação, confira o saldo inicial da conta antes de importar.</p>
                  </>) : (
                    <p className="text-muted-foreground">Confira os lançamentos e períodos. Se continuar, a diferença permanece registrada; o saldo não será considerado conferido.</p>
                  )}
                </div>
              )}
              {p.saldoComAplicacaoInformado !== undefined && !accounts.find(a => a.id === accountId)?.has_auto_invest && <p className="text-xs text-muted-foreground">Em conta {fmtBRL(p.saldoFinalInformado ?? 0)} · total com aplicação {fmtBRL(p.saldoComAplicacaoInformado)}.</p>}
              {preview.kinds.some(k => k !== 'normal') && <p className="text-xs text-info">{preview.kinds.filter(k => k !== 'normal').length} lançamento(s) marcados como aplicação automática (fora de entradas e saídas). Desmarque na tabela se algum estiver errado.</p>}
              {accounts.find(a => a.id === accountId)?.has_auto_invest && (
                p.saldoComAplicacaoInformado !== undefined
                  ? <p className="text-xs text-success">Saldo com aplicação lido do arquivo: {fmtBRL(p.saldoComAplicacaoInformado)} — nada para digitar.</p>
                  : <p className="text-xs text-muted-foreground">Este arquivo não traz o saldo com aplicação. Suba também o PDF do banco para o sistema ler o saldo automaticamente.</p>
              )}
              {preview.existing.size > 0 && <p className="text-xs text-muted-foreground">{preview.existing.size} lançamento(s) já existem nesta conta e serão ignorados.</p>}
              {p.avisos.map(a => <p key={a} className="flex items-center gap-1 rounded-md bg-warning/15 p-2 text-xs text-warning"><AlertTriangle className="h-4 w-4" />{a}</p>)}
              <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted text-left"><tr><th className="p-1.5">Data</th><th className="p-1.5">Descrição</th><th className="p-1.5 text-right">Entrada</th><th className="p-1.5 text-right">Saída</th><th className="p-1.5">Aplic. aut.</th><th className="p-1.5" /></tr></thead>
                  <tbody>
                    {p.transactions.map((t, i) => (
                      <tr key={i} className={`border-t border-border ${preview.existing.has(preview.hashes[i]) ? 'opacity-40' : ''}`}>
                        <td className="p-1.5">{fmtDate(t.data)}</td><td className="p-1.5">{t.descricao}</td>
                        <td className="p-1.5 text-right">{t.tipo === 'entrada' ? fmtBRL(t.valor) : ''}</td><td className="p-1.5 text-right">{t.tipo === 'saida' ? fmtBRL(t.valor) : ''}</td>
                        <td className="p-1.5">{preview.kinds[i] === 'transferencia' && <span className="mr-1 rounded bg-info/15 px-1 text-[10px] text-info">Transf.</span>}<Checkbox checked={preview.kinds[i] === 'auto_aplicacao' || preview.kinds[i] === 'auto_resgate'} onCheckedChange={v => { const k = [...preview.kinds]; k[i] = v ? (t.tipo === 'saida' ? 'auto_aplicacao' : 'auto_resgate') : 'normal'; setPreview({ ...preview, kinds: k }); }} /></td>
                        <td className="p-1.5 text-muted-foreground">{preview.existing.has(preview.hashes[i]) ? 'já existe' : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setPreview(null)}>Cancelar</Button>
            <Button disabled={busy || !!p?.bloqueiaImportacao} onClick={() => confirmImport()}>{p?.bloqueiaImportacao ? 'Importação bloqueada' : busy ? 'Importando…' : 'Confirmar importação'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImportReviewDialog open={reviewOpen && !!preview} warnings={preview?.result.avisos ?? []} destination={accName.get(accountId) ?? 'conta selecionada'} busy={busy}
        onBack={() => setReviewOpen(false)} onContinue={() => confirmImport(true)}
        alternative={preview?.suggestAccountId ? { label: 'Conferir na conta indicada', action: () => { pendingFile.current = preview.file; setReviewOpen(false); setAccountId(preview.suggestAccountId!); } } : undefined} />
      <ImportReviewDialog open={!!typeWarning} warnings={typeWarning ? [typeWarning.message, 'Recebimentos de cartão não podem virar movimentação bancária. Você pode enviar o mesmo arquivo para Cartões agora.'] : []}
        destination={accName.get(accountId) ?? 'conta selecionada'} onBack={() => setTypeWarning(null)}
        alternative={{ label: 'Enviar para Cartões', action: () => { setCardFile(typeWarning!.file); setTypeWarning(null); } }} />
      <Dialog open={!!cardFile} onOpenChange={o => !o && setCardFile(null)}><DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Enviar para Cartões</DialogTitle></DialogHeader>
        {cardFile && <CardSheetUploader schoolId={schoolId} kind="recebimento" initialFile={cardFile} onDone={() => setCardFile(null)} />}
      </DialogContent></Dialog>

      <Dialog open={cardAsk !== null} onOpenChange={o => !o && setCardAsk(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-4 border-warning/60">
          <DialogHeader><DialogTitle>Falta a planilha de cartões de hoje</DialogTitle></DialogHeader>
          <p className="text-sm">Este extrato trouxe <strong>{cardAsk}</strong> depósito(s) de cartão. A planilha de recebimentos da maquininha é obrigatória todos os dias, como o extrato. Envie agora:</p>
          <CardSheetUploader schoolId={schoolId} kind="recebimento" onDone={() => { setCardAsk(null); toast.success('Planilha de cartões enviada.'); }} />
          <DialogFooter><Button variant="outline" onClick={() => setCardAsk(null)}>Enviar depois</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir importação</AlertDialogTitle>
            <AlertDialogDescription>Todos os lançamentos vindos deste arquivo, inclusive as conciliações, serão removidos. O arquivo original também será apagado.
              {deleteReconCount > 0 && <span className="mt-2 block font-semibold text-destructive">Atenção: {deleteReconCount} lançamento(s) deste arquivo já estão conciliados. Ao excluir, essas conciliações se perdem e, se o extrato for importado de novo, os lançamentos voltam como pendentes.</span>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={deleteImport} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
