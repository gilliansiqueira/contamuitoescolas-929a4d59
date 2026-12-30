import { isSicoobText, isSicoobBank, sicoobComplement, sicoobOfxName, sameSicoobDescription } from './sicoobDescription';
import { openPdfDocument } from '@/lib/pdfPassword';
/**
 * Leitores de extratos bancários originais (OFX, CSV, Excel, PDF).
 * Lógica adaptada do projeto de referência "Fluxo de Caixa CM".
 * Valores sempre positivos; o sentido vem de `tipo`.
 */
import * as XLSX from 'xlsx';
import { headerIdentity, resolveBankCode, normalizeAccount, type RegisteredIdentity, type StatementIdentity } from './identity';
export { decodeBankText } from './identity';
import { decodeBankText } from './identity';
import { assertBankReading } from '../../../supabase/functions/_shared/bankReadingGuard';

export interface ParsedBankTx {
  data: string; // YYYY-MM-DD
  descricao: string;
  valor: number;
  tipo: 'entrada' | 'saida';
  bankRef?: string; // FITID (OFX)
  futuro?: boolean; // "Lançamentos futuros" do PDF — entra como previsto
}

export interface BankParseResult {
  identity?: StatementIdentity;
  formato: 'ofx' | 'csv' | 'xlsx' | 'pdf';
  banco?: string;
  periodoInicio?: string;
  periodoFim?: string;
  saldoFinalInformado?: number;
  saldoDisponivelInformado?: number;
  /** Saldo total (em conta + aplicação automática), lido do próprio arquivo quando existir. */
  saldoComAplicacaoInformado?: number;
  /** Cheque/depósito bloqueado: já está nos lançamentos, mas fora do saldo disponível impresso. */
  saldoRetidoInformado?: number;
  /** Saldo atual destacado no cabeçalho, quando diferente do último saldo diário do quadro. */
  saldoAtualCabecalho?: number;
  /** Impede confirmar quando a leitura visual não fecha com os saldos impressos. */
  bloqueiaImportacao?: boolean;
  divergencias?: string[];
  transactions: ParsedBankTx[];
  avisos: string[];
}

const stripAccents = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '');

export function toIsoDate(raw: string): string | null {
  if (!raw) return null;
  const s = raw.trim();
  const m1 = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m1) return `${m1[1]}-${m1[2]}-${m1[3]}`;
  const m2 = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (m2) {
    const yy = m2[3].length === 2 ? `20${m2[3]}` : m2[3];
    return `${yy}-${m2[2].padStart(2, '0')}-${m2[1].padStart(2, '0')}`;
  }
  const m3 = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m3) return `${m3[1]}-${m3[2]}-${m3[3]}`;
  const n = Number(s);
  if (!isNaN(n) && n > 20000 && n < 80000) {
    const d = XLSX.SSF.parse_date_code(n);
    if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  }
  return null;
}

export function parseBRNumber(v: string | number): number {
  if (typeof v === 'number') return v;
  if (!v) return 0;
  let str = String(v).trim().replace(/\s/g, '').replace(/R\$/i, '');
  let neg = false;
  if (/^\(.*\)$/.test(str)) { neg = true; str = str.slice(1, -1); }
  if (/[-]$/.test(str)) { neg = true; str = str.slice(0, -1); }
  if (/[DC]$/i.test(str)) { if (/D$/i.test(str)) neg = true; str = str.slice(0, -1); }
  if (/,\d+$/.test(str)) str = str.replace(/\./g, '').replace(',', '.');
  else str = str.replace(/,/g, '');
  const n = parseFloat(str);
  if (isNaN(n)) return 0;
  return neg ? -Math.abs(n) : n;
}

const SKIP_RE = /^(saldo\s+anterior|s\s*a\s*l\s*d\s*o|saldo\s+bloqueado|saldo\s+a\s+disp|saldo\s+do\s+dia|saldo\s+final|saldo\s+total)/i;

/**
 * Depósito de cheque bloqueado (ex.: Sicoob "DEP.CHEQUE BLOQ.1D", "DEP CH.CANAL ATEND.1D").
 * Não entra no saldo: o valor só entra na linha "LIBERAÇÃO DE DEPÓSITO BLOQUEADO".
 */
export const BLOCKED_DEPOSIT_RE = /DEP\.?\s?CH(EQUE)?\.?\s?BLOQ|DEP\s?CH\.?\s?CANAL\s?ATEND/i;
const fmtBR = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const avisoBloqueados = (n: number, total: number) => n
  ? [`${n} depósito(s) de cheque bloqueado(s) deixado(s) de fora (R$ ${fmtBR(total)}): o valor entra na linha "Liberação de depósito bloqueado", como no saldo do banco.`]
  : [];

/** Hoje no horário de Brasília (AAAA-MM-DD). */
export const todayBankDay = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

function finish(formato: BankParseResult['formato'], txs: ParsedBankTx[], extra: Partial<BankParseResult> = {}): BankParseResult {
  assertBankReading([], txs);
  const dates = txs.map(t => t.data).sort();
  // Lançamentos agendados (data depois de hoje) não estendem o período: o saldo do arquivo é o do dia do download.
  const hoje = todayBankDay();
  const efetivadas = dates.filter(d => d <= hoje);
  const fim = efetivadas.length ? (efetivadas.length < dates.length ? hoje : efetivadas[efetivadas.length - 1]) : dates[dates.length - 1];
  return { formato, periodoInicio: dates[0], periodoFim: fim, transactions: txs, avisos: [], ...extra };
}

export function parseOFX(content: string): BankParseResult {
  const txs: ParsedBankTx[] = [];
  let bloqN = 0, bloqT = 0, saldoN = 0;
  const bank = content.match(/<BANKID>([^<\r\n]+)/i)?.[1]?.trim();
  const bradSeen = new Set<string>(); let bradDup = 0;
  for (const s of content.matchAll(/<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>))/gi)) {
    const body = s[1];
    const data = toIsoDate(body.match(/<DTPOSTED>([^<\r\n]+)/i)?.[1] ?? '');
    const valor = parseBRNumber(body.match(/<TRNAMT>([^<\r\n]+)/i)?.[1] ?? '0');
    let memo = (body.match(/<MEMO>([^<\r\n]+)/i)?.[1] ?? body.match(/<NAME>([^<\r\n]+)/i)?.[1] ?? '').trim();
    // Sicoob grava o favorecido em NAME; sem ele a equipe vê só "PIX EMITIDO OUTRA IF".
    if (isSicoobBank(bank) && /<MEMO>/i.test(body)) {
      const nome = sicoobOfxName(body.match(/<NAME>([^<\r\n]+)/i)?.[1] ?? '');
      if (nome) memo = `${memo} - ${nome}`;
    }
    const fitid = body.match(/<FITID>([^<\r\n]+)/i)?.[1]?.trim();
    if (!data || valor === 0) continue;
    // Bradesco repete no OFX o lançamento exibido também em "Últimos lançamentos" (mesmo documento, outro FITID).
    const checknum = body.match(/<CHECKNUM>([^<\r\n]+)/i)?.[1]?.trim();
    if (bank && /^0*237$/.test(bank) && checknum) {
      const k = `${data}|${valor}|${checknum}|${memo}`;
      if (bradSeen.has(k)) { bradDup++; continue; }
      bradSeen.add(k);
    }
    // Relatórios "Entradas e Saídas" (ex.: Itaú) trazem linhas de saldo como transação: nunca são movimento.
    if (/^saldo\b/i.test(memo)) { saldoN++; continue; }
    if (valor > 0 && BLOCKED_DEPOSIT_RE.test(memo)) { bloqN++; bloqT += valor; continue; }
    txs.push({ data, descricao: memo || 'Transação', valor: Math.abs(valor), tipo: valor < 0 ? 'saida' : 'entrada', bankRef: fitid || undefined });
  }
  // FITID só identifica o lançamento se for único no arquivo e não for só zeros (CEF/Sisprime repetem).
  const freq = new Map<string, number>();
  for (const t of txs) if (t.bankRef) freq.set(t.bankRef, (freq.get(t.bankRef) ?? 0) + 1);
  for (const t of txs) if (t.bankRef && (freq.get(t.bankRef)! > 1 || /^0+$/.test(t.bankRef))) t.bankRef = undefined;
  const bal = content.match(/<LEDGERBAL>[\s\S]*?<BALAMT>([^<\r\n]+)/i)?.[1];
  const avail = content.match(/<AVAILBAL>[\s\S]*?<BALAMT>([^<\r\n]+)/i)?.[1];
  let saldoFinal = bal ? parseBRNumber(bal) : undefined;
  // Inter: o OFX informa só o saldo disponível. Cheques recebidos no último dia ficam "bloqueados"
  // (em compensação), mas já estão nos lançamentos → o saldo real é disponível + esses cheques.
  const avisosExtra: string[] = [];
  const lastDate = txs.reduce((m, t) => (t.data > m ? t.data : m), '');
  // Só está em compensação se o cheque for do último dia do próprio arquivo (DTEND); se o extrato
  // vai além (ex.: até 02/10 com cheque de 30/09), o cheque já compensou e está no saldo.
  const fileEnd = toIsoDate(content.match(/<DTEND>([^<\r\n]+)/i)?.[1] ?? '');
  const chequeAindaRetido = !fileEnd || fileEnd <= lastDate;
  const chequesComp = chequeAindaRetido ? txs.filter(t => t.data === lastDate && t.tipo === 'entrada' && /^cheque recebido/i.test(t.descricao)) : [];
  if (saldoN) avisosExtra.push(`${saldoN} linha(s) de saldo ignorada(s): não são lançamentos.`);
  if (saldoFinal !== undefined && chequesComp.length) {
    const soma = Math.round(chequesComp.reduce((s, t) => s + t.valor, 0) * 100) / 100;
    saldoFinal = Math.round((saldoFinal + soma) * 100) / 100;
    avisosExtra.push(`${chequesComp.length} cheque(s) recebido(s) em ${lastDate.split('-').reverse().join('/')} ainda em compensação (R$ ${soma.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}). O saldo do extrato foi somado a eles: o banco mostra só o disponível.`);
  }
  const r = finish('ofx', txs, { identity: headerIdentity(content, true), banco: bank, saldoFinalInformado: saldoFinal, saldoDisponivelInformado: avail ? parseBRNumber(avail) : undefined });
  // Período do próprio arquivo (DTSTART/DTEND): vale mesmo sem lançamentos e estende o fim até a data do extrato.
  const dtStart = toIsoDate(content.match(/<DTSTART>([^<\r\n]+)/i)?.[1] ?? '');
  const dtEnd = toIsoDate(content.match(/<DTEND>([^<\r\n]+)/i)?.[1] ?? '');
  if (dtStart && (!r.periodoInicio || dtStart < r.periodoInicio)) r.periodoInicio = dtStart;
  const hoje = new Date().toISOString().slice(0, 10);
  if (dtEnd && dtEnd <= hoje && (!r.periodoFim || dtEnd > r.periodoFim)) r.periodoFim = dtEnd;
  // Saldo com data posterior ao extrato (ex.: Inter informa o saldo do dia do download): não é o saldo do fim do período.
  const asOf = toIsoDate(content.match(/<LEDGERBAL>[\s\S]*?<DTASOF>([^<\r\n]+)/i)?.[1] ?? '');
  // Cora: DTEND/DTASOF = fim do mês (futuro), mas o saldo é o do download — vale para o último lançamento do arquivo.
  const saldoDoDownload = !!asOf && asOf === dtEnd && dtEnd > hoje && txs.length > 0;
  if (asOf && r.periodoFim && asOf > r.periodoFim && r.saldoFinalInformado !== undefined && !saldoDoDownload) {
    avisosExtra.push(`O saldo do arquivo (R$ ${r.saldoFinalInformado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}) é de ${asOf.split('-').reverse().join('/')}, depois do fim do extrato; não usado na conferência.`);
    r.saldoAtualCabecalho = r.saldoFinalInformado;
    r.saldoFinalInformado = undefined;
  }
  if (bradDup) avisosExtra.push(`${bradDup} lançamento(s) repetido(s) pelo Bradesco no arquivo (mesmo documento, data e valor) foram considerados uma vez só.`);
  r.avisos = [...avisoBloqueados(bloqN, bloqT), ...avisosExtra];
  return r;
}

function findHeader(headers: string[], candidates: string[], exclude: number[] = []): number {
  const norm = headers.map(h => stripAccents(String(h ?? '').toLowerCase().trim()));
  const cands = candidates.map(c => stripAccents(c.toLowerCase()));
  for (const c of cands) for (let i = 0; i < norm.length; i++) if (!exclude.includes(i) && norm[i] === c) return i;
  for (const c of cands) for (let i = 0; i < norm.length; i++) if (!exclude.includes(i) && norm[i].includes(c)) return i;
  return -1;
}

function detectHeaderRow(rows: (string | number)[][]): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const row = (rows[i] ?? []).map(c => String(c ?? ''));
    const hasData = findHeader(row, ['data', 'date']) >= 0;
    const hasValue = findHeader(row, ['valor', 'amount', 'montante', 'credito', 'entrada', 'debito', 'saida']) >= 0;
    if (hasData && hasValue) return i;
  }
  return -1;
}

