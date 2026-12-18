import { useState } from 'react';
import { useUploads, useDeleteUpload, useUploadImpact } from '@/hooks/useFinancialData';
import { UPLOAD_TYPES } from '@/types/financial';
import { motion } from 'framer-motion';
import { Trash2, FileSpreadsheet, History } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

interface UploadHistoryProps {
  schoolId: string;
  onDataChanged: () => void;
}

export function UploadHistory({ schoolId, onDataChanged }: UploadHistoryProps) {
  const { data: uploads = [], isLoading } = useUploads(schoolId);
  const deleteUpload = useDeleteUpload();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const impact = useUploadImpact(deleteId);
  const br = (d: string | null) => (d ? d.split('-').reverse().join('/') : '—');

  const sorted = [...uploads].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteUpload.mutateAsync(deleteId);
      setDeleteId(null);
      onDataChanged();
      toast.success('Upload e transações vinculadas excluídos');
    } catch {
      toast.error('Erro ao excluir upload');
    }
  };

  const getTypeLabel = (key: string) => UPLOAD_TYPES.find(t => t.key === key)?.label || key;

  return (
    <div className="space-y-4">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-5 h-5 text-primary" />
          <h3 className="font-display font-semibold text-foreground">Histórico de Uploads</h3>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Carregando...</p>
        ) : sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Nenhum upload registrado</p>
        ) : (
          <div className="space-y-2">
            {sorted.map(u => (
              <div key={u.id} className="flex items-center justify-between bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="w-4 h-4 text-primary shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{u.fileName}</p>
                    <p className="text-xs text-muted-foreground">
                      {getTypeLabel(u.tipo)} • {u.recordCount} registros • {new Date(u.uploadedAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDeleteId(u.id)}
                  className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir upload</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                {impact.isLoading ? (
                  <p>Conferindo o que será apagado...</p>
                ) : impact.isError || !impact.data ? (
                  <p className="text-destructive">Não foi possível conferir o que será apagado. Feche e tente de novo.</p>
                ) : (
                  <>
                    <p>
                      Serão apagados <strong className="text-foreground">{impact.data.total}</strong> lançamento(s)
                      {impact.data.total > 0 && <> de <strong className="text-foreground">{br(impact.data.from)}</strong> a <strong className="text-foreground">{br(impact.data.to)}</strong></>}.
                    </p>
                    {impact.data.past > 0 && (
                      <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">
                        <strong>{impact.data.past}</strong> são de dias já passados. Um arquivo novo só com contas em aberto
                        não traz esses dias de volta — eles ficarão sem previsão.
                      </p>
                    )}
                    <p>
                      Para atualizar a previsão, não é preciso excluir: envie o arquivo novo e escolha
                      <strong className="text-foreground"> Substituir a partir da data</strong>.
                    </p>
                    <p>A exclusão fica registrada com seu usuário.</p>
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteUpload.isPending || impact.isLoading || !impact.data}
            >
              {deleteUpload.isPending ? 'Excluindo...' : 'Excluir Upload'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
