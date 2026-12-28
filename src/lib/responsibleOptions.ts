/** Quem pode ser escolhida como responsável por uma empresa na Central (sem nenhum cálculo financeiro). */
export interface ResponsibleRoleRow { user_id: string; role: string }
export interface ResponsibleProfileRow { user_id: string; email: string }

/**
 * Toda a equipe (papel `admin`), incluindo as proprietárias, que também têm esse papel.
 * Clientes nunca entram. É a mesma condição que o servidor exige ao gravar a responsável.
 */
export function responsibleOptions(roles: readonly ResponsibleRoleRow[], profiles: readonly ResponsibleProfileRow[]): ResponsibleProfileRow[] {
  const team = new Set(roles.filter(r => r.role === 'admin').map(r => r.user_id));
  return profiles
    .filter(p => team.has(p.user_id))
    .map(p => ({ user_id: p.user_id, email: p.email }))
    .sort((a, b) => a.email.localeCompare(b.email));
}
