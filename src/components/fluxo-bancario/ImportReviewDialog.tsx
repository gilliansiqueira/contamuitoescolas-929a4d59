import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function ImportReviewDialog({ open, warnings, destination, busy, onBack, onContinue, alternative }: {
  open: boolean; warnings: string[]; destination: string; busy?: boolean;
  onBack: () => void; onContinue?: () => void; alternative?: { label: string; action: () => void };
}) {
  return <Dialog open={open} onOpenChange={value => !value && !busy && onBack()}>
    <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto border-warning/50">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-warning" />Confira antes de subir</DialogTitle>
        <DialogDescription>Destino selecionado: {destination}. Confira os avisos. Continuar não confirma que o arquivo ou saldo está correto.</DialogDescription></DialogHeader>
      <ul className="space-y-2 text-sm">{warnings.map(w => <li key={w} className="rounded-md border border-warning/30 bg-warning/10 p-3">{w}</li>)}</ul>
      <DialogFooter className="gap-2"><Button variant="outline" disabled={busy} onClick={onBack}>Voltar e conferir</Button>
        {alternative && <Button variant="outline" disabled={busy} onClick={alternative.action}>{alternative.label}</Button>}
        {onContinue && <Button disabled={busy} onClick={onContinue}>Estou ciente, continuar</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
