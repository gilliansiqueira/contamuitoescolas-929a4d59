import { ImportGeneration } from '@/lib/bankStatements/identity';
import { ImportReviewDialog } from './ImportReviewDialog';
import { reviewWarnings } from '@/lib/importReview';
import { useSearchParams } from 'react-router-dom';
import { CardPendingList } from './CardPendingList';
import { todaySaoPaulo } from '@/hooks/useManagementPortfolio';
import { useEffect, useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Upload, Trash2, Download, CreditCard, ShoppingCart, AlertTriangle, ChevronDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { CARD_FIELDS, detectHeader, parseCsvText, decodeCsvBytes, parseCardSheet, suspectLines, incoherentLines, detectAcquirer, detectSheetKind, merchantCodes, coversToday, normKey, type ColumnMap, type CardSheetResult, type MerchantCode } from '@/lib/cardSheetParse';
import { buildCardSheetWorkbook } from '@/lib/cardSheetExport';
import { fmtBRL, fmtDate } from './shared';
import { useCardCoverage } from '@/hooks/useCardCoverage';
import { CARD_RECON_START } from '@/lib/cardDeposit';
import { cardCompanyNames, ambiguousAliasWarning, type SchoolAliasMatch } from '@/lib/schoolAliases';
import { omniRowKeySuffix, isOmniCreditRaw } from '@/lib/cardOmniMatch';
import { CardControlPanel } from './CardControlPanel';

const db = supabase as any;
type Kind = 'recebimento' | 'venda';
const ADQ = ['Stone', 'Cielo', 'Getnet', 'Rede', 'PagSeguro', 'Mercado Pago', 'SafraPay', 'Sicredi', 'Asaas', 'Sponte', 'Omni', 'Outra'];

async function sha256(buf: ArrayBuffer) {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function CardSheetUploader({ schoolId, kind, onDone, initialFile }: { schoolId: string; kind: Kind; onDone: () => void; initialFile?: File }) {
  const { user } = useAuth() as any;
  const [effectiveKind, setEffectiveKind] = useState(kind);
  const [reviewOpen, setReviewOpen] = useState(false);
  const { data: school } = useQuery({ queryKey: ['import-school-name', schoolId], queryFn: async () => (await db.from('schools').select('nome').eq('id', schoolId).single()).data });
  const [adq, setAdq] = useState('');
  const [file, setFile] = useState<{ name: string; hash: string; rows: unknown[][] } | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [map, setMap] = useState<ColumnMap>({});
  const [saving, setSaving] = useState(false);
  const [detected, setDetected] = useState<string | null>(null);
  const [merchant, setMerchant] = useState<{ tipo: string; valor: string; status: 'own' | 'other' | 'new'; other_school: string | null }[] | null>(null);
  const [companyMatch, setCompanyMatch] = useState<SchoolAliasMatch[] | null>(null);
  const qc = useQueryClient();
  const reading = useRef(new ImportGeneration());
  const [merchantError, setMerchantError] = useState(false);
  const [aliasError, setAliasError] = useState(false);

  const pick = async (f: File) => {
    const run = reading.current.invalidate(); setFile(null); setReviewOpen(false);
    const buf = await f.arrayBuffer();
    let rows: unknown[][];
    if (/\.(csv|txt)$/i.test(f.name)) rows = parseCsvText(decodeCsvBytes(new Uint8Array(buf)));
    else {
      const wb = XLSX.read(buf, { type: 'array', cellDates: true });
      rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
    }
    const det = detectHeader(rows);
    let m = det.map;
    // A maquininha é reconhecida pelo próprio arquivo; só formato desconhecido usa a escolha manual.
    const auto = detectAcquirer(rows[det.headerRow] ?? []);
    const a = auto ?? adq;
    if (!a) { toast.error('Não reconheci de qual maquininha é este arquivo. Escolha a origem na lista e envie de novo.'); return; }
    if (!reading.current.current(run)) return;
    setDetected(auto); if (auto) setAdq(auto);
    if (a) {
      const { data } = await db.from('card_sheet_imports').select('column_map').eq('school_id', schoolId).eq('kind', effectiveKind).eq('adquirente', a).order('imported_at', { ascending: false }).limit(1);
      const saved = data?.[0]?.column_map as ColumnMap | undefined;
      const omniCreditos = isOmniCreditRaw(Object.fromEntries((rows[det.headerRow] ?? []).map(c => [String(c ?? ''), 1])));
      if (saved && !omniCreditos && Object.keys(saved).length >= Object.keys(m).length) m = saved;
    }
    const hash = await sha256(buf);
    if (!reading.current.current(run)) return;
    setFile({ name: f.name, hash, rows }); setHeaderRow(det.headerRow); setMap(m);
  };

  useEffect(() => { reading.current.invalidate(); setFile(null); setReviewOpen(false); setEffectiveKind(kind); setMerchantError(false); setAliasError(false); return () => { reading.current.invalidate(); }; }, [schoolId, kind]);
  useEffect(() => { if (initialFile) pick(initialFile).catch(e => toast.error(e.message)); }, [initialFile, schoolId, kind]);

  const res: CardSheetResult | null = file ? parseCardSheet(file.rows, headerRow, map, effectiveKind) : null;
  const useBruto = map.bruto !== undefined;
  const blockedBase = !res || !adq || res.rows.length === 0 || Math.abs(res.diff) >= 0.01 || res.sciLines.length > 0 || incoherentLines(res).length > 0 || (map.bruto === undefined && map.liquido === undefined);
  const header = file ? (file.rows[headerRow] ?? []).map(c => String(c ?? '')) : [];
  const fileKind = file && adq ? detectSheetKind(adq, header) : null;
  const wrongKind = !!fileKind && fileKind !== effectiveKind;
  const codes: MerchantCode[] = file && adq ? merchantCodes(adq, header, file.rows.slice(headerRow + 1)) : [];
  const codesKey = codes.map(c => `${c.tipo}:${c.valor}`).join(',');
  const companyNames = file ? cardCompanyNames(header, file.rows.slice(headerRow + 1)) : [];
  const companyNamesKey = companyNames.join('\n');
  useEffect(() => {
    let active = true; setMerchant(null); setMerchantError(false);
    if (!codesKey || !adq) return;
    db.rpc('card_merchant_check', { _school: schoolId, _adquirente: adq, _codes: codes }).then(({ data, error }: any) => { if (active) { setMerchant(error ? [] : (data ?? [])); setMerchantError(!!error); } });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codesKey, adq, schoolId]);
  useEffect(() => {
    let active = true; setCompanyMatch(null); setAliasError(false);
    if (!companyNamesKey) return;
    db.rpc('school_alias_check', { _school: schoolId, _names: companyNames }).then(({ data, error }: any) => { if (active) { setCompanyMatch(error ? [] : (data ?? [])); setAliasError(!!error); } });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyNamesKey, schoolId]);
  const foreign = (merchant ?? []).filter(x => x.status === 'other');
  const fresh = (merchant ?? []).filter(x => x.status === 'new');
  const checking = codes.length > 0 && merchant === null;
  const companyChecking = companyNames.length > 0 && companyMatch === null;
  const foreignCompany = (companyMatch ?? []).filter(x => x.status === 'other');
  const ownCompany = (companyMatch ?? []).filter(x => x.status === 'own');
  const ambiguousCompany = (companyMatch ?? []).filter(x => x.status === 'ambiguous');
  const docs = file ? (() => { const i = header.map(normKey).findIndex(k => k === 'DOCUMENTO' || k === 'CNPJ'); return i < 0 ? [] : [...new Set(file.rows.slice(headerRow + 1).map(r => String(r?.[i] ?? '').trim()).filter(Boolean))].slice(0, 3); })() : [];
  const today = todaySaoPaulo();
  const blocked = blockedBase || checking || companyChecking;

  const warnings = reviewWarnings(
    merchantError || aliasError ? ['Não foi possível conferir toda a identificação do arquivo. Confira a empresa e a maquininha; o envio pode continuar com esse aviso.'] : [],
    foreign.map(m => `Esta planilha parece ser da maquininha de ${m.other_school ?? 'outra empresa'} (código ${m.valor}), não de ${school?.nome ?? 'empresa selecionada'}. Confira antes de continuar.`),
    foreignCompany.map(m => `Esta planilha não parece pertencer a "${school?.nome ?? 'empresa selecionada'}". Pelo nome "${m.alias}", parece ser de "${m.other_school ?? 'outra empresa'}". Confira antes de continuar.`),
    ambiguousCompany.length ? [ambiguousAliasWarning(companyMatch ?? [])!] : [],
    wrongKind ? [`Este arquivo parece ser um relatório de ${fileKind === 'venda' ? 'vendas' : 'recebimentos'}, mas o quadro selecionado é de ${effectiveKind === 'venda' ? 'vendas' : 'recebimentos'}. Confira o local do envio.`] : [],
    effectiveKind === 'recebimento' && res && !coversToday(res.to, today) ? ['Este arquivo não cobre o dia de hoje. A planilha de recebimentos é obrigatória todos os dias úteis.'] : []
  );
  const warningKey = file ? [file.hash, schoolId, effectiveKind, adq, JSON.stringify(map), warnings.join('|')].join(':') : '';
  useEffect(() => { if (file && !checking && !companyChecking && warnings.length) setReviewOpen(true); }, [warningKey, checking, companyChecking]);

  const save = async (reviewed = false) => {
    if (!res || !file || blocked) return;
    if (warnings.length && !reviewed) { setReviewOpen(true); return; }
    if (fresh.length) {
      const lista = fresh.map(x => x.valor).join(', ');
      const primeira = !(merchant ?? []).some(x => x.status === 'own');
      if (!window.confirm(`${primeira ? `Primeira planilha da ${adq} com este código nesta empresa` : `Código novo de ${adq} nesta empresa`}: ${lista}${docs.length ? ` (documento ${docs.join(', ')})` : ''}.\n\nConfirma que esta maquininha é desta empresa? A plataforma guardará o vínculo; envios em outra empresa gerarão aviso.`)) return;
    }
    setSaving(true);
    try {
      // Reenvio do mesmo período/adquirente substitui só os envios anteriores contidos nesse período.
      // Omni (Controle de Créditos): nunca apaga envios anteriores; o mais recente vale na tela (ver cardOmniMatch).
      const isOmni = effectiveKind === 'venda' && adq === 'Omni';
      if (!isOmni) {
        const { data: old } = await db.from('card_sheet_imports').select('id,period_from,period_to').eq('school_id', schoolId).eq('kind', effectiveKind).eq('adquirente', adq);
        const replace = (old ?? []).filter((o: any) => o.period_from && o.period_from >= res.from! && o.period_to <= res.to!).map((o: any) => o.id);
        if (replace.length) await db.from('card_sheet_imports').delete().in('id', replace);
      }
      const { data: imp, error } = await db.from('card_sheet_imports').insert({
        school_id: schoolId, kind: effectiveKind, adquirente: adq, source_file: file.name, file_hash: file.hash,
        period_from: res.from, period_to: res.to, rows_count: res.rows.length,
        upload_alerts: { warnings, acknowledged_by: user?.id, acknowledged_at: new Date().toISOString(), file_hash: file.hash },
        total_bruto: res.totalBruto, total_liquido: res.totalLiquido, column_map: map, uploaded_by: user?.id ?? null,
      }).select('id,imported_at').single();
      if (error) throw new Error(error.code === '23505' ? 'Este arquivo já foi enviado.' : error.message);
      const payload = res.rows.map(r => ({
        school_id: schoolId, origem_upload_id: imp.id, source_kind: effectiveKind, source_file: file.name, imported_at: imp.imported_at,
        adquirente: adq, data_venda: r.data_venda, data_pagamento: r.data_pagamento, bruto: r.bruto, taxa: r.taxa, liquido: r.liquido,
        bandeira: r.bandeira, forma: r.forma, parcela: r.parcela, nsu: r.nsu, row_key: isOmni ? r.row_key + omniRowKeySuffix(r.raw) : r.row_key, raw: r.raw,
      }));
      let novas = 0;
      for (let i = 0; i < payload.length; i += 500) {
        const { data, error: e } = await db.from('card_sheet_rows').upsert(payload.slice(i, i + 500), { onConflict: 'school_id,source_kind,adquirente,row_key', ignoreDuplicates: true }).select('id');
        if (e) { await db.from('card_sheet_imports').delete().eq('id', imp.id); throw new Error(e.message); }
        novas += data?.length ?? 0;
      }
      await db.from('card_sheet_imports').update({ rows_count: novas }).eq('id', imp.id);
      toast.success(`${novas} linhas gravadas${novas < payload.length ? ` (${payload.length - novas} já existiam)` : ''}.`);
      // Tarefa do dia "Planilha de cartões enviada": marca na hora, sem esperar a próxima conferência automática.
      if (effectiveKind === 'recebimento') { try { await db.rpc('ensure_daily_tasks', { _school_id: schoolId, _day: today }); } catch { /* a marcação automática roda de novo depois */ } }
      qc.invalidateQueries({ queryKey: ['card_sheet_imports', schoolId] });
      qc.invalidateQueries({ queryKey: ['daily_task_timed'] }); qc.invalidateQueries({ queryKey: ['cardSheetsRequired', schoolId] });
      qc.invalidateQueries({ queryKey: ['cardAvailability', schoolId] }); qc.invalidateQueries({ queryKey: ['cardCoverage', schoolId] }); qc.invalidateQueries({ queryKey: ['cardPendingCards', schoolId] }); qc.invalidateQueries({ queryKey: ['management-backlog'] }); qc.invalidateQueries({ queryKey: ['bankTransactions', schoolId] });
      setReviewOpen(false); setFile(null); onDone();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={adq} onValueChange={v => { setAdq(v); setDetected(null); }} disabled={saving || (!!file && !!detected)}>
          <SelectTrigger className="h-9 w-44"><SelectValue placeholder={effectiveKind === 'venda' ? 'Origem das vendas' : 'Adquirente'} /></SelectTrigger>
          <SelectContent>{ADQ.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
        </Select>
        <Button asChild variant="outline" size="sm">
          <label className="cursor-pointer">
            <Upload className="mr-1 h-4 w-4" /> Enviar planilha
            <input disabled={saving} type="file" accept=".csv,.xls,.xlsx" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) pick(f).catch(e => toast.error(e.message)); e.target.value = ''; }} />
          </label>
        </Button>
        <span className="text-xs text-muted-foreground">{file && detected ? `Maquininha reconhecida pelo arquivo: ${detected}.` : 'A maquininha é reconhecida pelo arquivo; só escolha na lista se ele não for reconhecido.'}</span>
      </div>

      {file && res && (
        <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3 text-sm">
          <p className="font-medium text-foreground">Conferência — {file.name}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat l="Linhas" v={String(res.rows.length)} />
            <Stat l="Total bruto" v={fmtBRL(res.totalBruto)} />
            <Stat l="Total líquido" v={fmtBRL(res.totalLiquido)} />
            <Stat l="Período" v={res.from ? `${fmtDate(res.from)} a ${fmtDate(res.to!)}` : '—'} />
          </div>
          {wrongKind && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">
              <p className="flex items-center gap-1 font-medium"><AlertTriangle className="h-4 w-4" /> Este arquivo é um relatório de {fileKind === 'venda' ? 'vendas' : 'recebimentos'} da {adq}. Envie-o no quadro "{fileKind === 'venda' ? 'Vendas' : 'Recebimentos das adquirentes'}". Confira antes de continuar.</p>
            </div>
          )}
          {foreign.length > 0 && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive" data-testid="planilha-outra-empresa">
              <p className="flex items-center gap-1 font-medium"><AlertTriangle className="h-4 w-4" /> Esta planilha é da maquininha de {[...new Set(foreign.map(x => x.other_school ?? 'outra empresa'))].join(', ')}, não desta empresa (código {foreign.map(x => x.valor).join(', ')}). Confira antes de continuar.</p>
              <p className="mt-1 text-xs">Abra a empresa certa e envie lá. Se a maquininha mudou de empresa, peça à proprietária para liberar.</p>
            </div>
          )}
          {foreignCompany.length > 0 && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive" data-testid="planilha-nome-outra-empresa">
              <p className="flex items-center gap-1 font-medium"><AlertTriangle className="h-4 w-4" /> {warnings.find(w => w.includes('Pelo nome'))}</p>
            </div>
          )}
          {ambiguousCompany.length > 0 && <p className="rounded-md bg-warning/15 p-2 text-xs text-warning">{ambiguousAliasWarning(companyMatch ?? [])}</p>}
          {!wrongKind && foreign.length === 0 && foreignCompany.length === 0 && ownCompany.length > 0 && <p className="text-xs text-success">Nome da empresa reconhecido neste cadastro: {ownCompany.map(x => x.alias).join(', ')}.</p>}
          {!wrongKind && foreign.length === 0 && merchant && merchant.length > 0 && fresh.length === 0 && <p className="text-xs text-success">Maquininha conferida: o código do arquivo é desta empresa.</p>}
          {effectiveKind === 'recebimento' && res.to && !coversToday(res.to, today) && <p className="rounded-md bg-warning/15 p-2 text-xs text-warning">Esta planilha vai só até {fmtDate(res.to)}: ela é gravada, mas não conta como a planilha de hoje.</p>}
          {res.fileTotal !== null && Math.abs(res.diff) >= 0.01 && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">
              <p className="flex items-center gap-1 font-medium"><AlertTriangle className="h-4 w-4" /> O total do arquivo ({fmtBRL(res.fileTotal)}, linha {res.fileTotalLine}) não bate com a soma das linhas — diferença {fmtBRL(res.diff)}. Confira antes de continuar.</p>
              {suspectLines(res, useBruto).length > 0 && <p className="mt-1 text-xs">Linhas que explicam a diferença: {suspectLines(res, useBruto).map(r => r.line).join(', ')}</p>}
            </div>
          )}
          {res.sciLines.length > 0 && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">
              <p className="flex items-center gap-1 font-medium"><AlertTriangle className="h-4 w-4" /> Stone ID abreviado pelo Excel (ex.: 4,14627E+13) em {res.sciLines.length} linha(s). Baixe de novo da maquininha sem abrir no Excel. Importação bloqueada.</p>
              <p className="mt-1 text-xs">Linhas: {res.sciLines.slice(0, 40).join(', ')}{res.sciLines.length > 40 ? '…' : ''}</p>
            </div>
          )}
          {incoherentLines(res).length > 0 && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">
              <p className="flex items-center gap-1 font-medium"><AlertTriangle className="h-4 w-4" /> Em {incoherentLines(res).length} linha(s) o valor líquido é maior que o bruto: as colunas parecem trocadas. Confira "Colunas reconhecidas". Importação bloqueada.</p>
              <p className="mt-1 text-xs">Linhas: {incoherentLines(res).slice(0, 40).map(r => r.line).join(', ')}{incoherentLines(res).length > 40 ? '…' : ''}</p>
            </div>
          )}
          <Collapsible>
            <CollapsibleTrigger className="flex items-center gap-1 text-xs font-medium text-primary"><ChevronDown className="h-3 w-3" /> Colunas reconhecidas</CollapsibleTrigger>
            <CollapsibleContent className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CARD_FIELDS.map(f => (
                <label key={f.key} className="text-xs text-muted-foreground">{f.label}
                  <Select disabled={saving} value={map[f.key] === undefined ? 'none' : String(map[f.key])} onValueChange={v => setMap(m => { const n = { ...m }; if (v === 'none') delete n[f.key]; else n[f.key] = Number(v); return n; })}>
                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="none">— não usar —</SelectItem>{header.map((h, i) => h && <SelectItem key={i} value={String(i)}>{h}</SelectItem>)}</SelectContent>
                  </Select>
                </label>
              ))}
            </CollapsibleContent>
          </Collapsible>
          <Breakdown title="Por forma / bandeira" data={res.porForma} />
          <Breakdown title={effectiveKind === 'recebimento' ? 'Por dia de pagamento' : 'Por dia da venda'} data={res.porDia} date />
          {res.skipped.length > 0 && <Collapsible><CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground"><ChevronDown className="h-3 w-3" /> {res.skipped.length} linhas fora da importação</CollapsibleTrigger>
            <CollapsibleContent className="mt-1 text-xs text-muted-foreground">{res.skipped.map(s => <div key={s.line}>Linha {s.line}: {s.motivo}</div>)}</CollapsibleContent></Collapsible>}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => save()} disabled={blocked || saving}>{saving ? 'Gravando…' : 'Confirmar e gravar'}</Button>
            <Button size="sm" variant="ghost" onClick={() => setFile(null)}>Cancelar</Button>
          </div>
        </div>
      )}
      <ImportReviewDialog open={reviewOpen} warnings={warnings} destination={school?.nome ?? 'empresa selecionada'} busy={saving}
        onBack={() => setReviewOpen(false)} onContinue={!blocked ? () => save(true) : undefined}
        alternative={wrongKind && fileKind ? { label: `Usar quadro de ${fileKind === 'venda' ? 'vendas' : 'recebimentos'}`, action: () => { setEffectiveKind(fileKind); setReviewOpen(false); } } : undefined} />
    </div>
  );
}

