import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const fmt = (iso: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const STATUS: Record<string, string> = { ok: 'Concluída', parcial: 'Parcial (continua na próxima)', erro: 'Erro', processando: 'Em andamento' };

/** Situação da ligação com o Tiny/Olist da Lolli e as últimas sincronizações. */
export function LolliSyncPanel({ schoolId }: { schoolId: string }) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['lolli-sync', schoolId],
    refetchInterval: 60_000,
    queryFn: async () => {
      const [conn, runs] = await Promise.all([
        supabase.from('erp_connections').select('authorized,last_error').eq('school_id', schoolId).maybeSingle(),
        supabase.from('lolli_sync_runs').select('*').eq('school_id', schoolId).order('started_at', { ascending: false }).limit(8),
      ]);
      return { conn: conn.data, runs: runs.data ?? [] };
    },
  });
  const sync = useMutation({
    mutationFn: async () => {
      const { data: r, error } = await supabase.functions.invoke('lolli-olist-pull', { body: { action: 'sync', school_id: schoolId } });
      if (error) throw error;
      if (r?.erro || r?.error) throw new Error(r.erro || r.error);
      return r;
    },
    onSuccess: r => { toast.success(`Tiny sincronizado: ${r.pedidos_novos} pedidos novos, ${r.pedidos_atualizados} atualizados${r.restantes ? `, ${r.restantes} na fila` : ''}.`); qc.invalidateQueries({ queryKey: ['lolli-sync', schoolId] }); qc.invalidateQueries({ queryKey: ['lolli-dre'] }); qc.invalidateQueries({ queryKey: ['lolli-records', schoolId] }); },
    onError: (e: Error) => { toast.error(e.message); qc.invalidateQueries({ queryKey: ['lolli-sync', schoolId] }); },
  });
  const last = data?.runs.find(r => r.status === 'ok' || r.status === 'parcial');
  const authorized = !!data?.conn?.authorized;
  return <section aria-label="Sincronização com o Tiny" className="rounded-md border border-border bg-card p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold">Tiny / Olist</h2>
        <p className="text-sm text-muted-foreground">{authorized ? `Pedidos atualizados de hora em hora · última: ${fmt(last?.finished_at ?? null)}` : 'Não autorizado. A administração autoriza a Olist em Fluxo Bancário › Importações (Aplicativo Olist › Autorizar), sem ligar o envio.'}</p>
      </div>
      <Button variant="outline" disabled={!authorized || sync.isPending} onClick={() => sync.mutate()}><RefreshCw className={sync.isPending ? 'animate-spin' : ''} />Sincronizar agora</Button>
    </div>
    {!!data?.runs.length && <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Início</th><th className="font-medium">Situação</th><th className="font-medium text-right">Novos</th><th className="font-medium text-right">Atualizados</th><th className="font-medium text-right">Na fila</th></tr></thead>
      <tbody>{data.runs.map(r => <tr key={r.id} className="border-t border-border"><td className="py-1">{fmt(r.started_at)}</td><td title={r.erro ?? undefined}>{STATUS[r.status] ?? r.status}{r.erro ? ` — ${r.erro.slice(0, 80)}` : ''}</td><td className="text-right tabular-nums">{r.pedidos_novos}</td><td className="text-right tabular-nums">{r.pedidos_atualizados}</td><td className="text-right tabular-nums">{r.restantes}</td></tr>)}</tbody></table>}
  </section>;
}
