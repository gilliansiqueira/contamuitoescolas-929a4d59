/**
 * Filtro de CNPJ sobre o realizado do Fluxo Bancário (empresas com 2+ CNPJs).
 * Não classifica nem calcula resultado: só escolhe quais linhas do extrato
 * pertencem ao CNPJ selecionado, pela conta bancária (`holder_entity_id`).
 * Conta sem CNPJ é compartilhada e segue o rateio mensal, igual às planilhas.
 */
const r2 = (n: number) => Math.round(n * 100) / 100;

/** 'all' (ou vazio) = empresa inteira: nada é filtrado. */
export const isEntityView = (entityId?: string | null): entityId is string => !!entityId && entityId !== 'all';

/** Peso de uma conta na visão do CNPJ: 1 (é dele), rateio do mês (compartilhada) ou 0. */
function accountWeight(accEntity: string | null | undefined, entityId: string, pct: number | undefined): number {
  if (entityId === 'none') return accEntity ? 0 : 1;
  if (accEntity) return accEntity === entityId ? 1 : 0;
  return pct !== undefined && pct > 0 ? pct : 0;
}

export function filterCashflowByEntity<R extends { account_id?: string | null; data: string; valor: number }>(
  rows: R[], entityId: string | null | undefined, accountEntity: Map<string, string | null>, rates: Map<string, number>,
): R[] {
  if (!isEntityView(entityId)) return rows;
  const out: R[] = [];
  for (const row of rows) {
    const w = accountWeight(accountEntity.get(row.account_id ?? ''), entityId, rates.get(row.data.slice(0, 7)));
    if (w <= 0) continue;
    out.push(w === 1 ? row : { ...row, valor: r2(Number(row.valor) * w) });
  }
  return out;
}

export interface EntityTransferTx {
  id: string; account_id: string; data: string; descricao: string; valor: number;
  tipo: 'entrada' | 'saida'; transfer_pair_id: string | null;
}

/**
 * Transferência entre contas de CNPJs diferentes: some na visão da empresa inteira
 * (uma ponta anula a outra), mas mexe no caixa de cada CNPJ. Na visão de um CNPJ
 * entra como linha de transferência (só Caixa). Entre contas do mesmo CNPJ continua fora.
 */
export function entityTransferRows(
  txs: EntityTransferTx[], entityId: string | null | undefined, accountEntity: Map<string, string | null>, rates: Map<string, number>,
): EntityTransferTx[] {
  if (!isEntityView(entityId)) return [];
  const byId = new Map(txs.map(t => [t.id, t]));
  const out: EntityTransferTx[] = [];
  for (const t of txs) {
    if (!t.transfer_pair_id) continue;
    const pair = byId.get(t.transfer_pair_id) ?? txs.find(o => o.id !== t.id && o.transfer_pair_id === t.transfer_pair_id);
    const own = accountEntity.get(t.account_id) ?? null;
    if (pair && (accountEntity.get(pair.account_id) ?? null) === own) continue;
    const w = accountWeight(own, entityId, rates.get(t.data.slice(0, 7)));
    if (w <= 0) continue;
    out.push(w === 1 ? t : { ...t, valor: r2(Number(t.valor) * w) });
  }
  return out;
}

/**
 * Saldo de abertura do CNPJ: soma das contas dele na véspera do início.
 * O que não está em conta com CNPJ (contas compartilhadas + qualquer diferença para
 * o total gravado) segue o rateio — assim os CNPJs somados dão o total da empresa.
 */
export function entityOpeningBalance(
  total: number, accounts: { entityId: string | null; saldo: number }[], entityId: string | null | undefined, sharedPct: number | undefined,
): number {
  if (!isEntityView(entityId)) return total;
  const owned = accounts.filter(a => a.entityId).reduce((s, a) => s + a.saldo, 0);
  const shared = total - owned;
  if (entityId === 'none') return r2(shared);
  const mine = accounts.filter(a => a.entityId === entityId).reduce((s, a) => s + a.saldo, 0);
  return r2(mine + shared * (sharedPct !== undefined && sharedPct > 0 ? sharedPct : 0));
}
