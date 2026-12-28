import { describe, it, expect } from 'vitest';
import { responsibleOptions } from '@/lib/responsibleOptions';

const roles = [
  { user_id: 'bruna', role: 'admin' }, { user_id: 'bruna', role: 'super_admin' },
  { user_id: 'isa', role: 'admin' },
  { user_id: 'cliente', role: 'cliente' },
  { user_id: 'so-proprietaria', role: 'super_admin' },
];
const profiles = [
  { user_id: 'isa', email: 'isabelly@x' }, { user_id: 'bruna', email: 'adm@x' },
  { user_id: 'cliente', email: 'cliente@x' }, { user_id: 'so-proprietaria', email: 'dona@x' },
];

describe('quem pode ser responsável por uma empresa', () => {
  const ids = responsibleOptions(roles, profiles).map(p => p.user_id);
  it('proprietária da equipe aparece na lista', () => { expect(ids).toContain('bruna'); });
  it('colaboradora aparece na lista', () => { expect(ids).toContain('isa'); });
  it('cliente nunca aparece', () => { expect(ids).not.toContain('cliente'); });
  it('sem papel de equipe não aparece, como o servidor exige', () => { expect(ids).not.toContain('so-proprietaria'); });
  it('lista em ordem de e-mail e sem repetir quem tem dois papéis', () => { expect(ids).toEqual(['bruna', 'isa']); });
});
