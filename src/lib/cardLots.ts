/** Presentation of the server's card settlements; never used by financial engines. */
export interface LotCard {
  id: string; group_id: string; deposit_date: string; account_name: string | null;
  nsu: string | null; adquirente?: string | null; final_cartao?: string | null;
  liquido: number | null; status: string; lot_total: number; lot_settled: number; lot_open: number;
}
export function cardFinal(c: Partial<Pick<LotCard, 'nsu' | 'adquirente' | 'final_cartao'>>) {
  return c.adquirente === 'Rede' ? c.final_cartao || null : c.nsu ? c.nsu.slice(-4) : null;
}
export function groupCardLots<T extends LotCard>(cards: T[], includeSettled = false) {
  const groups = new Map<string, { id: string; date: string; account: string; total: number; settled: number; open: number; cards: T[] }>();
  for (const c of cards) {
    if (!includeSettled && c.status === 'baixado') continue;
    const g = groups.get(c.group_id) ?? { id: c.group_id, date: c.deposit_date, account: c.account_name ?? '', total: c.lot_total, settled: c.lot_settled, open: c.lot_open, cards: [] };
    if (!g.cards.some(r => r.id === c.id)) g.cards.push(c);
    groups.set(c.group_id, g);
  }
  return [...groups.values()].sort((a,b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
