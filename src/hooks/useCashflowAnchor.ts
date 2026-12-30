import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEntityFilter } from '@/contexts/GlobalPeriodContext';
import { fetchAllRows } from '@/lib/fetchAll';
import { fetchBankAccounts } from '@/hooks/useBankPilot';
import { accountBalances, type BankTx } from '@/lib/bankStatements/bankCashflowEngine';
import { dayBefore } from '@/lib/bankCashflowOverlay';
import { entityOpeningBalance, isEntityView } from '@/lib/entityCashflow';

/** Âncora de saldo do Fluxo de Caixa (só quando a fonte está ativa). Com CNPJ selecionado, é o saldo das contas dele. */
export function useCashflowAnchor(schoolId: string): { month: string; saldo: number } | undefined {
  const entityId = useEntityFilter();
  const { data } = useQuery({
    queryKey: ['bankCashflow', schoolId, 'anchor', entityId],
    queryFn: async () => {
      const db = supabase as any;
      const { data } = await db.from('school_data_sources')
        .select('status, dashboard_source, start_month, opening_balance').eq('school_id', schoolId).maybeSingle();
      if (!data || data.status !== 'ativo' || data.dashboard_source !== 'fluxo_caixa' || data.opening_balance == null) return null;
      const month = data.start_month as string, total = Number(data.opening_balance);
      if (!isEntityView(entityId)) return { month, saldo: total };
      const start = `${month}-01`, eve = dayBefore(start);
      const [accounts, txs, { data: rate }] = await Promise.all([
        fetchBankAccounts(schoolId),
        fetchAllRows<BankTx>('bank_transactions', q => q.eq('school_id', schoolId).is('manual_pair_id', null).lt('data', start).order('data').order('id'),
          1000, 'id, account_id, data, valor, tipo, movement_kind, is_forecast'),
        entityId === 'none' ? Promise.resolve({ data: null }) : db.from('entity_allocation_rates').select('pct').eq('school_id', schoolId).eq('entity_id', entityId).eq('month', month).maybeSingle(),
      ]);
      const perAccount = accounts.map(a => ({ entityId: a.holder_entity_id ?? null, saldo: accountBalances(a, txs, eve).total }));
      return { month, saldo: entityOpeningBalance(total, perAccount, entityId, rate ? Number(rate.pct) : undefined) };
    },
    enabled: !!schoolId,
  });
  return data ?? undefined;
}
