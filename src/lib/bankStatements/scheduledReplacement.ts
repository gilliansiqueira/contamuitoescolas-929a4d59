/**
 * Lançamento agendado que o banco trocou depois (Manaus Centro, dez/2026):
 *  - parcela de capital de giro agendada por R$ 2.116,06 que saiu por R$ 2.121,44 no dia;
 *  - PIX gravado em 08/12 (feriado) que o banco passou para 09/12.
 * Quando um extrato novo cobre o dia inteiro e não traz mais a linha gravada, ela não existe mais no banco.
 * Só troca sozinho com certeza (linha agendada, pendente, e uma única linha nova equivalente no mesmo dia);
 * o resto vira aviso para a equipe. A gravação é repetida no servidor (bank_replace_superseded_scheduled).
 */
import { normalizeDesc } from './parsers';

export interface SavedRow {
  id: string; data: string; tipo: string; valor: number; descricao: string;
  reconStatus: string; movementKind: string; paired: boolean;
  /** Dia (Brasília) em que o extrato de origem foi enviado. */
  sentDay: string | null;
}
export interface FileRow { data: string; tipo: string; valor: number; descricao: string; isNew: boolean }
export interface ScheduledMatch { oldId: string; newIndex: number; data: string; oldValor: number; newValor: number }
export interface MissingRow { id: string; data: string; tipo: string; valor: number; descricao: string }

const cents = (v: number) => Math.round(Number(v) * 100);
const key = (r: { data: string; tipo: string; valor: number }) => `${r.data}|${r.tipo}|${cents(r.valor)}`;
const clean = (s: string) => normalizeDesc(s ?? '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/** Mesma descrição, ou uma é o começo da outra ("OPERACAO CAPITAL GIRO" × "OPERACAO CAPITAL GIRO CONTR ... PARC 032/042"). */
export const sameScheduledText = (a: string, b: string) => {
  const x = clean(a), y = clean(b);
  return !!x && !!y && (x === y || y.startsWith(`${x} `) || x.startsWith(`${y} `));
};
/** Valor definitivo pode diferir do agendado (juros do dia), mas só um pouco: até 10%. */
export const closeScheduledValue = (oldV: number, newV: number) => cents(oldV) !== cents(newV) && Math.abs(cents(newV) - cents(oldV)) * 10 <= cents(oldV);

/**
 * @param saved   linhas gravadas da conta (sem previsão) dentro do intervalo do arquivo.
 * @param file    todas as linhas do arquivo novo (isNew = ainda não gravada).
 * @param downloadDay dia do download: o próprio dia fica de fora, porque o extrato ainda está aberto.
 */
export function findSupersededScheduled(saved: SavedRow[], file: FileRow[], downloadDay: string): { replace: ScheduledMatch[]; missing: MissingRow[] } {
  const done = file.filter(f => f.data < downloadDay);
  if (!done.length) return { replace: [], missing: [] };
  const first = done.reduce((m, f) => (f.data < m ? f.data : m), done[0].data);
  const pool = new Map<string, number>();
  done.forEach(f => pool.set(key(f), (pool.get(key(f)) ?? 0) + 1));
  // Cada linha do arquivo cobre uma linha gravada igual; o que sobra gravado não está mais no extrato.
  const absent = saved.filter(s => s.data >= first && s.data < downloadDay).filter(s => {
    const n = pool.get(key(s)) ?? 0;
    if (n > 0) { pool.set(key(s), n - 1); return false; }
    return true;
  });
  const replace: ScheduledMatch[] = [];
  const missing: MissingRow[] = [];
  for (const s of absent) {
    const scheduled = !!s.sentDay && s.data > s.sentDay && s.reconStatus === 'pendente' && s.movementKind === 'normal' && !s.paired;
    const cands = file.map((f, i) => ({ f, i })).filter(({ f }) => f.isNew && f.data === s.data && f.tipo === s.tipo && sameScheduledText(s.descricao, f.descricao));
    if (scheduled && cands.length === 1 && closeScheduledValue(s.valor, cands[0].f.valor)) {
      replace.push({ oldId: s.id, newIndex: cands[0].i, data: s.data, oldValor: s.valor, newValor: cands[0].f.valor });
    } else missing.push({ id: s.id, data: s.data, tipo: s.tipo, valor: s.valor, descricao: s.descricao });
  }
  return { replace, missing };
}
