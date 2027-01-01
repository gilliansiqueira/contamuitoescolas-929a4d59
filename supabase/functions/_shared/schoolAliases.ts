/** Nomes alternativos da empresa: comparação exata normalizada, nunca fuzzy. */
export type SchoolAliasStatus = 'own' | 'other' | 'ambiguous' | 'new';
export interface SchoolAliasMatch { alias: string; status: SchoolAliasStatus; other_school: string | null }

/** Espelho de public.school_alias_norm: maiúsculas, sem acento e pontuação como espaço. */
export function normalizeSchoolAlias(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

const COMPANY_NAME_COLUMNS = new Set(['RAZAO SOCIAL', 'NOME DA EMPRESA', 'EMPRESA', 'TITULAR']);

/** Nomes explícitos da empresa em colunas próprias; nome de pagador/cliente de venda não entra. */
export function cardCompanyNames(header: unknown[], rows: unknown[][]): string[] {
  const keys = header.map(normalizeSchoolAlias);
  const indexes = keys.map((key, index) => COMPANY_NAME_COLUMNS.has(key) ? index : -1).filter(index => index >= 0);
  if (!indexes.length) return [];
  const names = new Set<string>();
  for (const row of rows) {
    for (const index of indexes) {
      const value = String(row?.[index] ?? '').trim();
      if (normalizeSchoolAlias(value).length >= 2) names.add(value);
    }
  }
  return [...names].slice(0, 20);
}

export function foreignAliasMessage(matches: SchoolAliasMatch[], kind: 'extrato' | 'planilha'): string | null {
  const other = matches.filter(match => match.status === 'other');
  if (!other.length) return null;
  const companies = [...new Set(other.map(match => match.other_school ?? 'outra empresa'))].join(', ');
  const names = other.map(match => match.alias).join(', ');
  return `${kind === 'planilha' ? 'Esta' : 'Este'} ${kind} parece identificar ${names} — empresa ${companies} —, não a empresa selecionada. Confira antes de continuar.`;
}

export function ambiguousAliasWarning(matches: SchoolAliasMatch[]): string | null {
  const ambiguous = matches.filter(match => match.status === 'ambiguous');
  if (!ambiguous.length) return null;
  return `O nome ${ambiguous.map(match => match.alias).join(', ')} está cadastrado em mais de uma empresa; a empresa não foi escolhida só pelo nome.`;
}
