/**
 * Regras puras da baixa de cartões pela planilha da maquininha.
 * A ligação depósito × cartões e a contagem oficial ficam no servidor
 * (card_refresh_coverage / recon_pending_items); aqui só se espelha a contagem
 * para a tela. Nada disso entra em receita, despesa ou saldo.
 */

/** Depósitos de cartão a partir desta data são abertos em cartões (mesma data de card_recon_start() no servidor). */
export const CARD_RECON_START = '2026-09-01';
/** A partir daqui o cartão sem baixa segue pendente mesmo com o depósito conciliado (card_settle_required_from() no servidor); antes, conciliar o depósito inteiro continua valendo. */
export const CARD_SETTLE_REQUIRED_FROM = '2026-12-18';
/** Justificativa obrigatória a partir daqui (mesma data do fechamento do dia). */
const JUSTIFY_START = '2026-10-01';

export interface CardCoverage {
  transaction_id: string;
  group_id: string | null;
  nivel: string | null;
  cards_total: number;
  cards_open: number;
  cards_unjustified: number;
  open_valor: number;
  diferenca: number | null;
  sem_planilha: boolean;
  sobra_planilha: number | null;
  sobra_banco: number | null;
}

export type CardState = 'sem_planilha' | 'nao_fecha' | 'aberto' | 'baixado';

/** Situação do depósito frente à planilha; null = não é depósito de cartão do novo processo. */
export function cardState(c?: CardCoverage | null): CardState | null {
  if (!c) return null;
  if (c.sem_planilha) return (c.sobra_planilha ?? 0) > 0 ? 'nao_fecha' : 'sem_planilha';
  if (!c.group_id) return null;
  return c.cards_open > 0 ? 'aberto' : 'baixado';
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function cardBadge(c?: CardCoverage | null): string | null {
  const st = cardState(c);
  if (!st || !c) return null;
  if (st === 'sem_planilha') return 'Falta a planilha de recebimentos deste dia';
  if (st === 'nao_fecha') return `Não fecha com a planilha: ${brl((c.sobra_banco ?? 0) - (c.sobra_planilha ?? 0))}`;
  return `Cartões: ${c.cards_total - c.cards_open} de ${c.cards_total} baixados`;
}

export interface PendTx { id: string; data: string; valor: number; recon_status: string; is_forecast?: boolean | null; justification_reason_id?: string | null }
interface Bucket { n: number; valor: number }
export interface PendingSummary {
  lancamentos: Bucket;
  cartoes: Bucket & { depositos: number; lotes: number };
  semPlanilha: Bucket;
  /** O que ainda trava o fechamento do dia (sem baixa e sem justificativa). */
  bloqueios: { lancamentos: number; cartoes: number; planilhas: number };
}

/**
 * Pendências até `until`: um depósito conta pelo valor total (sem planilha) OU pelos
 * cartões em aberto (com planilha) — nunca pelos dois. Cartões de um mesmo grupo são
 * contados uma única vez, mesmo quando o grupo tem mais de um depósito.
 */
export function pendingSummary(txs: PendTx[], cov: Map<string, CardCoverage>, until: string): PendingSummary {
  const out: PendingSummary = { lancamentos: { n: 0, valor: 0 }, cartoes: { n: 0, valor: 0, depositos: 0, lotes: 0 }, semPlanilha: { n: 0, valor: 0 }, bloqueios: { lancamentos: 0, cartoes: 0, planilhas: 0 } };
  const seen = new Set<string>();
  const list = txs.filter(t => (t.recon_status === 'pendente' || ((cov.get(t.id)?.cards_open ?? 0) > 0 && t.data >= CARD_SETTLE_REQUIRED_FROM)) && !t.is_forecast && t.data <= until).sort((a, b) => a.id.localeCompare(b.id));
  for (const t of list) {
    const c = cov.get(t.id);
    const v = Math.abs(Number(t.valor));
    const justified = !!t.justification_reason_id || t.data < JUSTIFY_START;
    if (c?.group_id && c.cards_open > 0) {
      out.cartoes.depositos++;
      if (seen.has(c.group_id)) continue;
      seen.add(c.group_id);
      out.cartoes.lotes++;
      out.cartoes.n += c.cards_open; out.cartoes.valor += Number(c.open_valor);
      if (!justified) out.bloqueios.cartoes += c.cards_unjustified;
    } else if (c?.sem_planilha) {
      out.semPlanilha.n++; out.semPlanilha.valor += v;
      if (!justified) out.bloqueios.planilhas++;
    } else {
      out.lancamentos.n++; out.lancamentos.valor += v;
      if (!justified) out.bloqueios.lancamentos++;
    }
  }
  return out;
}

/**
 * Espelho de card_row_paid() do servidor para o dia de um depósito já recebido: 'Pago' e
 * 'Agendado' contam (a Stone só troca Agendado por Pago depois); 'Aberto' é previsão de
 * planilha baixada antes do pagamento e não conta. Só para explicar na tela.
 */
export const sheetRowCounts = (situacao?: string | null) => !situacao || situacao === 'Pago' || situacao === 'Agendado';

/** Depósito coberto com cartão em aberto não pode ser conciliado inteiro: a baixa é cartão por cartão. */
export const blocksWholeReconcile = (c?: CardCoverage | null, data?: string | null) => !!c?.group_id && c.cards_open > 0 && (!data || data >= CARD_SETTLE_REQUIRED_FROM);

/** Texto de depósito de cartão no extrato (espelho de `card_like` no servidor). Só para avisos: nunca classifica nem calcula. */
export const isCardDepositText = (d: string | null | undefined) =>
  /(stone|redecard|rede cart|receb[ií]vel de cart|recebimento vendas|\bcr\s*(cmp|compras|cp)\b|domicilio cartao|antecip|\b(visa|master|mastercard|mstd|elo|amex|maestro|hipercard)\b)/i.test(d ?? '');
