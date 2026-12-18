import { getEffectiveClassification, normalizeTipo } from '@/lib/classificationUtils';
import { addDaysIso, ANTES_DIAS, DEPOIS_DIAS, tolerance } from '@/lib/payableMatching';
import type { ProjectedEntry } from '@/lib/projectionEngine';
import type { TypeClassification } from '@/types/financial';

/** Marcação de baixa criada pela nova ação; registros antigos têm excluirPrevisao=false. */
export interface PayableProjectionMark {
  entryId: string;
  dueDate: string;
  bankTransactionId: string | null;
  note: string | null;
  acknowledgedBy: string | null;
  acknowledgedAt: string;
  excluirPrevisao: boolean;
}

export interface PayablePaymentItem {
  entryId: string;
  schoolId: string;
  descricao: string;
  categoria: string;
  valor: number;
  dueDate: string;
}

export interface PayablePaymentOut {
  id: string;
  data: string;
  valor: number;
  descricao: string;
  itemKey: string | null;
}

export interface PayablePaymentCandidate {
  tx: PayablePaymentOut;
  exactValue: boolean;
  sameCategory: boolean;
  textScore: number;
}

export interface PayablePaymentSuggestion {
  candidates: PayablePaymentCandidate[];
  /** Só existe quando uma saída de valor igual se destaca sozinha. Nunca grava a baixa. */
  suggestedTxId: string | null;
}

export const payableProjectionKey = (entryId: string, dueDate: string) => `${entryId}|${dueDate}`;

/** Separa somente baixas expressas da nova ação. O realizado e marcações antigas não mudam. */
export function separatePaidPayableProjections(
  entries: ProjectedEntry[],
  marks: PayableProjectionMark[],
): { entries: ProjectedEntry[]; paidEntries: ProjectedEntry[]; marksByKey: Map<string, PayableProjectionMark> } {
  const marksByKey = new Map<string, PayableProjectionMark>();
  for (const mark of marks) {
    if (mark.excluirPrevisao) marksByKey.set(payableProjectionKey(mark.entryId, mark.dueDate), mark);
  }
  const active: ProjectedEntry[] = [];
  const paidEntries: ProjectedEntry[] = [];
  for (const entry of entries) {
    const isPaidProjection = entry.origem === 'contas_pagar'
      && entry.tipoRegistro === 'projetado'
      && marksByKey.has(payableProjectionKey(entry.id, entry.dataProjetada));
    if (isPaidProjection) paidEntries.push(entry);
    else active.push(entry);
  }
  return { entries: active, paidEntries, marksByKey };
}

const STOP_WORDS = new Set(['pagar', 'pagamento', 'conta', 'boleto', 'parcela']);
function textTokens(value: string): Set<string> {
  return new Set(normalizeTipo(value).split(/\s+/).filter(token => token.length >= 4 && !STOP_WORDS.has(token)));
}

function descriptionScore(payable: PayablePaymentItem, out: PayablePaymentOut): number {
  const wanted = textTokens(`${payable.descricao} ${payable.categoria}`);
  if (!wanted.size) return 0;
  const found = textTokens(out.descricao);
  let common = 0;
  for (const token of wanted) {
    if ([...found].some(candidate => candidate === token || candidate.includes(token) || token.includes(candidate))) common += 1;
  }
  return common / wanted.size;
}

/**
 * Ordena possibilidades para conferência humana. Valores dentro da tolerância
 * são exibidos, mas apenas valor exato e destaque único viram sugestão prévia.
 */
export function suggestPayablePayment(
  payable: PayablePaymentItem,
  outs: PayablePaymentOut[],
  usedTxIds: Set<string> = new Set(),
  limit = 8,
): PayablePaymentSuggestion {
  const from = addDaysIso(payable.dueDate, -ANTES_DIAS);
  const to = addDaysIso(payable.dueDate, DEPOIS_DIAS);
  const categoryKey = normalizeTipo(payable.categoria);
  const candidates = outs
    .filter(tx => !usedTxIds.has(tx.id) && tx.data >= from && tx.data <= to)
    .filter(tx => Math.abs(Math.abs(tx.valor) - Math.abs(payable.valor)) <= tolerance(payable.valor))
    .map(tx => ({
      tx,
      exactValue: Math.abs(Math.abs(tx.valor) - Math.abs(payable.valor)) < 0.005,
      sameCategory: !!tx.itemKey && tx.itemKey === categoryKey,
      textScore: descriptionScore(payable, tx),
    }))
    .sort((a, b) =>
      Number(b.exactValue) - Number(a.exactValue)
      || Number(b.sameCategory) - Number(a.sameCategory)
      || b.textScore - a.textScore
      || Math.abs(Math.abs(a.tx.valor) - Math.abs(payable.valor)) - Math.abs(Math.abs(b.tx.valor) - Math.abs(payable.valor))
      || a.tx.data.localeCompare(b.tx.data)
      || a.tx.id.localeCompare(b.tx.id),
    )
    .slice(0, limit);

  const exact = candidates.filter(candidate => candidate.exactValue);
  const [first, second] = exact;
  const tied = first && second
    && first.sameCategory === second.sameCategory
    && Math.abs(first.textScore - second.textScore) < 0.0001;
  const suggestedTxId = first && !tied ? first.tx.id : null;
  return { candidates, suggestedTxId };
}

export function payableFromProjection(entry: ProjectedEntry): PayablePaymentItem {
  return {
    entryId: entry.id,
    schoolId: entry.school_id,
    descricao: entry.descricao,
    categoria: entry.categoria,
    valor: Math.abs(entry.valor),
    dueDate: entry.dataProjetada,
  };
}

/** Conta a pagar prevista que a equipe pode baixar: só previsão de despesa do Contas a Pagar. */
export function isPayableProjection(entry: ProjectedEntry, classifications: TypeClassification[]): boolean {
  return entry.origem === 'contas_pagar'
    && entry.tipoRegistro === 'projetado'
    && entry.impacto < 0
    && getEffectiveClassification(entry, classifications) === 'despesa';
}

export interface PayableDayCount { open: number; openValue: number; paid: number }

/** Quantas contas previstas cada dia tem em aberto e já marcadas como pagas (só para exibição). */
export function countPayablesByDay(
  openEntries: ProjectedEntry[],
  paidEntries: ProjectedEntry[],
  classifications: TypeClassification[],
): Map<string, PayableDayCount> {
  const byDay = new Map<string, PayableDayCount>();
  const at = (day: string) => {
    let count = byDay.get(day);
    if (!count) { count = { open: 0, openValue: 0, paid: 0 }; byDay.set(day, count); }
    return count;
  };
  for (const entry of openEntries) {
    if (!isPayableProjection(entry, classifications)) continue;
    const count = at(entry.dataProjetada);
    count.open += 1;
    count.openValue += Math.abs(entry.valor);
  }
  for (const entry of paidEntries) {
    if (isPayableProjection(entry, classifications)) at(entry.dataProjetada).paid += 1;
  }
  return byDay;
}

/** Contas com uma saída de valor igual em destaque; cada saída conta para uma conta só. */
export function countSuggestedPayments(suggestions: Iterable<PayablePaymentSuggestion>): number {
  const used = new Set<string>();
  for (const suggestion of suggestions) if (suggestion.suggestedTxId) used.add(suggestion.suggestedTxId);
  return used.size;
}