function rowsToTx(rows: (string | number)[][]): ParsedBankTx[] {
  const h = detectHeaderRow(rows);
  if (h < 0) return [];
  const header = rows[h].map(c => String(c ?? ''));
  const iData = findHeader(header, ['data', 'date']);
  const iDesc = findHeader(header, ['descri', 'histor', 'memo', 'lanca'], [iData]);
  const iValor = findHeader(header, ['valor', 'amount', 'montante']);
  const iCD = findHeader(header, ['movimenta', 'natureza', 'd/c', 'entrada/saida', 'inf.']);
  const iCred = findHeader(header, ['credito', 'entrada', 'credit'], [iData, iCD]);
  const iDeb = findHeader(header, ['debito', 'saida', 'debit'], [iData, iCD]);
  const iSaldo = findHeader(header, ['saldo', 'balance']);
  const iTipo = findHeader(header, ['tipo', 'type']);
  const iDest = findHeader(header, ['destino', 'favorecido', 'contraparte']);

  const cdToTipo = (s: string): 'entrada' | 'saida' | null => {
    const t = stripAccents(s.toLowerCase().trim());
    if (!t) return null;
    if (/^(c|cr|credito|credit|entrada|recebid)/.test(t)) return 'entrada';
    if (/^(d|db|debito|debit|saida|enviad|pagament)/.test(t)) return 'saida';
    return null;
  };

  type Row = ParsedBankTx & { saldo: number | null };
  const txs: Row[] = [];
  for (let r = h + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row?.length) continue;
    const data = toIsoDate(String(row[iData] ?? ''));
    if (!data) continue;
    let descricao = iDesc >= 0 ? String(row[iDesc] ?? '').trim() : '';
    if (!descricao) {
      descricao = [iTipo >= 0 ? String(row[iTipo] ?? '').trim() : '', iDest >= 0 ? String(row[iDest] ?? '').trim() : '']
        .filter(s => s && s.toLowerCase() !== 'desconhecido').join(' — ');
    }
    if (SKIP_RE.test(descricao)) continue;
    let valor = 0;
    let tipo: 'entrada' | 'saida' = 'entrada';
    if (iCred >= 0 || iDeb >= 0) {
      const c = iCred >= 0 ? Math.abs(parseBRNumber(row[iCred] as string)) : 0;
      const d = iDeb >= 0 ? Math.abs(parseBRNumber(row[iDeb] as string)) : 0;
      if (c > 0) { valor = c; tipo = 'entrada'; } else if (d > 0) { valor = d; tipo = 'saida'; }
    } else if (iValor >= 0) {
      const v = parseBRNumber(row[iValor] as string);
      valor = Math.abs(v);
      const cd = iCD >= 0 ? cdToTipo(String(row[iCD] ?? '')) : null;
      if (cd) tipo = cd;
      else if (v < 0) tipo = 'saida';
      else if (iTipo >= 0) tipo = /(saida|debito|enviad|pagament)/.test(stripAccents(String(row[iTipo] ?? '').toLowerCase())) ? 'saida' : 'entrada';
    }
    if (valor === 0) continue;
    const saldo = iSaldo >= 0 ? parseBRNumber(row[iSaldo] as string) : NaN;
    txs.push({ data, descricao: descricao || 'Transação', valor, tipo, saldo: isNaN(saldo) ? null : saldo });
  }
  // Corrige o sentido pela variação do saldo quando o banco usa coluna única
  if (iSaldo >= 0) {
    // Arquivos em ordem decrescente (ex.: Excel da Stone, mais recente primeiro):
    // o saldo de cada linha resulta da linha seguinte, não da anterior.
    const desc = txs.length > 1 && txs[0].data > txs[txs.length - 1].data;
    for (let i = 1; i < txs.length; i++) {
      const a = txs[i - 1].saldo, b = txs[i].saldo;
      if (a == null || b == null) continue;
      const idx = desc ? i - 1 : i;
      const delta = desc ? a - b : b - a;
      if (Math.abs(Math.abs(delta) - txs[idx].valor) > 0.01) continue;
      txs[idx].tipo = delta >= 0 ? 'entrada' : 'saida';
    }
  }
  return txs.map(({ saldo: _s, ...t }) => t);
}

function parseBancoDoBrasilCSV(content: string): ParsedBankTx[] | null {
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const first = lines[0]?.split(';') ?? [];
  if (first.length < 12 || !/^\d{2}\.\d{2}\.\d{4}$/.test((first[3] ?? '').trim())) return null;
  const txs: ParsedBankTx[] = [];
  for (const line of lines) {
    const cols = line.split(';');
    if (cols.length < 12) continue;
    const data = toIsoDate((cols[3] ?? '').trim());
    const descricao = (cols[9] ?? '').trim();
    if (!data || !descricao || SKIP_RE.test(descricao)) continue;
    const valor = parseBRNumber(cols[10] ?? '');
    if (valor === 0) continue;
    txs.push({ data, descricao, valor: Math.abs(valor), tipo: (cols[11] ?? '').trim().toUpperCase() === 'D' ? 'saida' : 'entrada' });
  }
  return txs.length ? txs : null;
}

function parseBancoDoBrasilXLSX(rows: (string | number)[][]): ParsedBankTx[] | null {
  const norm = (v: unknown) => stripAccents(String(v ?? '').toLowerCase().trim());
  let h = -1; let cols: Record<string, number> = {};
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const map: Record<string, number> = {};
    (rows[i] ?? []).forEach((c, idx) => { map[norm(c)] = idx; });
    if (map['data'] !== undefined && map['historico'] !== undefined && map['cod. historico'] !== undefined && map['valor r$'] !== undefined && map['inf.'] !== undefined) { h = i; cols = map; break; }
  }
  if (h < 0) return null;
  const txs: ParsedBankTx[] = [];
  for (let r = h + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row?.length) continue;
    const data = toIsoDate(String(row[cols['data']] ?? ''));
    if (!data) continue;
    const inf = String(row[cols['inf.']] ?? '').trim().toUpperCase();
    if (inf !== 'C' && inf !== 'D') continue;
    const hist = String(row[cols['historico']] ?? '').trim();
    const iDet = cols['detalhamento hist.'];
    const descricao = (iDet !== undefined ? String(row[iDet] ?? '').trim() : '') || hist;
    if (!descricao || SKIP_RE.test(descricao) || SKIP_RE.test(hist)) continue;
    const valor = Math.abs(parseBRNumber(row[cols['valor r$']] as string));
    if (valor === 0) continue;
    txs.push({ data, descricao, valor, tipo: inf === 'D' ? 'saida' : 'entrada' });
  }
  return txs.length ? txs : null;
}

const MESES_ABREV: Record<string, string> = { jan: '01', fev: '02', mar: '03', abr: '04', mai: '05', jun: '06', jul: '07', ago: '08', set: '09', out: '10', nov: '11', dez: '12' };

/**
 * Planilha "Fluxo de caixa" da equipe (ex.: Pinheirinho – CEF): colunas "Saldo inicial:", Data, Valor,
 * Observação, Tipo Movimentação, Categoria, Entrada/Saída, Saldo. Sentido SEMPRE pela coluna "Entrada/Saída";
 * a coluna "Saldo" confere linha a linha e qualquer diferença bloqueia a importação.
 */
export function parseCashFlowSheet(rows: unknown[][]): BankParseResult | null {
  const norm = (v: unknown) => stripAccents(String(v ?? '').toLowerCase().trim());
  const h = rows.slice(0, 15).findIndex(r => {
    const c = (r ?? []).map(norm);
    return c.some(x => x.startsWith('saldo inicial')) && c.some(x => /^entrada\s*\/\s*saida$/.test(x)) && c.includes('data') && c.includes('valor');
  });
  if (h < 0) return null;
  const hdr = (rows[h] ?? []).map(norm);
  const iIni = hdr.findIndex(x => x.startsWith('saldo inicial'));
  const iData = hdr.indexOf('data'), iValor = hdr.indexOf('valor');
  const iCD = hdr.findIndex(x => /^entrada\s*\/\s*saida$/.test(x));
  const iSaldo = hdr.findIndex(x => x === 'saldo');
  const iDesc = hdr.findIndex(x => /observ|descri|histor|empresa/.test(x));
  const ano = rows.slice(0, h).flat().map(c => String(c ?? '').match(/\b(20\d{2})\b/)?.[1]).find(Boolean);
  const num = (v: unknown): number | null => {
    if (typeof v === 'number' && isFinite(v)) return v;
    const s = String(v ?? '').trim();
    return s && /\d/.test(s) ? parseBRNumber(s) : null;
  };
  const toIso = (v: unknown): string | null => {
    if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN((v as Date).getTime())) return new Date((v as Date).getTime() + 12 * 3600e3).toISOString().slice(0, 10);
    const s = norm(v);
    const m = s.match(/^(\d{1,2})[/\-.\s]([a-z]{3})/);
    if (m && MESES_ABREV[m[2]] && ano) return `${ano}-${MESES_ABREV[m[2]]}-${m[1].padStart(2, '0')}`;
    return toIsoDate(String(v ?? ''));
  };
  const r2 = (n: number) => Math.round(n * 100) / 100;
  let saldo: number | undefined;
  const txs: ParsedBankTx[] = [];
  const divergencias: string[] = [];
  rows.slice(h + 1).forEach((r, k) => {
    if (!r) return;
    const linha = h + 2 + k;
    if (saldo === undefined && iIni >= 0) { const ini = num(r[iIni]); if (ini !== null) saldo = r2(ini); }
    const data = toIso(r[iData]);
    const v = num(r[iValor]);
    if (!data || v === null || v === 0) return; // linhas só com fórmulas
    const cd = norm(r[iCD]);
    const tipo: 'entrada' | 'saida' | null = cd.startsWith('entrada') ? 'entrada' : cd.startsWith('saida') ? 'saida' : null;
    if (!tipo) { divergencias.push(`Linha ${linha}: coluna "Entrada/Saída" vazia.`); return; }
    const valor = r2(Math.abs(v));
    txs.push({ data, descricao: (iDesc >= 0 ? String(r[iDesc] ?? '').trim() : '') || 'Lançamento', valor, tipo });
    if (saldo !== undefined) {
      saldo = r2(saldo + (tipo === 'entrada' ? valor : -valor));
      const imp = iSaldo >= 0 ? num(r[iSaldo]) : null;
      if (imp !== null && Math.abs(imp - saldo) > 0.01) divergencias.push(`Linha ${linha} (${data.split('-').reverse().join('/')}): saldo da planilha ${imp.toFixed(2)}, calculado ${saldo.toFixed(2)}.`);
    }
  });
  if (!txs.length) return null;
  if (saldo === undefined) divergencias.unshift('Saldo inicial não encontrado na coluna "Saldo inicial:".');
  const res = finish('xlsx', txs, { saldoFinalInformado: divergencias.length ? undefined : saldo, bloqueiaImportacao: divergencias.length > 0, divergencias });
  res.avisos = [`Planilha de fluxo de caixa: ${txs.length} lançamento(s); sentido pela coluna "Entrada/Saída", conferidos pelo saldo.`, ...divergencias];
  return res;
}

export function parseCSV(content: string): BankParseResult {
  assertBankReading(content.split(/\r?\n/).slice(0, 30).map(line => line.split(/[;\t,]/)));
  const bb = parseBancoDoBrasilCSV(content);
  if (bb) return finish('csv', bb, { banco: 'Banco do Brasil' });
  const wb = XLSX.read(content, { type: 'string', raw: true });
  const rows = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  const cf = parseCashFlowSheet(rows);
  if (cf) { cf.formato = 'csv'; return cf; }
  return finish('csv', rowsToTx(rows));
}

export const TEMPLATE_HEADER = ['Data', 'Descrição', 'Entrada', 'Saída', 'Saldo do dia'];

