import { describe, it, expect } from 'vitest';
import { strongFileIdentity, canLearnIdentity, checkStatementIdentity } from '@/lib/bankStatements/identity';

const ofx = { bankCode: '0237', branch: '1234', account: '0056789-0' };
describe('conta aprendida pelo próprio extrato', () => {
  it('arquivo com banco conhecido e número de conta serve para aprender', () => {
    expect(strongFileIdentity(ofx)).toEqual({ bankCode: '237', branch: '1234', account: '00567890' });
  });
  it('banco desconhecido, conta curta demais ou cabeçalho ambíguo não servem', () => {
    expect(strongFileIdentity({ ...ofx, bankCode: '999' })).toBeNull();
    expect(strongFileIdentity({ ...ofx, account: '0000001' })).toBeNull();
    expect(strongFileIdentity({ ...ofx, ambiguous: true, ambiguousFields: ['account'] })).toBeNull();
    expect(strongFileIdentity(undefined)).toBeNull();
  });
  it('cadastro sem agência e conta pode ser completado pelo arquivo', () => {
    const check = checkStatementIdentity(ofx, { school_id: 's', banco: 'Bradesco', agencia: null, conta: null }, 's');
    expect(canLearnIdentity(check, false)).toBe(true);
  });
  it('conta já conferida ou número já cadastrado não é reaprendido', () => {
    const vazio = checkStatementIdentity(ofx, { school_id: 's', banco: 'Bradesco', agencia: null, conta: null }, 's');
    expect(canLearnIdentity(vazio, true)).toBe(false);
    const igual = checkStatementIdentity(ofx, { school_id: 's', banco: 'Bradesco', agencia: '1234', conta: '56789-0' }, 's');
    expect(canLearnIdentity(igual, false)).toBe(false);
    const parcial = checkStatementIdentity(ofx, { school_id: 's', banco: 'Bradesco', agencia: '1234', conta: '56789' }, 's');
    expect(canLearnIdentity(parcial, false)).toBe(false);
  });
  it('depois de aprendida, arquivo de outra conta continua sendo recusado', () => {
    expect(() => checkStatementIdentity({ ...ofx, account: '99999-9' }, { school_id: 's', banco: 'Bradesco', bank_code: '237', agencia: '1234', conta: '0056789-0', identity_verified: true }, 's')).toThrow(/outra conta/);
  });
});

import { findIdentityOwner } from '@/lib/bankStatements/identity';
describe('arquivo enviado na conta errada da mesma empresa', () => {
  const contas = [
    { id: 'stone', school_id: 's', banco: 'Stone', agencia: '0001', conta: '30693808-5' },
    { id: 'sicredi', school_id: 's', banco: 'Sicredi', agencia: '0725', conta: '88218-6' },
    { id: 'sem', school_id: 's', banco: 'Bradesco', agencia: null, conta: null },
  ];
  const stoneFile = { bankCode: '197', branch: '0001', account: '306938085' };
  it('aponta a conta dona do arquivo quando outra foi escolhida', () => {
    expect(findIdentityOwner(stoneFile, contas, 'sicredi')?.id).toBe('stone');
    expect(findIdentityOwner(stoneFile, contas, 'sem')?.id).toBe('stone');
  });
  it('não troca quando a conta escolhida é a dona, nem quando ninguém tem esse número', () => {
    expect(findIdentityOwner(stoneFile, contas, 'stone')).toBeNull();
    expect(findIdentityOwner({ bankCode: '237', branch: '1', account: '555555' }, contas, 'sicredi')).toBeNull();
    expect(findIdentityOwner(null, contas, 'sicredi')).toBeNull();
  });
  it('mesmo número em outro banco ou outra agência não é a mesma conta', () => {
    expect(findIdentityOwner({ ...stoneFile, bankCode: '748' }, contas, 'sem')).toBeNull();
    expect(findIdentityOwner({ ...stoneFile, branch: '0002' }, contas, 'sem')).toBeNull();
  });
});
