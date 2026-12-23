import type { FinancialEntry } from '@/types/financial';

export const IGNORADO_ENTRADA = 'Movimentações ignoradas (banco) - entrada';
export const IGNORADO_SAIDA = 'Movimentações ignoradas (banco) - saída';
export const AJUSTE_ENTRADA = 'Ajuste de saldo inicial (banco) - entrada';
export const AJUSTE_SAIDA = 'Ajuste de saldo inicial (banco) - saída';
export const OPERACAO_ENTRADA = 'Operações (banco) - entrada';
export const OPERACAO_SAIDA = 'Operações (banco) - saída';
/** Prefixo de operação do banco com item do modelo: sempre só Caixa (ver ledgerEngine). */
export const OPERACAO_ITEM_PREFIX = 'Operação (banco): ';

function overlayTipoOriginal(tipoNome: string, tipo: 'entrada' | 'saida', itemNome?: string | null): string {
  if (tipoNome === 'Ignorar') return tipo === 'entrada' ? IGNORADO_ENTRADA : IGNORADO_SAIDA;
  // "Operação" do banco: só Caixa, nunca Resultado; mantém o nome do item escolhido.
  if (tipoNome === 'Operação') {
    if (itemNome && itemNome.trim()) return `${OPERACAO_ITEM_PREFIX}${itemNome.trim()}`;
    return tipo === 'entrada' ? OPERACAO_ENTRADA : OPERACAO_SAIDA;
  }
  return tipoNome;
}

/** Dia anterior a 'YYYY-MM-DD'. */
export function dayBefore(d: string): string {
  const dt = new Date(`${d}T12:00:00Z`); dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export interface CashflowOverlayRow {
  id: string; data: string; descricao: string; valor: number; tipo: 'entrada' | 'saida'; tipo_nome: string;
  is_forecast?: boolean;
  item_nome?: string | null;
}

/**
 * Troca de fonte (reversível, só em memória): a partir de `startDate`, o
 * realizado da planilha (origem 'fluxo') sai do cálculo e entra o realizado do
 * Fluxo de Caixa bancário, no mesmo formato. Nada é gravado; projeções e meses
 * anteriores ficam exatamente como estão. Os motores oficiais (SSOT) recebem
 * as linhas normalmente — "A classificar" segue a regra de não classificado.
 */
export function applyCashflowOverlay(
  entries: FinancialEntry[], cashflow: CashflowOverlayRow[], startDate: string, schoolId: string, today?: string,
): FinancialEntry[] {
  // Realizado antigo (planilha) sai do cálculo a partir do corte. Lançamentos
  // manuais ficam: representam contas que não estão no Fluxo Bancário.
  const kept = entries.filter(e => e.origem === 'manual' || !((e.tipoRegistro ?? 'realizado') === 'realizado' && e.data >= startDate));
  const added: FinancialEntry[] = cashflow.filter(c => c.data >= startDate).map(c => ({
    id: `bcf-${c.id}`,
    data: c.data,
    descricao: c.descricao,
    valor: Math.abs(Number(c.valor)),
    tipo: c.tipo,
    categoria: 'fluxo_realizado',
    origem: 'fluxo' as FinancialEntry['origem'],
    school_id: schoolId,
    // "Ignorar" no banco: fora do Resultado, mas mexe no saldo (o dinheiro passou pela conta).
    tipoOriginal: overlayTipoOriginal(c.tipo_nome, c.tipo, c.item_nome),
    // Agendado no extrato (data depois de hoje) é previsão mesmo sem a marca de "futuro":
    // senão o corte realizado avança e a previsão nativa do mesmo dia soma em dobro.
    tipoRegistro: c.is_forecast || (!!today && c.data > today) ? 'projetado' : 'realizado',
    editadoManualmente: false,
  } as FinancialEntry));
  return [...kept, ...added].sort((a, b) => a.data.localeCompare(b.data));
}
