/** Sicoob PDF prints the counterparty on the lines below its operation. */
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const isSicoobText = (s: string) => /\bsicoob\b|\bsisbr\b/i.test(s);
const operation = (s: string) => {
  const [base, ...parts] = s.split(' - ');
  if (!/^(pix (emit\.|rec\.|recebido - outra if)|cr cmp |cr cp |deb\.(tit\.|emi\.|conv\.)|cred\.ted)/i.test(norm(base))) return null;
  return { base: norm(base), name: norm(parts.join(' - ')) };
};
/** Undefined delegates other banks to the existing policy; named people never match just by operation. */
export function sameSicoobDescription(a: string, b: string): boolean | undefined {
  const A = operation(a), B = operation(b);
  if (!A || !B || A.base !== B.base) return undefined;
  return !A.name || !B.name || A.name === B.name;
}
export function sicoobComplement(line: string): string | null {
  const s = line.replace(/\s+/g, ' ').trim();
  if (!s || s.length > 160 || !/[a-zÀ-ÿ]/i.test(s)) return null;
  if (/^(doc\s*\.:?|pix (enviado|recebido)\b|sicoob\b|sistema de cooperativas|plataforma de servicos|coop\.|conta:|periodo:|historico de movimentacao|data historico|resumo|saldo\b|sac:|ouvidoria)/i.test(norm(s))) return null;
  if (/^[\d\s.*\/-]+$/.test(s) || /^\d{2}\/\d{2}/.test(s)) return null;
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
    if (sources.length !== 1 || claimed.has(r.id) || r.descricao_editada != null || norm(r.descricao) === norm(t.descricao)) continue;
    claimed.add(r.id);
    updates.push({ id: r.id, original: r.descricao, descricao: t.descricao });
  }
  return updates;
}
