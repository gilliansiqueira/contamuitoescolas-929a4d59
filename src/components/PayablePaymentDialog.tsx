import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { fmtBRL, fmtDate } from '@/components/fluxo-bancario/shared';
import { normalizeTipo } from '@/lib/classificationUtils';
import { payableProjectionKey, suggestPayablePayment, type PayablePaymentItem } from '@/lib/payablePayments';
import { useMarkPayablesPaid, usePayablePaymentOuts, usePayableProjectionMarks } from '@/hooks/usePayablePayments';
import { useSchoolModel } from '@/hooks/useSchoolModel';

const UNLINKED = '__sem_vinculo__';

interface Choice {
  bankTransactionId?: string | null;
  note?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId: string;
  payables: PayablePaymentItem[];
  onPaid?: () => void;
}

/** Confirmação humana da baixa: sugestões nunca gravam nem alteram valores sozinhas. */
export function PayablePaymentDialog({ open, onOpenChange, schoolId, payables, onPaid }: Props) {
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const signature = payables.map(p => payableProjectionKey(p.entryId, p.dueDate)).sort().join(',');
  useEffect(() => { if (open) setChoices({}); }, [open, signature]);

  const { data: outs = [], isLoading, error } = usePayablePaymentOuts(schoolId, payables, open);
  const { data: marks = [] } = usePayableProjectionMarks(schoolId);
  const model = useSchoolModel(schoolId);
  const markPaid = useMarkPayablesPaid(schoolId);

  const itemNames = useMemo(() => new Map(model.items.map(item => [item.id, normalizeTipo(item.name)])), [model.items]);
  const normalizedOuts = useMemo(() => outs.map(tx => ({ ...tx, itemKey: tx.itemKey ? itemNames.get(tx.itemKey) ?? null : null })), [outs, itemNames]);
  const usedTxIds = useMemo(() => new Set(marks.map(mark => mark.bankTransactionId).filter((id): id is string => !!id)), [marks]);
  const suggestions = useMemo(() => new Map(payables.map(payable => [
    payableProjectionKey(payable.entryId, payable.dueDate),
    suggestPayablePayment(payable, normalizedOuts, usedTxIds),
  ])), [payables, normalizedOuts, usedTxIds]);

  const bankIdFor = (payable: PayablePaymentItem): string | null => {
    const key = payableProjectionKey(payable.entryId, payable.dueDate);
    const choice = choices[key];
    if (choice && Object.prototype.hasOwnProperty.call(choice, 'bankTransactionId')) return choice.bankTransactionId ?? null;
    return suggestions.get(key)?.suggestedTxId ?? null;
  };
  const noteFor = (payable: PayablePaymentItem) => choices[payableProjectionKey(payable.entryId, payable.dueDate)]?.note ?? '';
  const selectedBankIds = payables.map(bankIdFor).filter((id): id is string => !!id);
  const hasDuplicate = new Set(selectedBankIds).size !== selectedBankIds.length;
  const valid = payables.length > 0 && !hasDuplicate && payables.every(payable => bankIdFor(payable) || !!noteFor(payable).trim());

  const updateChoice = (payable: PayablePaymentItem, patch: Choice) => {
    const key = payableProjectionKey(payable.entryId, payable.dueDate);
    setChoices(current => ({ ...current, [key]: { ...current[key], ...patch } }));
  };

  const confirm = () => {
    if (!valid) return;
    markPaid.mutate(payables.map(payable => ({
      payable,
      choice: { bankTransactionId: bankIdFor(payable), note: noteFor(payable) },
    })), {
      onSuccess: count => {
        toast.success(count === 1 ? 'Conta marcada como paga. A previsão foi retirada do saldo futuro.' : `${count} contas marcadas como pagas. As previsões foram retiradas do saldo futuro.`);
        onOpenChange(false);
        onPaid?.();
      },
      onError: err => toast.error(err instanceof Error ? err.message : 'Não foi possível marcar as contas como pagas.'),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-4xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Confirmar contas já pagas</DialogTitle>
          <DialogDescription>
            Confira cada conta e a saída do extrato. A sugestão só é aplicada depois da sua confirmação; nada no extrato será alterado.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {isLoading && <p className="flex items-center gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Procurando pagamentos no extrato…</p>}
          {error && <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">Não foi possível consultar o extrato agora. Você ainda pode marcar sem vínculo e informar o motivo.</p>}
          {hasDuplicate && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">A mesma saída foi escolhida para duas contas. Escolha saídas diferentes ou marque sem vínculo com uma explicação.</p>}

          {payables.map(payable => {
            const key = payableProjectionKey(payable.entryId, payable.dueDate);
            const suggestion = suggestions.get(key) ?? { candidates: [], suggestedTxId: null };
            const bankId = bankIdFor(payable);
            const note = noteFor(payable);
            return (
              <div key={key} className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium" title={payable.descricao}>{payable.descricao || payable.categoria}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{payable.categoria} · vence {fmtDate(payable.dueDate)}</p>
                  <p className="mt-2 text-sm font-semibold">{fmtBRL(payable.valor)}</p>
                  {suggestion.suggestedTxId && <p className="mt-2 text-xs font-medium text-success">Sugestão encontrada; confira antes de confirmar.</p>}
                  {!isLoading && !suggestion.candidates.length && <p className="mt-2 text-xs text-muted-foreground">Nenhuma saída próxima em valor e data.</p>}
                </div>
                <div className="space-y-2">
                  <Select
                    value={bankId ?? UNLINKED}
                    onValueChange={value => updateChoice(payable, { bankTransactionId: value === UNLINKED ? null : value })}
                    disabled={markPaid.isPending}
                  >
                    <SelectTrigger aria-label={`Pagamento de ${payable.descricao || payable.categoria}`}>
                      <SelectValue placeholder="Escolha a saída do extrato" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNLINKED}>Marcar sem localizar no extrato</SelectItem>
                      {suggestion.candidates.map(({ tx, exactValue }) => {
                        const usedByOther = selectedBankIds.includes(tx.id) && bankId !== tx.id;
                        return (
                          <SelectItem key={tx.id} value={tx.id} disabled={usedByOther}>
                            {fmtDate(tx.data)} · {tx.descricao || 'Saída'} · {fmtBRL(tx.valor)}{exactValue ? ' · valor igual' : ' · valor próximo'}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  {!bankId && (
                    <Textarea
                      value={note}
                      onChange={event => updateChoice(payable, { note: event.target.value })}
                      placeholder="Por que esta conta pode ser marcada sem localizar o pagamento?"
                      aria-label={`Motivo para marcar ${payable.descricao || payable.categoria} sem vínculo`}
                      className="min-h-20 text-xs"
                      maxLength={500}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={markPaid.isPending}>Cancelar</Button>
          <Button type="button" onClick={confirm} disabled={!valid || markPaid.isPending} title={!valid ? 'Escolha uma saída ou informe o motivo em cada conta' : undefined}>
            {markPaid.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            Confirmar {payables.length === 1 ? 'conta como paga' : `${payables.length} contas como pagas`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
