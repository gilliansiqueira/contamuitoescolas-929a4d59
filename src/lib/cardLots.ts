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

export interface PendingUnitRow { school_id: string; transaction_id: string; group_id?: string | null; card_row_id?: string | null; valor: number }
/** A covered lot is one presentation unit; closing-day checks remain per card. */
export function pendingUnits<T extends PendingUnitRow>(rows: T[]) {
 const seen = new Set<string>();
 return rows.filter(r => { const key = `${r.school_id}|${r.card_row_id ? `card:${r.card_row_id}` : `tx:${r.transaction_id}`}`; if(seen.has(key)) return false; seen.add(key); return true; });
}
export function countPendingUnits(rows: PendingUnitRow[]) {
 return new Set(pendingUnits(rows).map(r => `${r.school_id}|${r.group_id && r.card_row_id ? `lot:${r.group_id}` : `tx:${r.transaction_id}`}`)).size;
}
export function pendingUnitsValue(rows: PendingUnitRow[]) { return pendingUnits(rows).reduce((s,r)=>s+Math.abs(Number(r.valor)),0); }
export function lotBrand(cards: { bandeira?: string | null; descricao?: string }[]) {
 const brands = new Set(cards.map(c=>c.bandeira || c.descricao?.match(/^Cartão a baixar — (.*?)\s+(?:Credito|Crédito|Debito|Débito)/i)?.[1]).filter(Boolean));
 return brands.size===1 ? [...brands][0] : brands.size>1 ? 'Bandeiras diversas' : '';
}
export function cardAvailabilityMessage(a: {sheet_rows: number; eligible_rows: number; linked_rows: number; open_status_rows: number; unsupported_rows: number}) {
 if(!Number(a.sheet_rows)) return 'Falta a planilha de recebimentos deste período. Envie a planilha e o extrato correspondente para abrir os lotes.';
 if(Number(a.unsupported_rows)===Number(a.sheet_rows)) return 'O controle individual está disponível para Stone e Rede. Esta planilha é de outra maquininha.';
 if(!Number(a.linked_rows) && !Number(a.eligible_rows) && Number(a.open_status_rows)) return 'A planilha informa “Aberto” e os valores não conferem com depósitos já lançados no extrato. Envie o extrato do mesmo período ou uma planilha atualizada; o depósito continua pendente, sem baixa automática.';
 if(Number(a.linked_rows)<Number(a.eligible_rows)) return 'Há recebimentos sem ligação segura ao extrato. Confira se o extrato do mesmo período foi enviado e se os valores dos depósitos fecham com a planilha.';
 return '';
}

/** Why a pending card deposit has no lot (server: card_deposit_detail). Presentation only. */
export interface CardDetailInfo { card_detail_status?: string | null; card_detail_sent_at?: string | null; card_detail_diff?: number | null }
const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export function cardDetailLabel(r: CardDetailInfo): { short: string; long: string } | null {
 const sent = r.card_detail_sent_at ? new Date(r.card_detail_sent_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : null;
 const diff = r.card_detail_diff == null ? '' : ` Diferença entre extrato e planilha: ${money(Number(r.card_detail_diff))}.`;
 switch (r.card_detail_status) {
  case 'sem_planilha': return { short: 'Planilha não enviada', long: 'Sem detalhamento: a planilha de recebimentos deste dia não foi enviada.' };
  case 'planilha_aberta': return { short: 'Planilha “Aberto” — valor não confere', long: `Sem detalhamento: a planilha${sent ? ` enviada em ${sent}` : ''} ainda marca “Aberto” e a soma não bate com o extrato.${diff} Envie a planilha atualizada.` };
  case 'outra_maquininha': return { short: 'Maquininha sem detalhamento', long: 'Sem detalhamento: a planilha deste dia é de uma maquininha que ainda não abre em cartões (só Stone e Rede).' };
  case 'nao_fecha': return { short: 'Valores não fecham', long: `Sem detalhamento: há planilha neste dia, mas a soma não bate com o depósito.${diff}` };
  default: return null;
 }
}
/** Lot linked from rows the sheet still marks "Aberto", confirmed by an equal deposit in the statement. */
export const lotConfirmedByStatement = (nivel?: string | null) => !!nivel && nivel.endsWith('_aberto');