const Stat = ({ l, v }: { l: string; v: string }) => <div className="rounded-md bg-card p-2"><p className="text-[10px] uppercase text-muted-foreground">{l}</p><p className="font-semibold text-foreground">{v}</p></div>;

function Breakdown({ title, data, date }: { title: string; data: CardSheetResult['porForma']; date?: boolean }) {
  const keys = Object.keys(data).sort();
  return (
    <Collapsible>
      <CollapsibleTrigger className="flex items-center gap-1 text-xs font-medium text-primary"><ChevronDown className="h-3 w-3" /> {title} ({keys.length})</CollapsibleTrigger>
      <CollapsibleContent className="mt-1 max-h-60 overflow-auto">
        <table className="w-full text-xs"><tbody>{keys.map(k => <tr key={k} className="border-b border-border/50"><td className="py-1">{date ? fmtDate(k) : k}</td><td className="text-right">{data[k].qtd}</td><td className="text-right">{fmtBRL(data[k].bruto)}</td><td className="text-right">{fmtBRL(data[k].liquido)}</td></tr>)}</tbody></table>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Section({ schoolId, kind, title, icon: Icon, hint }: { schoolId: string; kind: Kind; title: string; icon: any; hint: string }) {
  const qc = useQueryClient();
  const key = ['card_sheet_imports', schoolId, kind];
  const { data: imports = [] } = useQuery({
    queryKey: key,
    queryFn: async () => (await db.from('card_sheet_imports').select('*').eq('school_id', schoolId).eq('kind', kind).order('imported_at', { ascending: false }).limit(30)).data ?? [],
  });
  const del = async (id: string) => {
    if (!confirm('Excluir este envio e todas as linhas dele?')) return;
    const { error } = await db.from('card_sheet_imports').delete().eq('id', id);
    if (error) toast.error(error.message); else { qc.invalidateQueries({ queryKey: key }); for(const k of ['cardAvailability','cardCoverage','cardPendingCards','cardGroupCards','bankTransactions']) qc.invalidateQueries({queryKey:[k,schoolId]}); qc.invalidateQueries({queryKey:['management-backlog']}); }
  };
  const baixar = async (i: any) => {
    const all: any[] = [];
    for (let p = 0; ; p += 1000) {
      const { data, error } = await db.from('card_sheet_rows').select('raw,nsu').eq('origem_upload_id', i.id).order('row_key').range(p, p + 999);
      if (error) { toast.error(error.message); return; }
      all.push(...(data ?? [])); if (!data || data.length < 1000) break;
    }
    if (!all.length) { toast.error('Nenhuma linha neste envio.'); return; }
    const cols = Object.keys(all[0].raw ?? {});
    const wb = buildCardSheetWorkbook(cols, all.map(r => cols.map(c => r.raw?.[c] ?? '')), 'Planilha');
    XLSX.writeFile(wb, String(i.source_file || 'cartoes').replace(/\.[^.]+$/, '') + '.xlsx');
  };
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Icon className="h-4 w-4 text-primary" /> {title}</CardTitle><p className="text-xs text-muted-foreground">{hint}</p></CardHeader>
      <CardContent className="space-y-3">
        <CardSheetUploader schoolId={schoolId} kind={kind} onDone={() => qc.invalidateQueries({ queryKey: key })} />
        {imports.length > 0 && (
          <table className="w-full text-xs">
            <thead className="text-muted-foreground"><tr><th className="text-left">Arquivo</th><th className="text-left">Origem</th><th className="text-left">Período</th><th className="text-right">Linhas</th><th className="text-right">Bruto</th><th /></tr></thead>
            <tbody>{imports.map((i: any) => (
              <tr key={i.id} className="border-t border-border/50">
                <td className="max-w-[200px] py-1"><span className="block truncate" title={i.source_file}>{i.source_file}</span>{i.upload_alerts?.warnings?.length > 0 && <details className="text-warning"><summary>Enviado com {i.upload_alerts.warnings.length} aviso(s)</summary><ul>{i.upload_alerts.warnings.map((w: string) => <li key={w}>{w}</li>)}</ul></details>}</td><td>{i.adquirente}</td>
                <td>{fmtDate(i.period_from)} a {fmtDate(i.period_to)}</td><td className="text-right">{i.rows_count}</td><td className="text-right">{fmtBRL(Number(i.total_bruto))}</td>
                <td className="whitespace-nowrap text-right"><Button size="icon" variant="ghost" className="h-6 w-6" title="Baixar planilha" aria-label="Baixar planilha" onClick={() => baixar(i)}><Download className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" className="h-6 w-6" title="Excluir" onClick={() => del(i.id)}><Trash2 className="h-3.5 w-3.5" /></Button></td>
              </tr>))}</tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

function CardProcessSummary({ schoolId }: { schoolId: string }) {
  const [,setParams] = useSearchParams();
  const openList = (value:string) => { setParams(p=>{p.set('cardStatus',value);return p;}); document.getElementById('card-pending-list')?.scrollIntoView({block:'start',behavior:'smooth'}); }; 
  const { data: cov } = useCardCoverage(schoolId);
  const list = [...(cov?.values() ?? [])];
  const groups = new Map<string, { open: number; total: number }>();
  for (const c of list) if (c.group_id) groups.set(c.group_id, { open: c.cards_open, total: c.cards_total });
  const open = [...groups.values()].reduce((s, g) => s + g.open, 0);
  const total = [...groups.values()].reduce((s, g) => s + g.total, 0);
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-sm" data-testid="resumo-processo-cartoes">
      <p className="font-medium text-foreground">Baixa de cartões pela planilha — vale para depósitos a partir de {fmtDate(CARD_RECON_START)}</p>
      <p className="mt-1 text-xs text-muted-foreground">Envie aqui a planilha de recebimentos da Stone ou Rede. Cada depósito de cartão do extrato é aberto em cartões na aba Movimentações, para dar baixa um a um. Antes de 18/12/2026 só abrem os depósitos ainda pendentes, e conciliar o depósito inteiro continua valendo.</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat l="Depósitos cobertos" v={String(list.filter(c => c.group_id).length)} />
        <button type="button" aria-label="Ver todos os cartões" className="text-left" onClick={()=>openList('all')}><Stat l="Cartões baixados" v={`${total - open} de ${total}`} /></button>
        <button type="button" aria-label="Ver cartões a baixar" className="text-left" onClick={()=>openList('open')}><Stat l="Cartões a baixar" v={String(open)} /></button>
        <Stat l="Depósitos sem planilha" v={String(list.filter(c => c.sem_planilha).length)} />
      </div>
    </div>
  );
}

/** Aba "Cartões": planilhas das adquirentes e de vendas, só para conferência (não entram em receita, despesa nem saldo). */
export function CardSheetsPanel({ schoolId }: { schoolId: string }) {
  return (
    <div className="space-y-4">
      <CardProcessSummary schoolId={schoolId} />
      <CardPendingList schoolId={schoolId} until={todaySaoPaulo()} lots />
      <p className="rounded-md border border-warning/40 bg-warning/10 p-2 text-sm font-medium text-foreground">Extratos e planilhas de cartões são enviados todos os dias. A planilha de recebimentos de cada maquininha é obrigatória, como o extrato.</p>
      <p className="text-xs text-muted-foreground">Material de conferência dos cartões. Nada aqui altera receitas, despesas ou saldo — o valor oficial continua vindo do extrato.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section schoolId={schoolId} kind="recebimento" title="Recebimentos das adquirentes" icon={CreditCard} hint="Planilha de recebimentos/agenda da maquininha (Stone, Cielo, Getnet…)." />
        <Section schoolId={schoolId} kind="venda" title="Vendas" icon={ShoppingCart} hint="Relatório de vendas da maquininha ou do Sponte/Omni. Para o controle de cartões, envie o Controle de Créditos do Omni (Exportar, Tudo do filtro, Excel) escolhendo Omni." />
      </div>
      <CardControlPanel schoolId={schoolId} />
    </div>
  );
}
