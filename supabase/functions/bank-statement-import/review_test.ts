import { assertEquals, assertThrows } from 'jsr:@std/assert';
import { coverageWarnings, balanceWarning } from '../_shared/importReview.ts';
import { checkStatementIdentity } from '../_shared/bankIdentity.ts';
Deno.test('identidade divergente avisa sem bloquear e sem verificar', () => {
  const c = checkStatementIdentity({ bankCode: '237' }, { school_id: 's', banco: 'Itaú', agencia: null, conta: null }, 's', { warningOnly: true });
  assertEquals(c.verified, false); assertEquals(c.fields.bankCode, 'mismatch');
});
Deno.test('aviso não libera destino de outra empresa', () => {
  assertThrows(() => checkStatementIdentity({}, { school_id: 's', agencia: null, conta: null }, 'other', { warningOnly: true }));
});
Deno.test('período 28 para 30 avisa dia 29, sem exigir movimento todo dia', () => {
  assertEquals(coverageWarnings([{ from: '2026-12-01', to: '2026-12-28' }], { from: '2026-12-30', to: '2026-12-31' })[0].includes('29/12/2026'), true);
  assertEquals(coverageWarnings([{ from: '2026-12-01', to: '2026-12-30' }], { from: '2026-12-30', to: '2026-12-31' }), []);
});
Deno.test('saldo menor também avisa', () => { assertEquals(balanceWarning(90, 100, '2026-12-30')?.includes('-R$'), true); });