/** Gera o modelo de planilha de extrato (quando o PDF do banco não pode ser lido). */
export function buildBankTemplateXlsx(account: RegisteredIdentity): ArrayBuffer {
  // Cadastro completo: o modelo já sai com a identidade da conta. Incompleto: modelo como antes, sem bloquear.
  const code = resolveBankCode(account.banco, account.bank_code);
  const complete = !!code && !!normalizeAccount(account.agencia) && !!normalizeAccount(account.conta);
  const ws = XLSX.utils.aoa_to_sheet([
    ...(complete ? [['Banco', code], ['Agência', account.agencia], ['Conta', account.conta]] : []),
    ...(complete && account.holder_document ? [['CPF/CNPJ do titular', account.holder_document]] : []),
    TEMPLATE_HEADER,
    ['Saldo anterior', '', '', '', 0],
    ['01/09/2026', 'Exemplo: tarifa (apague esta linha)', '', 75, -75],
  ]);
  ws['!cols'] = [{ wch: 14 }, { wch: 44 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Extrato');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

/**
 * Modelo de planilha do sistema. Sentido pela coluna (Entrada/Saída); "Saldo do dia", quando preenchido,
 * confere linha a linha. Qualquer diferença bloqueia a importação.
 */
export function parseBankTemplate(rows: unknown[][]): BankParseResult | null {
  const norm = (v: unknown) => stripAccents(String(v ?? '').toLowerCase().trim());
  const want = TEMPLATE_HEADER.map(norm);
  const h = rows.slice(0, 10).findIndex(r => want.every((w, j) => norm(r?.[j]) === w));
  if (h < 0) return null;
  const num = (v: unknown): number | null => {
    if (typeof v === 'number' && isFinite(v)) return v;
    const s = String(v ?? '').trim();
    return s && /\d/.test(s) ? parseBRNumber(s) : null;
  };
  const toIso = (v: unknown): string | null => {
    if (v instanceof Date && !isNaN(v.getTime())) return new Date(v.getTime() + 12 * 3600e3).toISOString().slice(0, 10);
    return toIsoDate(String(v ?? ''));
  };
  const r2 = (n: number) => Math.round(n * 100) / 100;
  let saldo: number | undefined;
  const txs: ParsedBankTx[] = [];
  const divergencias: string[] = [];
  rows.slice(h + 1).forEach((r, k) => {
    if (!r || r.every(c => String(c ?? '').trim() === '')) return;
    const linha = h + 2 + k;
    if (norm(r[0]).startsWith('saldo anterior')) { saldo = r2(num(r[4]) ?? num(r[2]) ?? 0); return; }
    const data = toIso(r[0]);
    if (!data) { divergencias.push(`Linha ${linha}: data inválida.`); return; }
    const ent = num(r[2]), sai = num(r[3]);
    if ((ent && sai) || (!ent && !sai)) { divergencias.push(`Linha ${linha}: preencha Entrada OU Saída.`); return; }
    const tipo = ent ? 'entrada' : 'saida';
    const valor = r2(Math.abs((ent ?? sai) as number));
    txs.push({ data, descricao: String(r[1] ?? '').trim() || 'Lançamento', valor, tipo });
    if (saldo !== undefined) {
      saldo = r2(saldo + (tipo === 'entrada' ? valor : -valor));
      const imp = num(r[4]);
      if (imp !== null && Math.abs(imp - saldo) > 0.01) divergencias.push(`Linha ${linha} (${data.split('-').reverse().join('/')}): saldo da planilha ${imp.toFixed(2)}, calculado ${saldo.toFixed(2)}.`);
    }
  });
  if (saldo === undefined) divergencias.unshift('Falta a linha "Saldo anterior" com o valor na coluna "Saldo do dia".');
  if (!txs.length) divergencias.push('Nenhum lançamento preenchido.');
  return finish('xlsx', txs, {
    saldoFinalInformado: divergencias.length ? undefined : saldo,
    bloqueiaImportacao: divergencias.length > 0,
    divergencias,
  });
}

export function parseXLSX(buffer: ArrayBuffer): BankParseResult {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  // Datas reais viram dd/mm/aaaa: alguns bancos (ex.: C6) salvam o formato americano mm-dd-yy.
  const rowsRaw = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
  assertBankReading(rowsRaw);
  const rowsTxt = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  const rows = rowsTxt.map((r, i) => r.map((c, j) => {
    const v = rowsRaw[i]?.[j];
    if (v instanceof Date && !isNaN(v.getTime())) {
      const d = new Date(v.getTime() + 12 * 3600e3);
      return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
    }
    return c;
  }));
  const tpl = parseBankTemplate(XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' }));
  const cf = parseCashFlowSheet(XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' }));
  if (cf) return cf;
  if (tpl) { tpl.identity = headerIdentity(XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]], { FS: ';' })); tpl.avisos = [`Modelo de planilha do sistema: ${tpl.transactions.length} lançamento(s), conferidos pelo saldo.`, ...(tpl.divergencias ?? [])]; return tpl; }
  const bb = parseBancoDoBrasilXLSX(rows);
  if (bb) return finish('xlsx', bb, { banco: 'Banco do Brasil' });
  const txs = rowsToTx(rows);
  if (txs.length) return finish('xlsx', txs);
  const raw = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
  return parseLooseCashSheet(raw) ?? finish('xlsx', []);
}

/**
 * Planilha manual (ex.: caixa em dinheiro) sem títulos "Data"/"Valor": data e valor são descobertos
 * pelo conteúdo; o sentido vem da coluna "Entrada/Saída" e a coluna "Saldo" confere linha a linha.
 */
export function parseLooseCashSheet(rows: unknown[][]): BankParseResult | null {
  const norm = (v: unknown) => stripAccents(String(v ?? '').toLowerCase().trim());
  const toIso = (v: unknown): string | null => {
    if (v instanceof Date && !isNaN(v.getTime())) {
      const d = new Date(v.getTime() + 12 * 3600e3); // evita deslocamento de fuso
      return d.toISOString().slice(0, 10);
    }
    return typeof v === 'string' ? toIsoDate(v) : null;
  };
  const num = (v: unknown): number | null => typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && /\d/.test(v) && !isNaN(parseBRNumber(v)) ? parseBRNumber(v) : null);
  let h = -1, iCD = -1;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const idx = (rows[i] ?? []).findIndex(c => /^entrada\s*\/\s*saida$/.test(norm(c)));
    if (idx >= 0) { h = i; iCD = idx; break; }
  }
  if (h < 0) return null;
  const header = (rows[h] ?? []).map(norm);
  const iSaldo = header.findIndex(c => c.startsWith('saldo'));
  const iDesc = header.findIndex(c => /observ|descri|histor|empresa/.test(c));
  const width = Math.max(...rows.slice(h, h + 40).map(r => r?.length ?? 0));
  const dateHits = new Array(width).fill(0);
  for (const r of rows.slice(h + 1, h + 40)) r?.forEach((c, j) => { if (toIso(c)) dateHits[j]++; });
  const iData = dateHits.indexOf(Math.max(...dateHits));
  if (iData < 0 || dateHits[iData] === 0) return null;
  let iValor = -1;
  for (let j = 0; j < width && iValor < 0; j++) {
    if (j === iData || j === iSaldo || j === iCD || header[j]) continue;
    if (rows.slice(h + 1, h + 40).some(r => toIso(r?.[iData]) && num(r?.[j]) !== null)) iValor = j;
  }
  if (iValor < 0) return null;
  let saldoAnterior: number | undefined;
  let saldo: number | undefined;
  let quebra: string | undefined;
  const txs: ParsedBankTx[] = [];
  for (const r of rows.slice(h + 1)) {
    if (!r) continue;
    const label = norm(r[iData]);
    if (saldoAnterior === undefined && label.startsWith('saldo')) { saldoAnterior = Math.round((num(r[iValor]) ?? 0) * 100) / 100; saldo = saldoAnterior; continue; }
    const data = toIso(r[iData]);
    const v = num(r[iValor]);
    if (!data || v === null || v === 0) continue;
    const cd = norm(r[iCD]);
    const tipo: 'entrada' | 'saida' | null = cd.startsWith('entrada') ? 'entrada' : cd.startsWith('saida') ? 'saida' : null;
    if (!tipo) continue;
    const valor = Math.round(Math.abs(v) * 100) / 100;
    const descricao = (iDesc >= 0 ? String(r[iDesc] ?? '').trim() : '') || 'Lançamento';
    txs.push({ data, descricao, valor, tipo });
    if (saldo !== undefined) {
      saldo = Math.round((saldo + (tipo === 'entrada' ? valor : -valor)) * 100) / 100;
      const impresso = iSaldo >= 0 ? num(r[iSaldo]) : null;
      if (impresso !== null && Math.abs(impresso - saldo) > 0.01 && !quebra) quebra = `Saldo não fecha em ${data.split('-').reverse().join('/')} (${descricao}): planilha ${impresso.toFixed(2)}, calculado ${saldo.toFixed(2)}.`;
    }
  }
  if (!txs.length) return null;
  const avisos = [`Planilha manual lida pelo conteúdo: ${txs.length} lançamento(s); sentido pela coluna "Entrada/Saída".`];
  if (quebra) avisos.push(quebra);
  const r = finish('xlsx', txs, { saldoFinalInformado: quebra ? undefined : saldo });
  r.avisos = avisos;
  return r;
}

/**
 * PDF: leitura por linhas "data ... valor". Sempre exige conferência manual.
 * Se o PDF tiver o bloco "Lançamentos futuros" (ex.: Banco do Brasil), somente
 * essas linhas são importadas, como PREVISTAS — os lançamentos efetivados vêm do
 * OFX, evitando duplicidade. O lançamento real substitui o previsto ao chegar.
 */
