/** Sicoob prints the counterparty below the operation (PDF) or in the OFX NAME tag; "operation - name" is the stored form. */
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const isSicoobText = (s: string) => /\bsicoob\b|\bsisbr\b/i.test(s);
export const isSicoobBank = (code?: string | null) => /^0*756$/.test(String(code ?? '').trim());
const OP = /^(pix (emit|rec)\S*( -)? ?outra if|cr (cmp|cp|compras) |deb\.(tit|emi|conv|transf)|cred\.(ted|transf)|transf\.(recebida|realizada).*sicoob|compra (mastercard maestro|nacional debit))/;
/** PDF and OFX abbreviate the same operation differently ("PIX EMIT.OUTRA IF" × "PIX EMITIDO OUTRA IF"). */
const canon = (s: string) => norm(s).replace(/[.\-]/g, ' ').replace(/\s+/g, ' ')
  .replace(/\bemitido\b/g, 'emit').replace(/\b(recebido|receb)\b/g, 'rec').replace(/\bcompras\b/g, 'cmp')
  .replace(/\bmastercard\b/g, 'mstd').replace(/\bmesma tit\b/g, 'mt').replace(/\b(efetivado|efeti)\b/g, 'efet').trim();
/** The operation itself may contain " - " (OFX "PIX RECEBIDO - OUTRA IF"): every cut is a candidate. */
const cuts = (s: string) => {
  const segs = s.split(' - ');
  return segs.map((_, k) => ({ base: canon(segs.slice(0, k + 1).join(' ')), name: segs.slice(k + 1).join(' ') }));
};
const nameKey = (s: string) => norm(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(w => w && !/\d/.test(w)).join(' ');
/** OFX cuts the name at 32 characters and may print only a document: unknown never proves a different person. */
const sameName = (a: string, b: string) => {
  const A = nameKey(a), B = nameKey(b);
  if (!A || !B) return true;
  return A === B || (Math.min(A.length, B.length) >= 5 && (A.startsWith(B) || B.startsWith(A)));
};
/** Undefined delegates other banks to the existing policy; named people never match just by operation. */
export function sameSicoobDescription(a: string, b: string): boolean | undefined {
  if (!OP.test(norm(a)) || !OP.test(norm(b))) return undefined;
  let sameOperation = false;
  for (const x of cuts(a)) for (const y of cuts(b)) {
    if (x.base !== y.base) continue;
    sameOperation = true;
    if (sameName(x.name, y.name)) return true;
  }
  return sameOperation ? false : undefined;
}
export function sicoobComplement(line: string): string | null {
  const s = line.replace(/\s+/g, ' ').trim();
  if (!s || s.length > 160 || !/[a-zÀ-ÿ]/i.test(s)) return null;
  if (/^(doc\s*\.:?|pix (enviado|recebido)\b|sicoob\b|sistema de cooperativas|plataforma de servicos|coop\.|conta:|periodo:|historico de movimentacao|data historico|resumo|saldo\b|sac:|ouvidoria)/i.test(norm(s))) return null;
  if (/^[\d\s.*\/-]+$/.test(s) || /^\d{2}\/\d{2}/.test(s)) return null;
  // Rótulo sozinho (outro modelo de PDF do Sicoob) não é nome.
  if (/^(pagamento|recebimento|devolucao|estorno) pix$/.test(norm(s))) return null;
  return s;
}
/** OFX NAME without the label ("Recebimento Pix", "FAV.:"); a masked document or envelope number is not a name. */
export function sicoobOfxName(name: string): string | null {
  const s = name.replace(/\s+/g, ' ').trim()
    .replace(/^(recebimento pix|pagamento pix|pix enviado|pix recebido|devolu[cç][aã]o pix|estorno pix|rem\.:|fav\.:|nome:)\s*/i, '')
    .replace(/ - /g, ' ').trim();
  if (!s || /^(cpf|cnpj|envelope):/i.test(s) || !nameKey(s)) return null;
  return s;
}
interface Source { data: string; tipo: string; valor: number; descricao: string }
interface Stored extends Omit<Source, 'valor'> { id: string; valor: number | string; descricao_editada?: string | null }
/** Only unambiguous source-to-row matches may enrich historical descriptions. */
export function sicoobDescriptionUpdates(source: Source[], stored: Stored[]) {
  const updates: { id: string; original: string; descricao: string }[] = [];
  const claimed = new Set<string>();
  for (const t of source) {
    if (!t.descricao.includes(' - ')) continue;
    const matches = stored.filter(r => r.data === t.data && r.tipo === t.tipo && Math.abs(Number(r.valor) - t.valor) < .005 && sameSicoobDescription(r.descricao, t.descricao) === true);
    if (matches.length !== 1) continue;
    const r = matches[0];
    // Several source rows may share an old generic description; never guess who is who.
    const sources = source.filter(s => s.data === r.data && s.tipo === r.tipo && Math.abs(s.valor - Number(r.valor)) < .005 && sameSicoobDescription(r.descricao, s.descricao) === true);
    // Same operation written another way adds no name: nothing to complete.
    if (sources.length !== 1 || claimed.has(r.id) || r.descricao_editada != null || canon(r.descricao) === canon(t.descricao) || r.descricao.includes(' - ') && canon(r.descricao).length >= canon(t.descricao).length) continue;
    claimed.add(r.id);
    updates.push({ id: r.id, original: r.descricao, descricao: t.descricao });
  }
  return updates;
}
