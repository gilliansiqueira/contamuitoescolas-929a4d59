/**
 * Cobrança do Banco do Brasil que muda de valor de um dia para o outro.
 * O extrato baixado no próprio dia traz "COBRANÇA" já sem a tarifa; o do dia seguinte traz, na mesma data,
 * o valor cheio e a tarifa "DÉBITO SERVIÇO COBRANÇA" em linha separada. É o mesmo recebimento.
 * Esta regra só aponta a linha provisória quando há certeza; a gravação é repetida no servidor
 * (bank_replace_provisional_charges), que é quem decide.
 */
import { normalizeDesc } from './parsers';

export interface ChargeRow {
  id: string;
  data: string; // YYYY-MM-DD
  tipo: string;
  valor: number;
  descricao: string;
  /** Extrato de origem e o último dia que ele cobre. */
  importId: string;
  periodoFim: string | null | undefined;
}

export interface ProvisionalChargeMatch { oldId: string; newId: string; data: string; oldValor: number; newValor: number; tarifa: number }

const cents = (v: number) => Math.round(Number(v) * 100);
export const isBbCharge = (d: string) => /^cobranca( \d+)?$/.test(normalizeDesc(d ?? ''));
export const isBbChargeFee = (d: string) => /^debito servico cobranca\b/.test(normalizeDesc(d ?? ''));

/**
 * @param rows lançamentos normais (sem previsão, sem par de transferência) da conta, já gravados e novos.
 * @param file quando o extrato em conferência é a origem da linha definitiva: seu id e as cobranças que ele traz —
 *             se o valor antigo continua no arquivo, não é provisório.
 */
export function findProvisionalCharges(rows: ChargeRow[], file?: { importId: string; charges: { data: string; valor: number }[] }): ProvisionalChargeMatch[] {
  const byDay = new Map<string, ChargeRow[]>();
  rows.forEach(r => byDay.set(r.data, [...(byDay.get(r.data) ?? []), r]));
  const out: ProvisionalChargeMatch[] = [];
  byDay.forEach((day, data) => {
    const charges = day.filter(r => r.tipo === 'entrada' && isBbCharge(r.descricao));
    const fees = day.filter(r => r.tipo === 'saida' && isBbChargeFee(r.descricao));
    if (charges.length < 2 || !fees.length) return;
    const found: ProvisionalChargeMatch[] = [];
    for (const o of charges) for (const n of charges) {
      if (o.id === n.id || o.importId === n.importId || cents(n.valor) <= cents(o.valor)) continue;
      // A provisória veio de um extrato que terminava no próprio dia; a definitiva, de um que termina depois.
      if (o.periodoFim !== data || !n.periodoFim || n.periodoFim <= data) continue;
      const diff = cents(n.valor) - cents(o.valor);
      const outside = fees.filter(f => f.importId !== o.importId);
      const total = outside.reduce((s, f) => s + cents(f.valor), 0);
      if (!outside.some(f => cents(f.valor) === diff) && !(outside.length && total === diff)) continue;
      if (file && n.importId === file.importId && file.charges.some(c => c.data === data && cents(c.valor) === cents(o.valor))) continue;
      found.push({ oldId: o.id, newId: n.id, data, oldValor: o.valor, newValor: n.valor, tarifa: diff / 100 });
    }
    // Mais de uma combinação possível no dia = dúvida: nada é substituído.
    if (found.length === 1) out.push(found[0]);
  });
  return out.sort((a, b) => a.data.localeCompare(b.data));
}