export function parsePdfLines(lines: string[]): BankParseResult {
  const txs: ParsedBankTx[] = [];
  const futuros: ParsedBankTx[] = [];
  let inFuturos = false;
  let bloqN = 0, bloqT = 0;
  let saldoConta: number | undefined; let saldoContaData: string | undefined;
  let investido: number | undefined; let saldoTotal: number | undefined;
  let fundos: number | undefined; let inFundos = false;
  const all = stripAccents(lines.join(' '));
  // Só o PDF do Banco do Brasil é usado apenas para futuros/saldos (os efetivados vêm do OFX).
  // Sicredi: saldos vêm no rodapé ("Saldo Atual", "Saldo bloqueado", "Saldo de investimentos com resgate automático").
  const isSicredi = /saldo de investimentos com resgate autom/i.test(all);
  const isSicoob = isSicoobText(all);
  let sicoobLast: ParsedBankTx | null = null;
  let sicData: string | undefined; let sicBloq: number | undefined; let sicRetido: number | undefined;
  const isBB = /banco do brasil|bb\.com\.br|bb rende facil|invest\.?\s*resgate\s*autom|s a l d o|total diario/i.test(all);
  // Ano de referência para bancos que imprimem a data sem ano (ex.: Sicoob "01/09").
  const anoRef = all.match(/\d{2}\/\d{2}\/(\d{4})/)?.[1] ?? String(new Date().getFullYear());
  const VAL = /(-?\s?R?\$?\s?\(?\d{1,3}(?:\.\d{3})*,\d{2}\)?(?:\s?[DC*]|\s?-(?!\s?\d))?)/gi;
  const lastVal = (s: string) => { const v = [...s.matchAll(VAL)].map(m => m[1]); return v.length ? parseBRNumber(v[v.length - 1]) : undefined; };
  // Sicoob e outros: o PDF quebra o lançamento em pedaços — o valor pode vir sozinho na linha
  // de cima e o marcador D/C sozinho na linha de baixo. Juntamos os pedaços (não se aplica ao BB).
  let pendVal: string | undefined;
  let semMarcador: ParsedBankTx | null = null;
  let saldoAnterior: number | undefined;
  // Sicoob: o C/D do saldo pode vir sozinho na linha de baixo ("2.412,00" / "SALDO DO DIA" / "D").
  let saldoPend: 'anterior' | 'conta' | null = null;
  // BB: a linha logo abaixo do lançamento traz o complemento (quem pagou/recebeu).
  let bbUltimo: ParsedBankTx | null = null;
  const bbLimpa = (d: string) => d
    .replace(/^(\d{2}\/\d{2}\/\d{4}\s+)?\d{4}\s+\d{5}\s+/, '')
    .replace(/\s+[\d.]+$/, '').trim();
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    const plain = stripAccents(line);
    if (isSicoob && /^(resumo|saldo|sicoob|sistema de cooperativas|plataforma de servicos|coop\.|conta:|periodo:|historico de movimentacao|data historico|lancamentos futuros)\b/i.test(plain)) sicoobLast = null;
    if (isBB && !line) continue;
    if (isBB && bbUltimo && line && !/^\d{2}\/\d{2}\/\d{4}\s/.test(line)) {
      const comp = line.replace(/^\d{2}\/\d{2}\s+\d{2}:\d{2}\s+/, '').replace(/^[\d.\/-]{8,}\s+/, '').replace(/^\d{3}\s+\d{4}\s+\d{11,14}\s+/, '').trim();
      if (comp && !/^(https?:|lancamentos|data\b|cobranca referente)/i.test(stripAccents(comp)) && comp.length <= 60) bbUltimo.descricao = `${bbUltimo.descricao} - ${comp}`;
      bbUltimo = null;
      if (comp && !/^https?:/i.test(comp)) continue;
    }
    bbUltimo = null;
    if (/lancamentos\s+futuros/i.test(plain)) { inFuturos = true; continue; }
    // BB: "Saldo de fundos de investimento" traz o saldo real da aplicação (com rendimento).
    // O "Saldo" do resumo já desconta débitos aprovisionados (futuros) — não usar como total.
    if (/saldo\s+de\s+fundos\s+de\s+investimento/i.test(plain)) { inFundos = true; continue; }
    if (inFundos) { const v = lastVal(line); if (v !== undefined) fundos = Math.round(((fundos ?? 0) + v) * 100) / 100; continue; }
    if (isSicredi && !inFuturos) {
      const md = plain.match(/saldo em (\d{2}\/\d{2}\/\d{4})/i); if (md) { sicData = toIsoDate(md[1]) ?? undefined; continue; }
      if (/^saldo\s+atual/i.test(plain)) { const v = lastVal(line); if (v !== undefined) { saldoConta = v; saldoContaData = sicData; } continue; }
      if (/^saldo\s+bloqueado/i.test(plain)) { sicBloq = lastVal(line); continue; }
      if (/^saldo\s+de\s+investimentos/i.test(plain)) { investido = lastVal(line); continue; }
    }
    if (/^invest\.?\s*resgate\s*autom/i.test(plain)) { investido = lastVal(line); continue; }
    // Sicoob (resumo): "(+) SALDO EM RDC AUTOMÁTICO: 27.356,76C" = saldo aplicado.
    if (/^\(\+\)\s*saldo\s+em\s+rdc/i.test(plain)) { investido = lastVal(line); continue; }
    if (/^saldo\s+aprovisionado/i.test(plain)) continue;
    if (/^saldo\s+-?\s*\d/i.test(plain) && investido !== undefined) continue;
    if (!isBB && /^[DC]\*?$/i.test(line)) {
      if (saldoPend) {
        if (/^d/i.test(line)) {
          if (saldoPend === 'anterior' && saldoAnterior !== undefined) saldoAnterior = -Math.abs(saldoAnterior);
          if (saldoPend === 'conta' && saldoConta !== undefined) saldoConta = -Math.abs(saldoConta);
        }
        saldoPend = null; semMarcador = null; continue;
      }
      if (semMarcador) semMarcador.tipo = /^d/i.test(line) ? 'saida' : 'entrada';
      semMarcador = null; continue;
    }
    if (!isBB && /^-?\d{1,3}(?:\.\d{3})*,\d{2}\s?[DC*]?$/i.test(line)) { pendVal = line; continue; }
    const dm = line.match(/^(\d{2}\/\d{2}(?:\/\d{2,4})?)\s+(.*)$/);
    if (!dm) {
      if (isSicoob && sicoobLast) {
        const comp = sicoobComplement(line);
        if (comp && sicoobLast.descricao.length + comp.length < 400) sicoobLast.descricao += ` - ${comp}`;
      }
      continue;
    }
    sicoobLast = null;
    const pv = pendVal; pendVal = undefined; semMarcador = null; saldoPend = null;
    const pvSemMarca = !!pv && !/[DC*]$/i.test(pv.trim());
    const data = toIsoDate(dm[1].length === 5 ? `${dm[1]}/${anoRef}` : dm[1]);
    if (!data) continue;
    if (/\bs\s*a\s*l\s*d\s*o\b/i.test(dm[2]) && /anterior/i.test(dm[2]) && !/bloq/i.test(dm[2])) {
      const lv = lastVal(dm[2]);
      const v = lv ?? (pv ? parseBRNumber(pv) : undefined); if (v !== undefined) saldoAnterior = v;
      if (lv === undefined && pvSemMarca && !isBB) saldoPend = 'anterior';
      continue;
    }
    if (!inFuturos && /\bs\s*a\s*l\s*d\s*o\b/i.test(dm[2]) && !/anterior/i.test(dm[2])) {
      const lv = lastVal(dm[2]);
      const v = lv ?? (!isBB && pv ? parseBRNumber(pv) : undefined);
      // Alguns PDFs (BB "Extrato de Conta Corrente") listam do dia mais novo para o mais antigo: vale o saldo mais recente.
      if (v !== undefined && (!saldoContaData || data >= saldoContaData)) {
        saldoConta = v; saldoContaData = data;
        if (lv === undefined && pvSemMarca && !isBB) saldoPend = 'conta';
      }
      continue;
    }
    let vals = [...dm[2].matchAll(VAL)].map(m => m[1]);
    let body = dm[2];
    if (!vals.length && !isBB && pv) { vals = [pv]; body = `${dm[2]} ${pv}`; }
    if (!vals.length) continue;
    const valStr = vals.length >= 2 ? vals[vals.length - 2] : vals[0];
    const v = parseBRNumber(valStr);
    let descricao = body.slice(0, body.indexOf(vals[0])).replace(/\s*R\$\s*$/i, '').trim();
    if (isBB) descricao = bbLimpa(descricao);
    if (!descricao || SKIP_RE.test(descricao) || v === 0) continue;
    if (BLOCKED_DEPOSIT_RE.test(descricao) || /\*$/.test(valStr.trim())) { bloqN++; bloqT += Math.abs(v); continue; }
    // Sentido: sinal/marcador D-C; sem marcador, "DÉB."/"PIX EMIT." etc. na descrição indicam saída.
    const s = valStr.trim();
    const temMarcador = /^[-(]/.test(s) || /[-DC)]$/i.test(s);
    const debDesc = /^(deb|debito|pagamento|pgto|pix emit|saque|tarifa)/i.test(stripAccents(descricao));
    const tipo: 'entrada' | 'saida' = v < 0 ? 'saida' : (!temMarcador && debDesc ? 'saida' : 'entrada');
    const tx: ParsedBankTx = { data, descricao, valor: Math.abs(v), tipo };
    if (inFuturos) futuros.push({ ...tx, futuro: true }); else { txs.push(tx); if (isBB) bbUltimo = tx; }
    if (!temMarcador && !isBB) semMarcador = inFuturos ? futuros[futuros.length - 1] : tx;
    if (isSicoob) sicoobLast = inFuturos ? futuros[futuros.length - 1] : tx;
  }
  // Sicredi: depósito de cheque cujo valor está em "Saldo bloqueado" ainda não conta no saldo.
  if (isSicredi && sicBloq && sicBloq > 0) {
    // O lançamento fica (o Sicredi não cria outra linha ao liberar); o valor vira "retido", como no Inter.
    sicRetido = Math.round(sicBloq * 100) / 100;
  }
  // Conferência interna: saldo anterior + movimento deve dar o saldo final do PDF.
  let avisoFecha: string[] = [];
  if (saldoAnterior !== undefined && saldoConta !== undefined) {
    const mov = txs.reduce((a, t) => a + (t.tipo === 'entrada' ? t.valor : -t.valor), 0);
    const dif = Math.round((saldoAnterior + mov - saldoConta - (sicRetido ?? 0)) * 100) / 100;
    if (Math.abs(dif) >= 0.01) avisoFecha = [`Atenção: a leitura do PDF não fecha com o saldo final do extrato (diferença de ${dif.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}). Confira as linhas antes de importar.`];
  }
  const saldos: Partial<BankParseResult> = {};
  // BB: sem movimento depois do último saldo, o extrato cobre até a data de emissão/impressão.
  if (isBB && saldoContaData && !inFuturos) {
    const em = all.match(/data de emissao.*?(\d{2}\/\d{2}\/\d{4})/i)?.[1] ?? all.match(/impresso .{0,80}? em (\d{2}\/\d{2}\/\d{4})/i)?.[1];
    const emIso = em ? toIsoDate(em) : null;
    if (emIso && emIso > saldoContaData && !txs.some(t => t.data > saldoContaData!)) saldoContaData = emIso;
  }
  if (saldoConta !== undefined && saldoContaData) {
    saldos.saldoFinalInformado = saldoConta;
    saldos.periodoFim = saldoContaData;
    const aplic = fundos ?? investido;
    if (saldoTotal === undefined && aplic !== undefined) saldoTotal = Math.round((saldoConta + aplic) * 100) / 100;
    if (saldoTotal !== undefined) saldos.saldoComAplicacaoInformado = saldoTotal;
    if (sicRetido) saldos.saldoRetidoInformado = sicRetido;
  }
  const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const avisoSaldo = saldos.saldoComAplicacaoInformado !== undefined
    ? [`Saldos lidos do PDF em ${saldoContaData!.split('-').reverse().join('/')}: em conta ${fmt(saldoConta!)} · total com aplicação ${fmt(saldos.saldoComAplicacaoInformado)}.`]
    : [];
  if (isBB && (futuros.length || saldos.saldoComAplicacaoInformado !== undefined)) {
    const r = finish('pdf', [...txs, ...futuros], { avisos: [
      ...avisoSaldo,
      ...avisoFecha,
      `${txs.length} lançamento(s) efetivado(s) lidos do PDF. Os que já existirem na conta (mesma data, valor e sentido, ex.: vindos do OFX) não serão gravados de novo.`,
      ...(futuros.length ? [`${futuros.length} lançamento(s) futuro(s) entram como "Previsto — aguardando extrato" e são trocados pelo real quando ele chegar.`] : []),
    ] });
    const efet = txs.map(t => t.data).sort();
    return { ...r, ...saldos, periodoInicio: efet[0] ?? saldos.periodoFim ?? r.periodoInicio, periodoFim: saldos.periodoFim ?? r.periodoFim };
  }
  // Demais bancos (ex.: Sicoob): efetivados + futuros como previstos.
  const r = finish('pdf', [...txs, ...futuros], { avisos: [
    ...avisoSaldo,
    ...avisoFecha,
    ...avisoBloqueados(bloqN, bloqT),
    ...(isSicoob ? ['Sicoob: detalhes dos favorecidos lidos do PDF.'] : []),
    ...(sicRetido ? [`Cheque bloqueado de R$ ${fmt(sicRetido)}: o lançamento entra normalmente e o valor aparece como "bloqueado" até a liberação (em conta ${fmt(saldoConta!)}).`] : []),
    'Leitura de PDF é aproximada: confira cada linha, os totais e o sentido (entrada/saída) antes de importar.',
    ...(futuros.length ? [`${futuros.length} lançamento(s) futuro(s) entram como "Previsto — aguardando extrato" e são trocados pelo real quando ele chegar.`] : []),
  ] });
  const efet = txs.map(t => t.data).sort();
  return { ...r, ...saldos, periodoInicio: efet[0] ?? r.periodoInicio, periodoFim: saldos.periodoFim ?? efet[efet.length - 1] ?? r.periodoFim };
}

/**
 * Itaú também entrega o extrato pelo navegador como PDF somente-imagem. Esta rotina recebe
 * exclusivamente o texto reconhecido da imagem e aceita o resultado apenas quando os saldos
 * diários impressos fecham com os lançamentos. Dados do titular são deliberadamente ignorados.
 */
