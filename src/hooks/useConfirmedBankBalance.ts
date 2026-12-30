import { useBankAccounts, useDataSource } from '@/hooks/useBankPilot';
import { useEntityFilter } from '@/contexts/GlobalPeriodContext';
import { confirmedBankBalance } from '@/lib/bankStatements/confirmedBalance';
import { isEntityView } from '@/lib/entityCashflow';

/** Fotografia do extrato, independente da previsão de fechamento do mês. Com CNPJ selecionado, só as contas dele. */
export function useConfirmedBankBalance(schoolId: string) {
  const entityId = useEntityFilter();
  const { data: accounts, isLoading: accountsLoading } = useBankAccounts(schoolId);
  const { data: source, isLoading: sourceLoading } = useDataSource(schoolId);
  const active = source?.status === 'ativo' && source.dashboard_source === 'fluxo_caixa' && accounts;
  let confirmed: ReturnType<typeof confirmedBankBalance> = null;
  if (active) {
    if (!isEntityView(entityId)) confirmed = confirmedBankBalance(accounts);
    else {
      const wanted = entityId === 'none' ? null : entityId;
      const mine = accounts.filter(a => (a.holder_entity_id ?? null) === wanted);
      // Conta compartilhada ativa não tem saldo "de um CNPJ": sem ela separada, não há saldo conferido por CNPJ.
      const sharedActive = wanted !== null && accounts.some(a => a.ativa && !a.holder_entity_id);
      confirmed = mine.length && !sharedActive ? confirmedBankBalance(mine) : null;
    }
  }
  return { confirmed, isLoading: accountsLoading || sourceLoading };
}
