import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { PayablePaymentDialog } from '@/components/PayablePaymentDialog';
import { fmtBRL, fmtDate } from '@/components/fluxo-bancario/shared';
import { isPayableProjection, payableFromProjection, payableProjectionKey, type PayableProjectionMark } from '@/lib/payablePayments';
import { useUnmarkPayablePaid } from '@/hooks/usePayablePayments';
import type { ProjectedEntry } from '@/lib/projectionEngine';
import type { TypeClassification } from '@/types/financial';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId: string;
  /** Dia aberto ou primeiro dia do período. */
  date: string;
  /** Último dia do período; sem ele a janela mostra só `date`. */
  dateTo?: string;
  entries: ProjectedEntry[];
  paidEntries: ProjectedEntry[];
  marksByKey: Map<string, PayableProjectionMark>;
  classifications: TypeClassification[];
  canEdit: boolean;
}

const keyOf = (entry: ProjectedEntry) => payableProjectionKey(entry.id, entry.dataProjetada);
const byDate = (a: ProjectedEntry, b: ProjectedEntry) => a.dataProjetada.localeCompare(b.dataProjetada) || Math.abs(b.valor) - Math.abs(a.valor);

export function PayableDayDialog({ open, onOpenChange, schoolId, date, dateTo, entries, paidEntries, marksByKey, classifications, canEdit }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const unmark = useUnmarkPayablePaid(schoolId);
  useEffect(() => { setSelected(new Set()); setConfirmOpen(false); }, [date, dateTo, open]);
  const lastDate = dateTo ?? date;
  const isRange = lastDate !== date;
  const inRange = (entry: ProjectedEntry) => entry.dataProjetada >= date && entry.dataProjetada <= lastDate;

  const payables = useMemo(() => entries.filter(entry => inRange(entry) && isPayableProjection(entry, classifications)).sort(byDate), [entries, date, lastDate, classifications]);
  const paid = useMemo(() => paidEntries.filter(entry => inRange(entry) && isPayableProjection(entry, classifications)).sort(byDate), [paidEntries, date, lastDate, classifications]);
  const selectedPayables = useMemo(() => payables.filter(entry => selected.has(keyOf(entry))).map(payableFromProjection), [payables, selected]);
  const total = payables.reduce((sum, entry) => sum + Math.abs(entry.valor), 0);

  const toggle = (keys: string[], checked: boolean) => setSelected(current => {
    const next = new Set(current);
    for (const key of keys) { if (checked) next.add(key); else next.delete(key); }
    return next;
  });
  const days = useMemo(() => {
    const groups = new Map<string, ProjectedEntry[]>();
    for (const entry of payables) groups.set(entry.dataProjetada, [...(groups.get(entry.dataProjetada) ?? []), entry]);
    return [...groups.entries()];
  }, [payables]);
  const allSelected = payables.length > 0 && selected.size === payables.length;

  const undo = (entry: ProjectedEntry) => unmark.mutate({ entryId: entry.id, dueDate: entry.dataProjetada }, {
    onSuccess: () => toast.success('Baixa desfeita. A previsão voltou ao saldo futuro.'),
    onError: error => toast.error(error instanceof Error ? error.message : 'Não foi possível desfazer a baixa.'),
  });

  return (
    <>
      <Dialog open={open && !confirmOpen} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[92vh] max-w-3xl flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>{isRange ? `Contas previstas de ${fmtDate(date)} a ${fmtDate(lastDate)}` : `Contas previstas em ${fmtDate(date)}`}</DialogTitle>
            <DialogDescription>
              Marque somente as contas que já foram pagas. A previsão sai do saldo futuro e o pagamento do extrato permanece como realizado.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
              <span>{payables.length === 1 ? '1 conta em aberto' : `${payables.length} contas em aberto`}</span>
              <strong>{fmtBRL(total)}</strong>
            </div>

            {!payables.length && <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">{isRange ? 'Nenhuma conta a pagar prevista em aberto neste período.' : 'Nenhuma conta a pagar prevista em aberto neste dia.'}</p>}
            {canEdit && payables.length > 0 && (
              <label className="flex cursor-pointer items-center gap-2 px-1 text-xs font-medium">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={checked => setSelected(checked ? new Set(payables.map(keyOf)) : new Set())}
                  aria-label={isRange ? 'Selecionar todas as contas do período' : 'Selecionar todas as contas do dia'}
                />
                Selecionar todas
              </label>
            )}
            {days.map(([day, dayEntries]) => {
              const dayKeys = dayEntries.map(keyOf);
              const dayChecked = dayKeys.every(key => selected.has(key));
              return (
                <section key={day} className="space-y-2">
                  {isRange && (
                    <label className="flex cursor-pointer items-center gap-2 border-b border-border px-1 pb-1 text-xs font-semibold">
                      {canEdit && <Checkbox checked={dayChecked} onCheckedChange={checked => toggle(dayKeys, !!checked)} aria-label={`Selecionar contas de ${fmtDate(day)}`} />}
                      <span className="flex-1">{fmtDate(day)} · {dayEntries.length === 1 ? '1 conta' : `${dayEntries.length} contas`}</span>
                      <span>{fmtBRL(dayEntries.reduce((sum, entry) => sum + Math.abs(entry.valor), 0))}</span>
                    </label>
                  )}
                  {dayEntries.map(entry => (
                    <div key={keyOf(entry)} className="flex items-start gap-3 rounded-lg border border-border p-3">
                      {canEdit && <Checkbox checked={selected.has(keyOf(entry))} onCheckedChange={checked => toggle([keyOf(entry)], !!checked)} aria-label={`Selecionar ${entry.descricao || entry.categoria}`} className="mt-1" />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium" title={entry.descricao}>{entry.descricao || entry.categoria}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{entry.categoria}</p>
                      </div>
                      <strong className="text-sm">{fmtBRL(Math.abs(entry.valor))}</strong>
                    </div>
                  ))}
                </section>
              );
            })}

            {paid.length > 0 && (
              <section className="space-y-2 border-t border-border pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Marcadas como pagas</h3>
                {paid.map(entry => {
                  const mark = marksByKey.get(keyOf(entry));
                  return (
                    <div key={keyOf(entry)} className="flex flex-wrap items-start gap-3 rounded-lg border border-success/30 bg-success/5 p-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2"><p className="truncate text-sm font-medium">{entry.descricao || entry.categoria}</p><Badge variant="outline" className="border-success/40 text-success">Paga</Badge></div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {isRange ? `Previsto em ${fmtDate(entry.dataProjetada)} · ` : ''}{mark?.bankTransactionId ? 'Pagamento vinculado ao extrato' : 'Sem vínculo atual com o extrato'}
                          {mark?.acknowledgedAt ? ` · confirmado em ${fmtDate(mark.acknowledgedAt.slice(0, 10))}` : ''}
                        </p>
                        {mark?.note && <p className="mt-1 text-xs text-muted-foreground">Motivo: {mark.note}</p>}
                      </div>
                      <strong className="text-sm">{fmtBRL(Math.abs(entry.valor))}</strong>
                      {canEdit && <Button type="button" size="sm" variant="outline" onClick={() => undo(entry)} disabled={unmark.isPending}><RotateCcw className="mr-1.5 h-3.5 w-3.5" />Desfazer</Button>}
                    </div>
                  );
                })}
              </section>
            )}
          </div>

          {canEdit && payables.length > 0 && (
            <DialogFooter>
              <Button type="button" disabled={!selectedPayables.length || unmark.isPending} onClick={() => setConfirmOpen(true)}>
                {unmark.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                Já foi paga{selectedPayables.length > 1 ? ` (${selectedPayables.length})` : ''}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <PayablePaymentDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        schoolId={schoolId}
        payables={selectedPayables}
        onPaid={() => { setSelected(new Set()); onOpenChange(false); }}
      />
    </>
  );
}