export function parseItauImageText(text: string): BankParseResult {
  const normalized = text.replace(/\u00a0/g, ' ');
  const lines = normalized.split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const joined = stripAccents(normalized).toLowerCase();
  if (!joined.includes('itau') || !joined.includes('extrato') || !joined.includes('lancamentos')) {
    throw new Error('A imagem não foi reconhecida como um extrato do Itaú. Nada foi importado.');
  }

  const moneyAtEnd = /(-?\s*\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;
  const saldoHeaderMatch = normalized.match(/saldo em conta[\s\S]{0,180}?R\$\s*(-?\s*\d{1,3}(?:\.\d{3})*,\d{2})/i);
  const periodo = normalized.match(/per[ií]odo de visualiza[cç][aã]o:\s*de\s*(\d{2}\/\d{2}\/\d{4})\s*at[eé]\s*(\d{2}\/\d{2}\/\d{4})/i);
  const saldoAtualCabecalho = saldoHeaderMatch ? parseBRNumber(saldoHeaderMatch[1]) : undefined;
  let saldoAnterior: number | undefined;
  const saldosDiarios = new Map<string, number>();
  type VisualTx = ParsedBankTx & { sinalExplicito: boolean };
  const visualTxs: VisualTx[] = [];

  for (const line of lines) {
    const dm = line.match(/^(\d{2}\/\d{2}\/\d{4})\s+(.+)$/);
    if (!dm) continue;
    const data = toIsoDate(dm[1]);
    let valueMatch = dm[2].match(moneyAtEnd);
    // Em valores muito pequenos e verdes, o OCR do PDF do Itaú pode apagar a vírgula
    // ("0,16" vira "016"). Só aceitamos essa correção em rendimento identificado.
    if (!valueMatch && /rend pago aplic aut mais/i.test(stripAccents(dm[2]))) {
      const compact = dm[2].match(/\b(\d{3})\s*$/);
      if (compact) {
        const corrected = `${compact[1][0]},${compact[1].slice(1)}`;
        valueMatch = Object.assign([compact[0], corrected], { index: compact.index ?? 0, input: dm[2], groups: undefined }) as RegExpMatchArray;
      }
    }
    if (!data || !valueMatch) continue;
    const valor = parseBRNumber(valueMatch[1]);
    const descricao = dm[2].slice(0, valueMatch.index).trim();
    const plain = stripAccents(descricao).toLowerCase();
    if (/saldo anterior/.test(plain)) { saldoAnterior = valor; continue; }
    if (/saldo total disponivel dia/.test(plain)) { saldosDiarios.set(data, valor); continue; }
    if (!descricao || valor === 0 || /saldo/.test(plain)) continue;
    visualTxs.push({ data, descricao, valor: Math.abs(valor), tipo: valor < 0 ? 'saida' : 'entrada', sinalExplicito: /^\s*-/.test(valueMatch[1]) });
  }

  if (saldoAnterior === undefined || saldosDiarios.size === 0 || visualTxs.length === 0) {
    throw new Error('Não foi possível ler com segurança o saldo e os lançamentos deste PDF do Itaú. Nada foi importado.');
  }

  const divergencias: string[] = [];
  let saldoCalculado = saldoAnterior;
  const datasSaldo = [...saldosDiarios.keys()].sort();
  let ultimaData = '';
  for (const dataSaldo of datasSaldo) {
    const trecho = visualTxs.filter(t => t.data > ultimaData && t.data <= dataSaldo);
    const informado = saldosDiarios.get(dataSaldo) ?? 0;
    const semSinal = trecho.filter(t => !t.sinalExplicito);
    // Quando a imagem apaga um sinal, os saldos oficiais tornam o sentido determinístico.
    // Testamos as combinações e só aceitamos se houver uma única solução exata.
    const possibilidades: Array<Array<'entrada' | 'saida'>> = [];
    if (semSinal.length <= 12) {
      for (let mask = 0; mask < 2 ** semSinal.length; mask++) {
        const kinds = semSinal.map((_, i) => (mask & (1 << i)) ? 'saida' as const : 'entrada' as const);
        let candidato = saldoCalculado;
        let u = 0;
        trecho.forEach(t => {
          const tipo = t.sinalExplicito ? t.tipo : kinds[u++];
          candidato += tipo === 'entrada' ? t.valor : -t.valor;
        });
        if (Math.abs(candidato - informado) < 0.005) possibilidades.push(kinds);
      }
    }
    if (possibilidades.length === 1) {
      let u = 0;
      trecho.forEach(t => { if (!t.sinalExplicito) t.tipo = possibilidades[0][u++]; });
    }
    trecho.forEach(t => { saldoCalculado += t.tipo === 'entrada' ? t.valor : -t.valor; });
    const diferenca = Math.round((saldoCalculado - informado) * 100) / 100;
    if (Math.abs(diferenca) >= 0.01) {
      divergencias.push(`${dataSaldo.split('-').reverse().join('/')}: diferença de R$ ${fmtBR(Math.abs(diferenca))} entre as linhas reconhecidas e o saldo do banco.`);
    }
    saldoCalculado = informado;
    ultimaData = dataSaldo;
  }

  const ultimoSaldo = saldosDiarios.get(datasSaldo[datasSaldo.length - 1]);
  const diferencaCabecalho = saldoAtualCabecalho !== undefined && ultimoSaldo !== undefined
    ? Math.round((saldoAtualCabecalho - ultimoSaldo) * 100) / 100
    : 0;
  const avisos = [
    'Este PDF do Itaú é uma imagem. A leitura visual exige conferência de todas as linhas antes da importação.',
    ...(Math.abs(diferencaCabecalho) >= 0.01
      ? [`O saldo atual do cabeçalho (${fmtBR(saldoAtualCabecalho ?? 0)}) difere em R$ ${fmtBR(Math.abs(diferencaCabecalho))} do último saldo diário (${fmtBR(ultimoSaldo ?? 0)}). Essa diferença não foi criada como lançamento.`]
      : []),
    ...divergencias,
  ];
  const txs = visualTxs.map(({ sinalExplicito: _sinal, ...tx }) => tx);
  const result = finish('pdf', txs, {
    banco: 'Itaú',
    periodoInicio: periodo ? toIsoDate(periodo[1]) ?? undefined : undefined,
    periodoFim: datasSaldo[datasSaldo.length - 1],
    saldoFinalInformado: ultimoSaldo,
    saldoAtualCabecalho,
    bloqueiaImportacao: divergencias.length > 0,
    divergencias,
    avisos,
  });
  result.periodoInicio = periodo ? toIsoDate(periodo[1]) ?? result.periodoInicio : result.periodoInicio;
  result.periodoFim = datasSaldo[datasSaldo.length - 1] ?? (periodo ? toIsoDate(periodo[2]) ?? result.periodoFim : result.periodoFim);
  return result;
}

/**
 * Caixa "Extrato por período" (pdfmake, somente-imagem). Lê só o texto reconhecido e
 * aceita apenas se, dia a dia, saldo anterior + lançamentos = "SALDO DIA" impresso.
 */
export function parseCaixaImageText(text: string): BankParseResult {
  const lines = text.replace(/\u00a0/g, ' ').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  // OCR às vezes cola um sinal após o C/D (ex.: "10.288,81 Dº"); aceita e descarta só esses sinais.
  const money = '(\\d{1,3}(?:\\.\\d{3})*,\\d{2})\\s*([CD])[º°ª\'"`´.,]?';
  const ant = text.match(new RegExp(`saldo anterior[^\\n]*?R\\$\\s*${money}`, 'i'));
  const periodo = text.match(/per[ií]odo dos lan[cç]amentos\s*(\d{2}\/\d{2}\/\d{4})\s*at[eé]\s*(\d{2}\/\d{2}\/\d{4})/i);
  if (!ant) throw new Error('Não foi possível ler o saldo anterior deste PDF da Caixa. Nada foi importado.');
  const signed = (v: string, cd: string) => (cd.toUpperCase() === 'D' ? -1 : 1) * parseBRNumber(v);
  const saldoAnterior = signed(ant[1], ant[2]);
  const rowRe = new RegExp(`^(\\d{2}\\/\\d{2}\\/\\d{4})\\s*-\\s*(\\d{2}:\\d{2}:\\d{2})\\s+(\\d+)\\s+(.+?)\\s+${money}\\s+${money}$`, 'i');
  const saldosDia = new Map<string, number>();
  const rows: Array<ParsedBankTx & { hora: string; saldoLinha: number }> = [];
  for (const line of lines) {
    const m = line.match(rowRe);
    if (!m) continue;
    const data = toIsoDate(m[1]);
    if (!data) continue;
    const desc = m[4].replace(/\s*\*\*[\d./*]+\s*$/, '').trim();
    if (/^saldo dia/i.test(stripAccents(desc))) { saldosDia.set(data, signed(m[7], m[8])); continue; }
    const valor = parseBRNumber(m[5]);
    if (!valor) continue;
    rows.push({ data, hora: m[2], descricao: desc, valor, tipo: m[6].toUpperCase() === 'D' ? 'saida' : 'entrada', saldoLinha: signed(m[7], m[8]) });
  }
  if (rows.length === 0 || saldosDia.size === 0) throw new Error('Não foi possível ler com segurança os lançamentos deste PDF da Caixa. Nada foi importado.');
  rows.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  const divergencias: string[] = [];
  // Fechamento por dia: usa "SALDO DIA" quando reconhecido; senão, o saldo impresso na própria linha
  // (na Caixa, cada linha traz o saldo de fechamento do dia).
  const fechamento = new Map<string, number>(saldosDia);
  // rows já está em ordem de horário: o último lançamento do dia traz o saldo de fechamento.
  for (const r of rows) if (!saldosDia.has(r.data)) fechamento.set(r.data, r.saldoLinha);
  let saldo = saldoAnterior;
  for (const dia of [...new Set(rows.map(r => r.data))].sort()) {
    rows.filter(r => r.data === dia).forEach(r => { saldo += r.tipo === 'entrada' ? r.valor : -r.valor; });
    saldo = Math.round(saldo * 100) / 100;
    const esperado = fechamento.get(dia)!;
    const diff = Math.round((saldo - esperado) * 100) / 100;
    if (Math.abs(diff) >= 0.01) { divergencias.push(`${dia.split('-').reverse().join('/')}: diferença de R$ ${fmtBR(Math.abs(diff))} entre as linhas reconhecidas e o saldo do banco.`); saldo = esperado; }
  }
  const dias = [...saldosDia.keys()].sort();
  const ultimoSaldo = saldosDia.get(dias[dias.length - 1])!;
  if (dias[dias.length - 1] >= rows[rows.length - 1].data && Math.abs(saldo - ultimoSaldo) >= 0.01 && !divergencias.length)
    divergencias.push(`Saldo final não fecha: calculado R$ ${fmtBR(saldo)}, banco R$ ${fmtBR(ultimoSaldo)}.`);
  const txs = rows.map(({ hora: _h, saldoLinha: _s, ...t }) => t);
  const fim = periodo ? toIsoDate(periodo[2]) ?? dias[dias.length - 1] : dias[dias.length - 1];
  const result = finish('pdf', txs, {
    banco: 'Caixa',
    periodoInicio: periodo ? toIsoDate(periodo[1]) ?? undefined : undefined,
    periodoFim: fim,
    saldoFinalInformado: saldosDia.get(dias[dias.length - 1]),
    bloqueiaImportacao: divergencias.length > 0,
    divergencias,
    avisos: ['Este PDF da Caixa é uma imagem. A leitura visual exige conferência de todas as linhas antes da importação.', ...divergencias],
  });
  if (periodo) result.periodoInicio = toIsoDate(periodo[1]) ?? result.periodoInicio;
  result.periodoFim = fim ?? result.periodoFim;
  return result;
}

const MESES_PT: Record<string, string> = { janeiro: '01', fevereiro: '02', marco: '03', abril: '04', maio: '05', junho: '06', julho: '07', agosto: '08', setembro: '09', outubro: '10', novembro: '11', dezembro: '12' };

/**
 * Extrato PicPay (PDF com texto): blocos por dia "dd de mês aaaa — Saldo ao final do dia".
 * O sentido vem do indicador impresso pelo banco (+R$ crédito / −R$ débito). Cada dia precisa fechar
 * com o saldo do fim do dia; qualquer diferença bloqueia a importação.
 */
export function parsePicPayLines(lines: string[]): BankParseResult {
  const dayRe = /^\s*(\d{1,2}) de ([a-zç]+) (\d{4})\s+saldo ao final do dia:\s*(-|−)?\s*r\$\s*([\d.,]+)/i;
  const txRe = /^\s*(\d{2}:\d{2})\s+(.+?)\s*([+\-−])\s*R\$\s*([\d.]+,\d{2})\s*$/;
  const skipRe = /^\s*(hora|tipo|documento emitido|\d{2}\/\d{2}\/\d{4} às|\d+ de \d+$|cpf:|extrato de conta|per[ií]odo|saldo final do per)/i;
  const saldos = new Map<string, number>();
  const txs: (ParsedBankTx & { prev: string; needsNext: boolean })[] = [];
  let dia: string | null = null;
  let prev = '';
  let last: (typeof txs)[number] | null = null;
  const titular = lines.find(l => l.trim())?.trim() ?? '';
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, '');
    const plain = stripAccents(l.toLowerCase());
    const d = plain.match(dayRe);
    if (d && MESES_PT[d[2]]) {
      dia = `${d[3]}-${MESES_PT[d[2]]}-${d[1].padStart(2, '0')}`;
      saldos.set(dia, (d[4] ? -1 : 1) * parseBRNumber(d[5]));
      prev = ''; last = null; continue;
    }
    const t = l.match(txRe);
    if (t && dia) {
      const cols = t[2].split(/\s{3,}/).map(c => c.trim()).filter(c => c && !/^com saldo$/i.test(c));
      const tipoTx = cols[0] ?? 'Lançamento';
      const nome = cols.slice(1).join(' ').replace(/\s*com saldo$/i, '').trim();
      const tx = { data: dia, descricao: nome ? `${tipoTx} ${nome}` : tipoTx, valor: parseBRNumber(t[4]), tipo: (t[3] === '+' ? 'entrada' : 'saida') as 'entrada' | 'saida', prev, needsNext: !nome && !!prev };
      if (!nome && prev) tx.descricao = `${tipoTx} ${prev}`;
      txs.push(tx); last = tx; prev = ''; continue;
    }
    if (skipRe.test(l) || !l.trim() || l.trim() === titular) { prev = ''; continue; }
    if (last?.needsNext) { last.descricao = `${last.descricao} ${l.trim()}`; last.needsNext = false; prev = ''; last = null; continue; }
    prev = l.trim(); last = null;
  }
  const out: ParsedBankTx[] = txs.map(({ data, descricao, valor, tipo }) => ({ data, descricao: descricao.replace(/\s+/g, ' '), valor, tipo }));
  const dias = [...saldos.keys()].sort();
  const divergencias: string[] = [];
  const net = new Map<string, number>();
  for (const x of out) net.set(x.data, Math.round(((net.get(x.data) ?? 0) + (x.tipo === 'entrada' ? x.valor : -x.valor)) * 100) / 100);
  for (let i = 1; i < dias.length; i++) {
    const esperado = Math.round((saldos.get(dias[i - 1])! + (net.get(dias[i]) ?? 0)) * 100) / 100;
    if (Math.abs(esperado - saldos.get(dias[i])!) > 0.01) divergencias.push(`Dia ${dias[i].split('-').reverse().join('/')}: saldo do extrato ${saldos.get(dias[i])!.toFixed(2)}, calculado ${esperado.toFixed(2)}.`);
  }
  const all = lines.join('\n');
  const finalM = stripAccents(all).match(/Saldo final do periodo[\s\S]{0,120}?R\$\s*([\d.]+,\d{2})/i);
  const saldoFim = dias.length ? saldos.get(dias[dias.length - 1])! : undefined;
  if (finalM && saldoFim !== undefined && Math.abs(parseBRNumber(finalM[1]) - saldoFim) > 0.01) divergencias.push(`Saldo final do período (${finalM[1]}) diferente do último dia (${saldoFim.toFixed(2)}).`);
  if (!out.length) divergencias.push('Nenhum lançamento lido neste PDF do PicPay.');
  const per = stripAccents(all).match(/(\d{1,2}) de ([a-z]+) de (\d{4}) a\s+(?:R\$\s*[\d.,]+\s+)?(\d{1,2}) de ([a-z]+) de (\d{4})/i);
  const res = finish('pdf', out, { banco: 'PicPay', saldoFinalInformado: divergencias.length ? undefined : saldoFim, bloqueiaImportacao: divergencias.length > 0, divergencias });
  if (per && MESES_PT[per[2].toLowerCase()] && MESES_PT[per[5].toLowerCase()]) {
    res.periodoInicio = `${per[3]}-${MESES_PT[per[2].toLowerCase()]}-${per[1].padStart(2, '0')}`;
    res.periodoFim = `${per[6]}-${MESES_PT[per[5].toLowerCase()]}-${per[4].padStart(2, '0')}`;
  }
  res.avisos = [`Extrato PicPay: ${out.length} lançamento(s) em ${dias.length} dia(s), conferidos pelo saldo do fim de cada dia.`, ...divergencias];
  return res;
}

export const isBradescoPdf = (lines: string[]) => {
  const all = stripAccents(lines.join(' '));
  return /extrato mensal \/ por periodo/i.test(all) && /total disponivel/i.test(all) && /dcto\./i.test(all);
};

/**
 * Bradesco "Extrato Mensal / Por Período": descrição em duas linhas (antes e depois do valor) e
 * um bloco "Últimos Lançamentos" que repete lançamentos já listados. Saldo final = último saldo
 * impresso; "Saldo Invest Fácil" nunca é saldo da conta. Cada bloco precisa fechar com os saldos.
 */
export function parseBradescoPdfLines(lines: string[]): BankParseResult {
  const VALLINE = /^(?:(\d{2}\/\d{2}\/\d{4})\s+)?(.*?)\s*(\d{3,})\s+(-?[\d.]+,\d{2})\s+(-?[\d.]+,\d{2})$/;
  const L = lines.map(l => l.replace(/\s+/g, ' ').trim());
  const out: ParsedBankTx[] = []; const seen = new Set<string>();
  const divergencias: string[] = [];
  let data: string | null = null; let head = ''; let last: ParsedBankTx | null = null;
  let saldo: number | undefined; let saldoFinal: number | undefined; let repetidos = 0;
  for (let i = 0; i < L.length; i++) {
    const line = L[i]; const plain = stripAccents(line);
    if (!line) continue;
    if (/^saldos invest/i.test(plain)) break;
    const sa = line.match(/^(\d{2}\/\d{2}\/\d{4})\s+SALDO ANTERIOR\s+(-?[\d.]+,\d{2})$/i);
    if (sa) { data = toIsoDate(sa[1]); saldo = parseBRNumber(sa[2]); last = null; head = ''; continue; }
    if (/^(total|data |os dados|extrato|agencia|ultimos lanc|\d{5} \|)/i.test(plain)) { last = null; continue; }
    const m = line.match(VALLINE);
    if (m && data !== null || (m && m[1])) {
      if (m![1]) data = toIsoDate(m![1]);
      const v = parseBRNumber(m![4]); const s = parseBRNumber(m![5]);
      const descricao = [head, m![2]].filter(Boolean).join(' ').trim() || 'Lançamento';
      head = '';
      if (saldo !== undefined && Math.abs(Math.round((saldo + v - s) * 100)) >= 1) divergencias.push(`Linha "${descricao}" (${m![4]}) não fecha com o saldo impresso ${m![5]}.`);
      saldo = s; saldoFinal = s;
      const key = `${data}|${m![3]}|${v}`;
      if (seen.has(key)) { repetidos++; last = null; continue; }
      seen.add(key);
      last = { data: data!, descricao, valor: Math.abs(v), tipo: v < 0 ? 'saida' : 'entrada' };
      out.push(last);
      continue;
    }
    // Linha só de texto: cabeçalho do próximo lançamento (se a seguinte for valor sem descrição) ou complemento do anterior.
    const next = L[i + 1]?.match(VALLINE);
    if (next && !next[2]) { head = line; continue; }
    if (last) { last.descricao = `${last.descricao} - ${line}`; last = null; continue; }
    head = line;
  }
  if (saldoFinal === undefined || !out.length) throw new Error('Não foi possível ler os lançamentos deste PDF do Bradesco. Nada foi importado.');
  const res = finish('pdf', out, { banco: 'Bradesco', saldoFinalInformado: saldoFinal });
  const datas = out.map(t => t.data).sort();
  res.periodoInicio = datas[0]; res.periodoFim = datas[datas.length - 1];
  res.saldoFinalInformado = saldoFinal;
  if (divergencias.length) res.bloqueiaImportacao = true;
  res.avisos = [
    `Extrato Bradesco: ${out.length} lançamento(s), saldo final em conta ${saldoFinal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
    ...(repetidos ? [`${repetidos} lançamento(s) repetido(s) em "Últimos Lançamentos" considerados uma vez só.`] : []),
    'O PDF não separa o valor aplicado: o aplicado segue calculado (informe-o em Contas e Extratos se precisar).',
    ...divergencias,
  ];
  return res;
}

export const isNiboContasPdf = (lines: string[]) => {
  const all = stripAccents(lines.join(' '));
  return /contas & extratos/i.test(all) && /identif\./i.test(all) && /saldo anterior/i.test(all);
};

/**
 * Nibo "Contas & Extratos": a data aparece só na 1ª linha de cada dia; saídas vêm entre parênteses;
 * o "Saldo" impresso (no fim do dia) é usado para conferir — se não fechar, bloqueia a importação.
 */
export function parseNiboContasPdfLines(lines: string[]): BankParseResult {
  const MONEY = /\(?-?[\d.]+,\d{2}\)?/;
  const TAIL = new RegExp(`^(?:(\\d{2}\\/\\d{2}\\/\\d{2,4})\\s+)?(.*?)\\s*(${MONEY.source})(?:\\s+(${MONEY.source}))?$`);
  const val = (s: string) => (s.startsWith('(') || s.startsWith('-') ? -1 : 1) * parseBRNumber(s.replace(/[()\-]/g, ''));
  const out: ParsedBankTx[] = []; const divergencias: string[] = [];
  let data: string | null = null; let saldo: number | undefined; let inicial: number | undefined; let started = false;
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    const plain = stripAccents(line.toLowerCase());
    if (!line || /^https?:/.test(plain) || /contas & extratos/.test(plain) || /^data nome/.test(plain)) continue;
    const sa = line.match(/^(\d{2}\/\d{2}\/\d{2,4})\s+Saldo anterior\s+(\(?-?[\d.]+,\d{2}\)?)$/i);
    if (sa) { saldo = val(sa[2]); inicial = saldo; started = true; continue; }
    if (!started) continue;
    const m = line.match(TAIL);
    if (!m || (!m[1] && !data) || !m[2]) continue;
    if (m[1]) data = toIsoDate(m[1]);
    if (!data) continue;
    const v = val(m[3]);
    const descricao = m[2].replace(/\bSem descri[cç][aã]o\b/i, '').replace(/\s+/g, ' ').trim() || 'Lançamento';
    out.push({ data, descricao, valor: Math.abs(v), tipo: v < 0 ? 'saida' : 'entrada' });
    if (saldo !== undefined) saldo = Math.round((saldo + v) * 100) / 100;
    if (m[4] !== undefined) {
      const impresso = val(m[4]);
      if (saldo !== undefined && Math.abs(saldo - impresso) > 0.005) {
        divergencias.push(`Dia ${data.split('-').reverse().join('/')}: saldo impresso ${m[4]}, calculado ${saldo.toFixed(2)}.`);
      }
      saldo = impresso;
    }
  }
  if (!out.length || inicial === undefined) throw new Error('Não foi possível ler os lançamentos deste PDF do Nibo. Nada foi importado.');
  const res = finish('pdf', out, { banco: 'Nibo', saldoFinalInformado: divergencias.length ? undefined : saldo, bloqueiaImportacao: divergencias.length > 0, divergencias });
  const datas = out.map(t => t.data).sort();
  res.periodoInicio = datas[0]; res.periodoFim = datas[datas.length - 1];
  res.saldoFinalInformado = divergencias.length ? undefined : saldo;
  res.avisos = [`Extrato Nibo: ${out.length} lançamento(s), conferidos pelos saldos impressos.`, ...divergencias];
  return res;
}

async function readPdfLines(buf: ArrayBuffer): Promise<string[]> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;
  const pdf = await openPdfDocument(pdfjsLib, buf);
  const out: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const byY = new Map<number, { x: number; s: string }[]>();
    for (const it of content.items as any[]) {
      const y = Math.round(it.transform[5]);
      const arr = byY.get(y) ?? [];
      arr.push({ x: it.transform[4], s: it.str });
      byY.set(y, arr);
    }
    [...byY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, items]) => out.push(items.sort((a, b) => a.x - b.x).map(i => i.s).join(' ')));
  }
  return out;
}

async function readPdfImageText(buf: ArrayBuffer): Promise<string> {
  const pdfjsLib = await import('pdfjs-dist');
  const { createWorker, PSM } = await import('tesseract.js');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;
  const pdf = await openPdfDocument(pdfjsLib, buf);
  const worker = await createWorker('por');
  // O extrato é uma única tabela; este modo preserva data, descrição e valor na mesma linha.
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
  const parts: string[] = [];
  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      // Aproxima 300 dpi para preservar vírgulas e sinais em valores pequenos.
      const viewport = page.getViewport({ scale: 4.2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Não foi possível preparar a leitura visual do PDF.');
      await page.render({ canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas);
      parts.push(result.data.text);
    }
  } finally {
    await worker.terminate();
  }
  return parts.join('\n');
}

/** BB "Extrato conta corrente" impresso pela tela do autoatendimento (PDF só imagem). */
export function isBBImageText(text: string): boolean {
  const t = stripAccents(text).toLowerCase();
  return t.includes('banco do brasil') && t.includes('extrato conta corrente') && /saldo anterior/.test(t);
}

/**
 * Recebe só o texto reconhecido da imagem. Cada linha traz data, agência, lote, histórico, documento, valor com C/D e,
 * às vezes, o saldo. A leitura visual pode errar dígitos: só é aceita quando o saldo anterior, cada saldo impresso
 * legível e o saldo final ("999 S A L D O") fecham com os lançamentos. Dados do titular são ignorados.
 */
export function parseBBImageText(text: string): BankParseResult {
  if (!isBBImageText(text)) throw new Error('A imagem não foi reconhecida como um extrato do Banco do Brasil. Nada foi importado.');
  const lines = text.replace(/\u00a0/g, ' ').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const fmt = (n: number) => `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  const br = (d: string) => d.split('-').reverse().join('/');
  const rowRe = /^(\d{2}\/\d{2}\/\d{4})\s+\d{4}\s+\d{5}\s+(.*)$/;
  const txs: ParsedBankTx[] = [];
  const divergencias: string[] = [];
  let saldo: number | undefined, saldoFinal: number | undefined, saldoData: string | undefined, last: ParsedBankTx | null = null, conferidos = 0;
  for (const line of lines) {
    const m = line.match(rowRe);
    if (!m) {
      // Complemento na linha de baixo (quem pagou/recebeu), sem data/hora/documento.
      if (last && saldoFinal === undefined && /[a-zÀ-ÿ]/i.test(line) && !/^cobran[cç]a referente/i.test(line)) {
        const comp = line.replace(/^\d{2}\/\d{2}\s+\d{2}:\d{2}\s+/, '').replace(/^\d{6,}\s+/, '').trim();
        if (comp) last.descricao += ` - ${comp}`;
      }
      last = null;
      continue;
    }
    last = null;
    const data = toIsoDate(m[1]);
    if (!data) continue;
    const amounts = [...m[2].matchAll(/(\d{1,3}(?:\.\d{3})*,\d{2})\s*([CD])(?![a-z])/g)].map(a => ({ v: parseBRNumber(a[1]), s: a[2], at: a.index! }));
    const rest = stripAccents(m[2]).toLowerCase().replace(/[^a-z0-9 ]/g, '');
    if (/saldo anterior/.test(rest)) {
      if (!amounts.length) throw new Error('Não foi possível ler o saldo anterior deste extrato do Banco do Brasil. Nada foi importado.');
      saldo = amounts[0].s === 'D' ? -amounts[0].v : amounts[0].v;
      continue;
    }
    if (/^\W*999\s*s ?a ?l ?d ?o\b/.test(rest) || /999\s*saldo/.test(rest.replace(/ /g, ''))) {
      if (amounts.length) { saldoFinal = amounts[0].s === 'D' ? -amounts[0].v : amounts[0].v; saldoData = data; }
      continue;
    }
    if (saldo === undefined || !amounts.length) { divergencias.push(`${br(data)}: linha sem valor legível ("${m[2].slice(0, 60)}").`); continue; }
    const [valor, impresso] = amounts;
    const historico = m[2].slice(0, valor.at).replace(/^\W+/, '').replace(/^(\d{3})\]?\s*/, '$1 ').replace(/\bBB(?=[A-Z])/g, 'BB ')
      .replace(/\s+[\d.]{4,}\s*$/, '').trim();
    const tx: ParsedBankTx = { data, descricao: historico || 'Lançamento', valor: valor.v, tipo: valor.s === 'D' ? 'saida' : 'entrada' };
    txs.push(tx); last = tx;
    saldo = r2(saldo + (valor.s === 'D' ? -valor.v : valor.v));
    if (impresso) {
      const informado = impresso.s === 'D' ? -impresso.v : impresso.v;
      if (Math.abs(informado - saldo) >= 0.01) divergencias.push(`${br(data)}: saldo impresso ${fmt(informado)} × calculado ${fmt(saldo)}.`);
      else conferidos++;
      saldo = informado;
    }
  }
  if (saldo === undefined || saldoFinal === undefined || !saldoData) throw new Error('Não foi possível ler com segurança o saldo anterior e o saldo final deste PDF do Banco do Brasil. Nada foi importado.');
  if (Math.abs(saldoFinal - saldo) >= 0.01) divergencias.push(`Saldo final impresso ${fmt(saldoFinal)} × calculado ${fmt(saldo)}.`);
  const fundos = text.match(/BB\s*RENDE\s*F[AÁ]CIL\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/im)?.[1];
  const total = fundos ? r2(saldoFinal + parseBRNumber(fundos)) : undefined;
  const r = finish('pdf', txs, { banco: 'Banco do Brasil', avisos: [
    'Este PDF do Banco do Brasil é uma imagem. A leitura visual exige conferência de todas as linhas antes da importação.',
    `Saldos lidos em ${br(saldoData)}: em conta ${fmt(saldoFinal)}${total !== undefined ? ` · total com aplicação ${fmt(total)}` : ''}. ${divergencias.length ? '' : `Saldo anterior, ${conferidos} saldo(s) impresso(s) e saldo final conferem com os lançamentos.`}`.trim(),
    ...divergencias,
  ] });
  return { ...r, saldoFinalInformado: saldoFinal, periodoFim: saldoData > todayBankDay() ? todayBankDay() : saldoData, bloqueiaImportacao: divergencias.length > 0, ...(total !== undefined ? { saldoComAplicacaoInformado: total } : {}) };
}

/** BB "Extrato de Conta Corrente" (Dia/Lote/Documento/Histórico/Valor) com sentido "(+)"/"(-)" após o valor. */
export function isBBContaCorrentePdf(lines: string[]): boolean {
  const all = stripAccents(lines.join('\n'));
  return /extrato de conta corrente/i.test(all) && /dia\s+lote\s+documento\s+historico/i.test(all) && /\d,\d{2}\s*\((\+|-)\)/.test(all);
}

/**
 * O histórico vem na linha ACIMA do lançamento e o complemento (quem pagou/recebeu) na linha ABAIXO.
 * O sentido vem do "(+)"/"(-)". Cada "Saldo do dia" é conferido; se não fechar, nada é importado.
 */
/**
 * Layout alternativo do BB (ex.: com BB Rende Fácil): a data fica sozinha (ou com o histórico) numa linha e o valor
 * na linha de baixo; "Saldo do dia" vem com 00/00/0000 e o saldo final como "S A L D O". Junta numa linha só.
 */
export function normalizeBBContaCorrenteLines(lines: string[]): string[] {
  const DATA = /^(\d{2}\/\d{2}\/\d{4}|00\/00\/0{3,4})\b\s*(.*)$/;
  const VALOR = /\d,\d{2}\s*\((\+|-)\)\s*$/;
  const out: string[] = []; let last = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\s+/g, ' ').trim();
    const m = line.match(DATA);
    if (!m) { out.push(line); continue; }
    const data = m[1].startsWith('00/') ? last : m[1];
    if (!m[1].startsWith('00/')) last = m[1];
    if (VALOR.test(m[2])) { out.push(`${data} ${m[2]}`); continue; }
    const next = (lines[i + 1] ?? '').replace(/\s+/g, ' ').trim();
    if (data && VALOR.test(next) && !DATA.test(next)) {
      if (m[2]) out.push(m[2]);
      out.push(`${data} ${next}`); i++; continue;
    }
    out.push(line);
  }
  return out;
}

export function parseBBContaCorrentePdfLines(input: string[]): BankParseResult {
  const lines = normalizeBBContaCorrenteLines(input);
  const txs: ParsedBankTx[] = [];
  const DT = /^(\d{2}\/\d{2}\/\d{4})\s+(.*?)\s*(\d{1,3}(?:\.\d{3})*,\d{2})\s*\((\+|-)\)\s*$/;
  const HEADER = /^(extrato de conta corrente|cliente\b|periodo:|agencia:|lancamentos$|dia\s+lote|\d{1,3}$)/i;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const limpaComp = (s: string) => s.replace(/^\d{2}\/\d{2}\s+\d{2}:\d{2}\s+/, '').replace(/^\d{11,14}\s+/, '').trim();
  let buf: string[] = [];
  let ultimo: ParsedBankTx | null = null; let ultimoTemComp = false;
  let saldoAnterior: number | undefined; let corrente: number | undefined;
  let saldoFinal: number | undefined; let saldoData: string | undefined; let investido: number | undefined;
  const erros: string[] = [];
  const anexa = (t: ParsedBankTx | null, partes: string[]) => {
    for (const p of partes) {
      const c = limpaComp(p); if (!c || !t) continue;
      t.descricao = ultimoTemComp ? `${t.descricao} ${c}` : `${t.descricao} - ${c}`; ultimoTemComp = true;
    }
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    const plain = stripAccents(line);
    if (!line || HEADER.test(plain)) continue;
    if (/^informacoes adicionais/i.test(plain)) break;
    const m = line.match(DT);
    if (!m) { buf.push(line); continue; }
    const data = toIsoDate(m[1]); if (!data) continue;
    const v = parseBRNumber(m[3]) * (m[4] === '-' ? -1 : 1);
    const body = stripAccents(m[2]);
    if (/saldo anterior/i.test(body)) { saldoAnterior = v; corrente = v; anexa(ultimo, buf); buf = []; continue; }
    if (/saldo do dia|s a l d o/i.test(body)) {
      anexa(ultimo, buf); buf = []; ultimo = null;
      if (corrente !== undefined && Math.abs(r2(corrente) - v) >= 0.01) erros.push(`${m[1]}: lançamentos somam ${r2(corrente).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}, extrato mostra ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
      corrente = v; saldoFinal = v; saldoData = data; continue;
    }
    anexa(ultimo, buf.slice(0, -1));
    const hist = buf.length ? buf[buf.length - 1] : '';
    buf = [];
    const inline = limpaComp(m[2].replace(/^\d{1,5}(\s+|$)/, '').replace(/^\d{1,5}(\s+|$)/, '').replace(/^\d{6,}(\s+|$)/, ''));
    const descricao = [hist, inline].filter(Boolean).join(' - ') || 'Lançamento BB';
    const tx: ParsedBankTx = { data, descricao, valor: Math.abs(v), tipo: v < 0 ? 'saida' : 'entrada' };
    txs.push(tx); ultimo = tx; ultimoTemComp = !!inline;
    if (corrente !== undefined) corrente += v;
  }
  const ia = lines.map(l => stripAccents(l.replace(/\s+/g, ' ').trim())).find(l => /^invest\.?\s*resgate\s*autom/i.test(l));
  const im = ia?.match(/(\d{1,3}(?:\.\d{3})*,\d{2})\s*\((\+|-)\)/);
  if (im) investido = parseBRNumber(im[1]) * (im[2] === '-' ? -1 : 1);
  if (saldoAnterior === undefined || saldoFinal === undefined || !saldoData) throw new Error('Não foi possível ler o saldo anterior e o saldo final deste PDF do Banco do Brasil. Nada foi importado.');
  if (erros.length) throw new Error(`A leitura do PDF do Banco do Brasil não fecha com o "Saldo do dia" impresso (${erros.join('; ')}). Nada foi importado.`);
  const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const total = investido !== undefined ? r2(saldoFinal + investido) : undefined;
  const r = finish('pdf', txs, { banco: 'Banco do Brasil', avisos: [
    `Saldos do PDF em ${saldoData.split('-').reverse().join('/')}: em conta ${fmt(saldoFinal)}${total !== undefined ? ` · total com aplicação ${fmt(total)}` : ''}. Todos os "Saldo do dia" conferem com os lançamentos.`,
  ] });
  return { ...r, saldoFinalInformado: saldoFinal, periodoFim: saldoData, ...(total !== undefined ? { saldoComAplicacaoInformado: total } : {}) };
}

/** Nubank PJ: "Movimentações" com dias "29 SET 2026", blocos "Total de entradas/saídas" e "Saldo do dia". */
export function isNubankPjPdf(lines: string[]): boolean {
  const all = stripAccents(lines.join('\n'));
  return /nubank|nu pagamentos/i.test(all) && /movimentacoes/i.test(all) && /saldo do dia/i.test(all) && /\d{2} [A-Z]{3} \d{4}\s+total de (entradas|saidas)/i.test(all);
}

/**
 * O sentido vem do bloco ("Total de entradas" / "Total de saídas"), nunca do sinal.
 * O rendimento diário não aparece como linha: a diferença positiva até o "Saldo do dia" vira "Rendimento líquido".
 * O total de rendimentos e o saldo final têm que bater com o resumo; senão nada é importado.
 */
export function parseNubankPjPdfLines(lines: string[]): BankParseResult {
  const MESES: Record<string, string> = { JAN: '01', FEV: '02', MAR: '03', ABR: '04', MAI: '05', JUN: '06', JUL: '07', AGO: '08', SET: '09', OUT: '10', NOV: '11', DEZ: '12' };
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const VAL = '(\\d{1,3}(?:\\.\\d{3})*,\\d{2})';
  const num = (s: string) => parseBRNumber(s.replace(/\s/g, ''));
  const txs: ParsedBankTx[] = [];
  let saldoInicial: number | undefined, saldoFinal: number | undefined, rendResumo: number | undefined;
  let fimPeriodo: string | undefined;
  let data: string | undefined, sentido: 'entrada' | 'saida' | undefined, corrente: number | undefined, movimentos = false;
  let rendTotal = 0; const erros: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim(); const plain = stripAccents(line);
    const per = plain.match(/a (\d{1,2}) DE ([A-Z]+) DE (\d{4})\s+VALORES/i);
    if (per && !fimPeriodo) { const m = MESES[per[2].slice(0, 3).toUpperCase()]; if (m) fimPeriodo = `${per[3]}-${m}-${per[1].padStart(2, '0')}`; }
    if (!movimentos) {
      let m;
      if ((m = plain.match(new RegExp(`^saldo inicial\\s+-?${VAL}$`, 'i')))) saldoInicial = num(m[1]);
      else if ((m = plain.match(new RegExp(`^rendimento liquido\\s+([+-])\\s*${VAL}$`, 'i')))) rendResumo = num(m[2]) * (m[1] === '-' ? -1 : 1);
      else if ((m = plain.match(new RegExp(`^saldo final do periodo\\s+-?${VAL}$`, 'i')))) saldoFinal = num(m[1]);
      else if (/^movimentacoes$/i.test(plain)) { movimentos = true; corrente = saldoInicial; }
      continue;
    }
    const dia = plain.match(/^(\d{2}) ([A-Z]{3}) (\d{4})\s+total de (entradas|saidas)/i);
    if (dia) { data = `${dia[3]}-${MESES[dia[2].toUpperCase()]}-${dia[1]}`; sentido = /entradas/i.test(dia[4]) ? 'entrada' : 'saida'; continue; }
    if (/^total de entradas/i.test(plain)) { sentido = 'entrada'; continue; }
    if (/^total de saidas/i.test(plain)) { sentido = 'saida'; continue; }
    const sd = plain.match(new RegExp(`^saldo do dia\\s+(-?)\\s*${VAL}$`, 'i'));
    if (sd) {
      const v = num(sd[2]) * (sd[1] ? -1 : 1);
      if (corrente !== undefined && data) {
        const diff = r2(v - corrente);
        if (diff > 0 && diff <= Math.abs(v) * 0.001) { txs.push({ data, descricao: 'Rendimento líquido', valor: diff, tipo: 'entrada' }); rendTotal += diff; }
        else if (Math.abs(diff) >= 0.01) erros.push(`${data.split('-').reverse().join('/')}: lançamentos somam ${fmt(corrente)}, extrato mostra ${fmt(v)}`);
      }
      corrente = v; sentido = undefined; continue;
    }
    if (!data || !sentido) continue;
    const tx = line.match(new RegExp(`^(.+?)\\s+${VAL}$`));
    if (!tx || !/(pix|boleto|transfer|pagamento|reembolso|deposito|tarifa|compra|resgate|aplicacao|debito|credito|estorno|ted|doc)/i.test(stripAccents(tx[1]))) continue;
    const cols = raw.trim().replace(new RegExp(`\\s*${VAL}\\s*$`), '').split(/\s{3,}/);
    const tipo = cols[0].trim(); const nome = cols.slice(1).join(' ').split(' - ')[0].trim();
    const valor = num(tx[2]);
    txs.push({ data, descricao: nome ? `${tipo.trim()} - ${nome}` : tipo.trim(), valor, tipo: sentido });
    if (corrente !== undefined) corrente = r2(corrente + (sentido === 'entrada' ? valor : -valor));
  }
  if (saldoInicial === undefined || saldoFinal === undefined) throw new Error('Não foi possível ler o saldo inicial e o saldo final deste PDF do Nubank. Nada foi importado.');
  if (corrente !== undefined && saldoFinal !== undefined) {
    const diff = r2(saldoFinal - corrente);
    if (diff > 0 && diff <= saldoFinal * 0.001) { txs.push({ data: fimPeriodo ?? data!, descricao: 'Rendimento líquido', valor: diff, tipo: 'entrada' }); rendTotal += diff; }
    else if (Math.abs(diff) >= 0.01) erros.push(`saldo final: lançamentos somam ${fmt(corrente)}, extrato mostra ${fmt(saldoFinal)}`);
  }
  if (erros.length) throw new Error(`A leitura do PDF do Nubank não fecha com os saldos impressos (${erros.join('; ')}). Nada foi importado.`);
  if (rendResumo !== undefined && Math.abs(r2(rendTotal) - rendResumo) >= 0.01) throw new Error(`Os rendimentos calculados (${fmt(rendTotal)}) não batem com o "Rendimento líquido" do extrato (${fmt(rendResumo)}). Nada foi importado.`);
  const fim = fimPeriodo ?? data!;
  const r = finish('pdf', txs, { banco: 'Nubank', avisos: [`Saldo do PDF em ${fim.split('-').reverse().join('/')}: ${fmt(saldoFinal)}. Rendimentos do período (${fmt(r2(rendTotal))}) entraram como "Rendimento líquido" para classificar. Todos os "Saldo do dia" conferem.`] });
  return { ...r, saldoFinalInformado: saldoFinal, periodoFim: fim };
}

export const isC6Pdf = (lines: string[]) => {
  const all = stripAccents(lines.join('\n'));
  return /c6 bank/i.test(all) && /saldo contabil do dia/i.test(all) && /periodo da exportacao/i.test(all);
};

/**
 * Extrato C6 Bank: "dd/mm dd/mm Tipo Descrição -R$ 6,90" e "Saldo contábil do dia dd/mm/aa R$ 67,42".
 * O saldo inicial é deduzido do primeiro saldo impresso; todos os saldos seguintes e os totais
 * de entradas/saídas do mês precisam fechar, senão nada é importado.
 */
export function parseC6PdfLines(lines: string[]): BankParseResult {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const VAL = '(-?)\\s*R\\$\\s*(\\d{1,3}(?:\\.\\d{3})*,\\d{2})';
  const all = stripAccents(lines.join(' '));
  const per = all.match(/(\d{2})\/(\d{2})\/(\d{4})\s+a\s+(\d{2})\/(\d{2})\/(\d{4})/);
  if (!per) throw new Error('Não foi possível ler o período deste PDF do C6. Nada foi importado.');
  const anoIni = +per[3], mesIni = +per[2];
  const isoOf = (d: string, m: string) => `${+m < mesIni ? anoIni + 1 : anoIni}-${m}-${d}`;
  type Bloco = { txs: ParsedBankTx[]; saldo?: number; data?: string };
  const blocos: Bloco[] = []; let cur: Bloco = { txs: [] };
  let totE = 0, totS = 0; const totais: { e: number; s: number }[] = [];
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim(); const plain = stripAccents(line);
    let m;
    if ((m = plain.match(new RegExp(`entradas:\\s*${VAL}.*saidas:\\s*${VAL}`, 'i')))) { totais.push({ e: parseBRNumber(m[2]), s: parseBRNumber(m[4]) }); continue; }
    if ((m = plain.match(new RegExp(`^saldo contabil do dia (\\d{2})\\/(\\d{2})\\/\\d{2}\\s+${VAL}$`, 'i')))) {
      cur.saldo = parseBRNumber(m[4]) * (m[3] ? -1 : 1); cur.data = isoOf(m[1], m[2]); blocos.push(cur); cur = { txs: [] }; continue;
    }
    if ((m = line.match(new RegExp(`^(\\d{2})\\/(\\d{2})\\s+\\d{2}\\/\\d{2}\\s+(.+?)\\s+${VAL}$`)))) {
      const valor = parseBRNumber(m[5]); const tipo = m[4] ? 'saida' : 'entrada';
      if (tipo === 'saida') totS += valor; else totE += valor;
      cur.txs.push({ data: isoOf(m[1], m[2]), descricao: m[3].trim(), valor, tipo });
    }
  }
  if (cur.txs.length) throw new Error('O PDF do C6 tem lançamentos sem "Saldo contábil do dia" logo abaixo. Nada foi importado.');
  if (!blocos.length) throw new Error('Nenhum lançamento encontrado neste PDF do C6. Nada foi importado.');
  const mov = (b: Bloco) => b.txs.reduce((s, t) => s + (t.tipo === 'entrada' ? t.valor : -t.valor), 0);
  const saldoInicial = r2(blocos[0].saldo! - mov(blocos[0]));
  let corrente = saldoInicial; const erros: string[] = [];
  for (const b of blocos) {
    corrente = r2(corrente + mov(b));
    if (Math.abs(corrente - b.saldo!) >= 0.01) erros.push(`${b.data!.split('-').reverse().join('/')}: lançamentos somam ${fmt(corrente)}, extrato mostra ${fmt(b.saldo!)}`);
    corrente = b.saldo!;
  }
  const sumE = r2(totais.reduce((s, t) => s + t.e, 0)), sumS = r2(totais.reduce((s, t) => s + t.s, 0));
  if (totais.length && (Math.abs(sumE - r2(totE)) >= 0.01 || Math.abs(sumS - r2(totS)) >= 0.01))
    erros.push(`totais do mês: lidas entradas ${fmt(totE)} / saídas ${fmt(totS)}, extrato mostra ${fmt(sumE)} / ${fmt(sumS)}`);
  if (erros.length) throw new Error(`A leitura do PDF do C6 não fecha com os saldos impressos (${erros.join('; ')}). Nada foi importado.`);
  const txs = blocos.flatMap(b => b.txs);
  const fim = `${per[6]}-${per[5]}-${per[4]}`;
  const r = finish('pdf', txs, { banco: 'C6 Bank', avisos: [`Extrato C6: ${txs.length} lançamento(s); saldo inicial calculado ${fmt(saldoInicial)}; todos os "Saldo contábil do dia" conferem. Saldo em ${fim.split('-').reverse().join('/')}: ${fmt(corrente)}.`] });
  return { ...r, saldoFinalInformado: corrente, periodoInicio: `${per[3]}-${per[2]}-${per[1]}`, periodoFim: fim };
}

export async function parseBankFile(file: File): Promise<BankParseResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.ofx')) return parseOFX(decodeBankText(await file.arrayBuffer()));
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const text = decodeBankText(await file.arrayBuffer());
    return { ...parseCSV(text), identity: headerIdentity(text) };
  }
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const text = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]], { FS: ';' });
    return { ...parseXLSX(buffer), identity: headerIdentity(text) };
  }
  if (name.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    const lines = await readPdfLines(buffer.slice(0));
    assertBankReading(lines.map(line => line.split(/\s{2,}|[;\t]/)));
    const withIdentity = (result: BankParseResult) => ({ ...result, identity: headerIdentity(lines.join('\n')) });
    // PDF "print da tela"/foto não tem camada de texto: nada é legível e a conferência
    // ficaria vazia sem explicação. Avisamos o que enviar no lugar.
    if (lines.join('').replace(/\s+/g, '').length < 40) {
      const recognized = await readPdfImageText(buffer);
      const plain = stripAccents(recognized).toLowerCase();
      const result = plain.includes('caixa') && plain.includes('saldo dia') ? parseCaixaImageText(recognized)
        : isBBImageText(recognized) ? parseBBImageText(recognized)
        : plain.includes('itau') ? parseItauImageText(recognized)
        : (() => { throw new Error('Este PDF é uma imagem (print ou impressão da tela) de um banco que a plataforma ainda não lê por imagem. Baixe o extrato pelo próprio banco em PDF, OFX ou planilha e envie de novo. Nada foi importado.'); })();
      // OCR pode trocar dígitos: não é campo confiável para provar outra conta. Segue o fluxo anterior
      // (inclusive o bloqueio quando a leitura não fecha com os saldos impressos), só com aviso.
      return { ...result, identity: undefined, avisos: [...result.avisos, 'Leitura por imagem (OCR): banco, agência e conta não foram conferidos pelo arquivo. Confira se escolheu a conta certa.'] };
    }
    if (isC6Pdf(lines)) return withIdentity(parseC6PdfLines(lines));
    if (isBradescoPdf(lines)) return withIdentity(parseBradescoPdfLines(lines));
    if (isNiboContasPdf(lines)) return withIdentity(parseNiboContasPdfLines(lines));
    if (isBBContaCorrentePdf(lines)) return withIdentity(parseBBContaCorrentePdfLines(lines));
    if (isNubankPjPdf(lines)) return withIdentity(parseNubankPjPdfLines(lines));
    if (/picpay servi/i.test(stripAccents(lines.join(' '))) && /saldo ao final do dia/i.test(lines.join(' '))) return withIdentity(parsePicPayLines(lines));
    return withIdentity(dropPagBankAReceber(lines, parsePdfLines(lines)));
  }
  throw new Error('Formato não suportado. Use OFX, CSV, Excel ou PDF.');
}

/**
 * PagBank: o "Extrato Financeiro" em PDF mistura o saldo "A receber" (vendas de cartão ainda
 * não liberadas) com o "Disponível" (a conta). Só o Disponível movimenta a conta; linhas
 * "A receber" (ex.: "Pagamento Liberado A receber", "Taxa de intermediação A receber") são ignoradas.
 */
export function dropPagBankAReceber(lines: string[], r: BankParseResult): BankParseResult {
  if (!/pagbank|pagseguro/i.test(lines.join(' '))) return r;
  const isAR = (t: ParsedBankTx) => /\ba receber\s*$/i.test(stripAccents(t.descricao ?? '').trim());
  const fora = r.transactions.filter(isAR);
  if (!fora.length) return r;
  const keep = r.transactions.filter(t => !isAR(t));
  const total = fora.reduce((a, t) => a + Math.abs(t.valor), 0);
  return { ...r, transactions: keep, avisos: [...(r.avisos ?? []), `PagBank: ${fora.length} linha(s) do saldo "A receber" ignoradas (R$ ${total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}) — só o saldo Disponível movimenta a conta.`] };
}

async function sha256(text: string | ArrayBuffer): Promise<string> {
  const buf = typeof text === 'string' ? new TextEncoder().encode(text) : new Uint8Array(text);
  const d = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export const fileHash = async (file: File) => sha256(await file.arrayBuffer());

export const normalizeDesc = (s: string) => stripAccents(s.toLowerCase()).replace(/\s+/g, ' ').trim();

/**
 * Chave anti-duplicidade por conta. Com identificador do banco (OFX), usa-o.
 * Sem ele: data + sentido + valor + descrição + ordem da ocorrência idêntica no arquivo,
 * para que lançamentos iguais no mesmo dia não sejam descartados e extratos
 * sobrepostos não dupliquem.
 */
/** Hash alternativo quando o código do banco já pertence a OUTRO lançamento (Itaú renumera a cada download). */
export function refCollisionHash(accountId: string, t: ParsedBankTx): Promise<string> {
  return sha256(`${accountId}|ref|${t.bankRef}|${t.data}|${t.tipo}|${t.valor.toFixed(2)}`);
}

const GENERIC_TOKENS = new Set(['pix', 'recebido', 'recebida', 'enviado', 'enviada', 'rem', 'des', 'pago', 'paga', 'pagamento', 'ted', 'doc', 'boleto', 'transf', 'transferencia', 'de', 'da', 'do', 'das', 'dos', 'e', 'deb', 'cred', 'credito', 'debito', 'ltda', 'me', 'cc', 'para', 'entre', 'autoriz', 'pagto', 'pag']);
const keyTokens = (s: string) => new Set(normalizeDesc(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(w => w.length >= 2 && !/\d/.test(w) && !GENERIC_TOKENS.has(w)));

/** Mesma contraparte/natureza apesar de mudança de texto (Itaú APR×MAIS, BB "RENDE FÁCIL - RENDE FACIL"). Nomes diferentes (TAIANE×RAIMUNDO) não casam. */
export function sameCounterpartyTokens(a: string, b: string): boolean {
  if (normalizeDesc(a) === normalizeDesc(b)) return true;
  const A = keyTokens(a), B = keyTokens(b);
  if (!A.size || !B.size) return false;
  let common = 0; A.forEach(w => { if (B.has(w)) common++; });
  return common === Math.min(A.size, B.size) || common >= 2;
}

/** Resgate de aplicação descrito de outro jeito (Bradesco PDF "RESG AUTOMATICO INVESTIM" × OFX "RESG/VENCTO CDB"). */
const isResgateAplicacao = (s: string) => /\bresg(ate)?\b/.test(normalizeDesc(s).replace(/[^a-z0-9 ]/g, ' ')) && !/rendiment|juros/.test(normalizeDesc(s));

/**
 * Bradesco Invest Fácil: o mesmo resgate automático sai como "TRANSF.AUTORIZ.ENTRE C/C" (sem nome) no extrato do dia
 * e como "TRANSF.MMA.TITULARIDADE*" no arquivo seguinte (Manaus Laranjeiras, 26/10 e 05/11).
 */
const isBradescoInvestResgate = (s: string) => {
  const n = normalizeDesc(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return /^transf mma titularidade$/.test(n) || /^transf autoriz entre c c$/.test(n);
};

/**
 * Bradesco troca o texto do mesmo lançamento entre um download e outro (Palmital, 27/10 e 25/11):
 * "DEPOSITO C/C BDN" × "DEP DINHEIRO ATM ..." e "PROVISAO GASTO CART CRED" × "CARTAO CREDITO ANUIDADE" × "GASTOS CARTAO DE CREDITO" (Manaus Centro, 10/12).
 */
const bradescoAlias = (s: string): string | null => {
  const n = normalizeDesc(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^deposito c c bdn\b/.test(n) || /^dep dinheiro atm\b/.test(n)) return 'deposito';
  if (/^provisao gasto cart cred\b/.test(n) || /^cartao credito anuidade\b/.test(n) || /^gastos cartao de credito\b/.test(n)) return 'cartao';
  return null;
};

/**
 * Caixa: PIX recebido sem nome muda de texto entre um download e outro ("CRED PIX QR COD DIN" no dia × "RECEBIMENTO PIX"
 * depois; Clínica Aniella, 03/12) — a planilha regravava o mesmo recebimento a cada envio.
 */
const isCaixaPixIn = (s: string) => /^(cred pix (qr cod (din|est)|chave)|recebimento pix|pix recebido)$/.test(normalizeDesc(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim());

/** Mesmo lançamento do banco apesar da mudança de texto entre arquivos (usado só com data, sentido e valor iguais). */
/** Stone: recebível de cartão na planilha ("Recebível de Cartão") e no OFX/PDF ("Recebimento vendas"). */
export function isStoneCardReceivable(d: string): boolean {
  const n = d.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /^recebivel de cartao\b/.test(n) || /^recebimento vendas\b/.test(n);
}

/** PDF do Bradesco às vezes grava só o número do documento ("1353111") no lugar do nome (Agência One, 18/12). */
const isDocNumberOnly = (s: string) => /^[\d\s./-]+$/.test((s ?? '').trim());

/** BB Excel omite a contraparte e deixa apenas o tipo; não confundir tipos diferentes. */
const genericBankOperation = (s: string): string | null => {
  const n = normalizeDesc(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^pix (enviado|recebido)$/.test(n)) return 'pix';
  if (n === 'pagamento de boleto') return 'boleto';
  if (n === 'ted credito em conta') return 'ted';
  return null;
};
const sameGenericBankOperation = (generic: string, detailed: string): boolean => {
  const kind = genericBankOperation(generic);
  if (!kind) return false;
  const n = normalizeDesc(detailed).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return kind === 'boleto' ? /^pagamento de boleto\b/.test(n) : new RegExp(`^${kind}\\b`).test(n);
};

export function sameBankEntryText(a: string, b: string): boolean {
  const sicoob = sameSicoobDescription(a, b);
  if (sicoob !== undefined) return sicoob;
  if (sameCounterpartyTokens(a, b)) return true;
  // Sem texto para comparar: com dia, sentido e valor iguais (garantidos por quem chama), é o mesmo lançamento.
  if (isDocNumberOnly(a) || isDocNumberOnly(b)) return true;
  if (sameGenericBankOperation(a, b) || sameGenericBankOperation(b, a)) return true;
  if (isStoneCardReceivable(a) && isStoneCardReceivable(b)) return true;
  if (isCaixaPixIn(a) && isCaixaPixIn(b)) return true;
  if (isBradescoInvestResgate(a) && isBradescoInvestResgate(b)) return true;
  const aa = bradescoAlias(a);
  if (aa && aa === bradescoAlias(b)) return true;
  return isResgateAplicacao(a) && isResgateAplicacao(b);
}

/** O lançamento gravado com o mesmo código é de fato o mesmo? (data, sentido e valor iguais) */
export function sameRefTx(row: { data: string; tipo: string; valor: number | string; descricao?: string | null }, t: ParsedBankTx): boolean {
  if (row.data !== t.data || row.tipo !== t.tipo || Math.abs(Number(row.valor) - t.valor) >= 0.005) return false;
  // Bradesco reaproveita o código em outro lançamento do mesmo dia e valor: as palavras-chave desempatam.
  return row.descricao == null || sameCounterpartyTokens(row.descricao, t.descricao);
}

export async function computeDedupHashes(accountId: string, txs: ParsedBankTx[]): Promise<string[]> {
  const seen = new Map<string, number>();
  return Promise.all(txs.map(t => {
    if (t.bankRef) return sha256(`${accountId}|ref|${t.bankRef}`);
    const base = `${t.futuro ? 'fut|' : ''}${accountId}|${t.data}|${t.tipo}|${t.valor.toFixed(2)}|${normalizeDesc(t.descricao)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return sha256(`${base}|${n}`);
  }));
}
