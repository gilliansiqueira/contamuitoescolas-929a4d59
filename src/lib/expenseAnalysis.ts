/** Composição de categorias da Análise de Despesas, compartilhada com o texto do relatório. */
export interface ExpenseAnalysisAccount {
  nome?: string | null;
  grupo?: string | null;
  nivel?: number | null;
}

export interface ExpenseAnalysisEntry {
  data?: string | null;
  valor?: number | string | null;
  conta_nome?: string | null;
}

export interface ExpenseCategorySeries {
  group: string;
  name: string;
  values: Record<string, number>;
}

export function normalizeExpenseName(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Mesma regra da tela: somente contas de nível 2+ trazem o grupo; demais vão para Outros. */
export function buildExpenseGroupMap(accounts: ExpenseAnalysisAccount[]): Record<string, string> {
  const map: Record<string, string> = {};
  accounts.forEach(account => {
    if (Number(account.nivel) > 1) {
      map[normalizeExpenseName(account.nome || '')] = account.grupo || 'Outros';
    }
  });
  return map;
}

export function expenseGroupName(contaNome: string, groupMap: Record<string, string>): string {
  return groupMap[normalizeExpenseName(contaNome)] || 'Outros';
}

/** Série mensal por categoria, usando exatamente os valores e grupos da Análise de Despesas. */
export function buildExpenseCategorySeries(
  entries: ExpenseAnalysisEntry[],
  groupMap: Record<string, string>,
): ExpenseCategorySeries[] {
  const byCategory = new Map<string, ExpenseCategorySeries>();
  for (const entry of entries) {
    const month = entry.data?.slice(0, 7) || '';
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    const name = entry.conta_nome?.trim() || 'Sem categoria';
    const group = expenseGroupName(name, groupMap);
    const key = `${group}\u0000${name}`;
    const current = byCategory.get(key) ?? { group, name, values: {} };
    current.values[month] = (current.values[month] ?? 0) + (Number(entry.valor) || 0);
    byCategory.set(key, current);
  }
  return [...byCategory.values()].sort((a, b) =>
    a.group.localeCompare(b.group, 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR'));
}
