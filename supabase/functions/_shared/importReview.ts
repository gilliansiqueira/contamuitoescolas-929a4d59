/** File review only: these helpers never classify money or change ledger totals. */
export interface ImportPeriod { from?: string | null; to?: string | null }
const valid = (s: string | null | undefined): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));
const shift = (s: string, days: number) => new Date(Date.parse(s + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10);
const br = (s: string) => s.split('-').reverse().join('/');
export function coverageWarnings(previous: ImportPeriod[], incoming: ImportPeriod): string[] {
  if (!valid(incoming.from) || !valid(incoming.to) || incoming.from > incoming.to) return ['Não foi possível confirmar o período coberto por este arquivo. Confira se todos os dias foram enviados.'];
  const intervals = [...previous, incoming].filter(p => valid(p.from) && valid(p.to) && p.from! <= p.to! && p.from! <= incoming.to!)
    .map(p => ({ from: p.from!, to: p.to! })).sort((a, b) => a.from.localeCompare(b.from));
  const result: string[] = []; let end = intervals[0].to;
  for (const p of intervals.slice(1)) {
    if (p.from > shift(end, 1)) {
      const a = shift(end, 1), b = shift(p.from, -1);
      result.push(`Possível intervalo sem extrato: ${a === b ? br(a) : `${br(a)} a ${br(b)}`}. Os arquivos enviados não cobrem esse período; envie também esses dias. Dia sem movimento não significa dia sem extrato.`);
    }
    if (p.to > end) end = p.to;
  }
  return result;
}
export function balanceWarning(bank: number | undefined, calculated: number | undefined, day?: string): string | null {
  if (!Number.isFinite(bank) || !Number.isFinite(calculated) || !valid(day)) return null;
  const difference = Math.round((bank! - calculated!) * 100) / 100;
  if (Math.abs(difference) < 0.01) return null;
  const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return `Saldo em ${br(day)}: banco ${money(bank!)}, calculado ${money(calculated!)}. Diferença: ${money(difference)}. Confira os lançamentos e períodos enviados; continuar não significa saldo conferido.`;
}
export function reviewWarnings(...groups: (string[] | undefined)[]): string[] {
  return [...new Set(groups.flatMap(g => g ?? []).filter(Boolean))];
}
