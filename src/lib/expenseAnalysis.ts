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
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const CATEGORY_SYNONYMS: Record<string, string> = {
  'salario professores': 'salario professores/instrutores',
  'salario dos professores': 'salario professores/instrutores',
  'salarios professores': 'salario professores/instrutores',
  'salario instrutores': 'salario professores/instrutores',
  'salario dos instrutores': 'salario professores/instrutores',
  'salarios instrutores': 'salario professores/instrutores',
  'luz': 'energia eletrica',
  'energia': 'energia eletrica',
  'energia eletrica': 'energia eletrica',
  'agua e esgoto': 'agua',
};

/** Chave canônica para unificar variações de escrita e sinônimos entre períodos sem alterar o histórico. */
export function canonicalExpenseCategory(name: string): string {
  const key = normalizeExpenseName(name).replace(/[-–—_/]+/g, ' ').replace(/\s+/g, ' ').trim();
  return CATEGORY_SYNONYMS[key] ?? key;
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
  const byCategory = new Map<string, { series: ExpenseCategorySeries; latestMonth: string; latestAmount: number }>();
  for (const entry of entries) {
    const month = entry.data?.slice(0, 7) || '';
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    const name = entry.conta_nome?.trim() || 'Sem categoria';
    const group = expenseGroupName(name, groupMap);
    const amount = Number(entry.valor) || 0;
    const key = `${normalizeExpenseName(group)}\u0000${canonicalExpenseCategory(name)}`;
    const existing = byCategory.get(key);
    if (!existing) {
      byCategory.set(key, { series: { group, name, values: { [month]: amount } }, latestMonth: month, latestAmount: amount });
    } else {
      existing.series.values[month] = (existing.series.values[month] ?? 0) + amount;
      if (month > existing.latestMonth || (month === existing.latestMonth && amount > existing.latestAmount)) {
        existing.series.name = name;
        existing.series.group = group;
        existing.latestMonth = month;
        existing.latestAmount = amount;
      }
    }
  }
  return [...byCategory.values()]
    .map(item => item.series)
    .sort((a, b) => a.group.localeCompare(b.group, 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR'));
}
