import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { formatDateBR } from '@/lib/dateUtils';
import type { DailyDetailColumn, DayRow } from '@/lib/dailyFlow';

export const DAILY_DETAIL_LABELS: Record<DailyDetailColumn, string> = {
  entradaPrevista: 'Entradas previstas', saidaPrevista: 'Saídas previstas',
  entradaRealizada: 'Entradas realizadas', saidaRealizada: 'Saídas realizadas',
};
const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const sources: Record<string, string> = { sponte: 'Previsão de recebimento', contas_pagar: 'Contas a pagar', fluxo: 'Fluxo realizado', manual: 'Manual', cartao: 'Cartão', cheque: 'Cheque', recorrente: 'Recorrente' };

export function DailyMovementDialog({ day, column, onClose }: { day: DayRow; column: DailyDetailColumn; onClose: () => void }) {
  const items = day.details?.[column] ?? [];
  const hasHistory = items.some(item => item.historico);
  const forecast = column === 'entradaPrevista' || column === 'saidaPrevista';
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="flex max-h-[90dvh] max-w-3xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{DAILY_DETAIL_LABELS[column]} em {formatDateBR(day.data)}</DialogTitle>
          <DialogDescription>{forecast ? 'Lançamentos que compõem a previsão exibida neste dia. Previsão não é confirmação de pagamento.' : 'Lançamentos que compõem o realizado exibido neste dia.'} Consulta somente leitura.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
          <span>{items.length} {items.length === 1 ? 'lançamento' : 'lançamentos'}</span>
          <strong data-testid="daily-detail-total">{currency(day[column])}</strong>
        </div>
        {hasHistory && <p className="text-xs text-muted-foreground">Este valor vem de um resumo mensal, exibido no último dia do mês. Não há pagamentos individuais nem datas de pagamento disponíveis nesse histórico.</p>}
        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto" aria-label="Lançamentos do dia">
          {items.map(item => <li key={item.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium">{item.descricao || 'Sem descrição informada'}</p>
              {item.categoria && item.categoria !== 'fluxo_realizado' && <p className="break-words text-xs text-muted-foreground">{item.categoria}</p>}
              <p className="text-xs text-muted-foreground">{sources[item.origem] ?? item.origem}</p>
              {item.dataOriginal && item.dataOriginal !== day.data && <p className="text-xs text-muted-foreground">Vencimento original: {formatDateBR(item.dataOriginal)}</p>}
            </div>
            <strong className="shrink-0 text-sm">{currency(item.valor)}</strong>
          </li>)}
        </ul>
        {items.length === 0 && <p className="text-sm text-muted-foreground">Nenhum lançamento disponível para esta consulta.</p>}
        <div className="flex justify-end"><Button variant="outline" onClick={onClose}>Fechar</Button></div>
      </DialogContent>
    </Dialog>
  );
}