import { describe, it, expect } from 'vitest';
import { coverageWarnings, balanceWarning, reviewWarnings } from '@/lib/importReview';
import { checkStatementIdentity, canLearnIdentity, ImportGeneration } from '@/lib/bankStatements/identity';

describe('avisos de importação sem bloquear identidade', () => {
  const registered = { school_id: 's', banco: 'Itaú', bank_code: '341', agencia: '1234', conta: '12345678', holder_document: '12345678000199' };
  it.each([
    ['banco', { bankCode: '237' }], ['agência', { branch: '9999' }],
    ['conta', { account: '98765432' }], ['titular', { holderDocument: '98765432000199' }],
  ])('divergência de %s avisa e permite continuar', (label, different) => {
    const check = checkStatementIdentity({ bankCode: '341', branch: '1234', account: '12345678', holderDocument: '12345678000199', ...different }, registered, 's', { warningOnly: true });
    expect(check.verified).toBe(false);
    expect(check.warnings.join(' ')).toContain(label);
  });
  it('não concede acesso a conta de outra empresa', () => {
    expect(() => checkStatementIdentity({}, registered, 'other', { warningOnly: true })).toThrow(/não pertence/);
  });
  it('não aprende conta quando o banco diverge', () => {
    const check = checkStatementIdentity({ bankCode: '237', account: '98765432' }, { ...registered, conta: null }, 's', { warningOnly: true });
    expect(canLearnIdentity(check, false)).toBe(false);
  });
  it('trocar arquivo ou destino invalida a conferência anterior', () => {
    const run = new ImportGeneration(); const old = run.invalidate(); run.invalidate();
    expect(run.current(old)).toBe(false);
  });
  it('dia 28 seguido de dia 30 avisa especificamente o dia 29', () => {
    expect(coverageWarnings([{ from: '2026-12-01', to: '2026-12-28' }], { from: '2026-12-30', to: '2026-12-31' }).join(' ')).toContain('29/12/2026');
  });
  it('arquivo cobrindo dia sem movimento elimina a lacuna', () => {
    expect(coverageWarnings([{ from: '2026-12-01', to: '2026-12-28' }, { from: '2026-12-29', to: '2026-12-29' }], { from: '2026-12-30', to: '2026-12-31' })).toEqual([]);
  });
  it('sobreposição e reenvio não geram lacuna falsa', () => {
    expect(coverageWarnings([{ from: '2026-12-01', to: '2026-12-31' }], { from: '2026-12-20', to: '2026-12-30' })).toEqual([]);
  });
  it('não adivinha cobertura se faltam datas', () => {
    expect(coverageWarnings([], {}).join(' ')).toContain('Não foi possível confirmar');
  });
  it.each([[100, 90, 'R$ 10,00'], [90, 100, '-R$ 10,00']])('avisa diferença de saldo nos dois sentidos', (bank, computed, difference) => {
    const msg = balanceWarning(bank, computed, '2026-12-30');
    expect(msg?.replace(/\s/g, ' ')).toContain(`Diferença: ${difference}`); expect(msg).toContain('30/12/2026');
  });
  it('saldo igual ou comparação sem mesma data não inventa diferença', () => {
    expect(balanceWarning(100, 100, '2026-12-30')).toBeNull();
    expect(balanceWarning(100, undefined, '2026-12-30')).toBeNull();
    expect(balanceWarning(100, 90)).toBeNull();
  });
  it('reúne avisos sem repetição', () => { expect(reviewWarnings(['conta', 'saldo'], ['conta'])).toEqual(['conta', 'saldo']); });
});
