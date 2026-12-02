import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tags } from 'lucide-react';
import { toast } from 'sonner';
import { categoriaKey, splitFornecedorCategoria, SEM_SUBCATEGORIA } from '@/lib/costCenterAnalytics';
import type { DetailItem } from '@/hooks/useExpenseDetail';
const formatCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

interface Props {
  items: DetailItem[];
  mapa: Map<string, string>;
  onSave: (categoriaKey: string, subcategoria: string | null) => Promise<unknown>;
}

/** Equipe escolhe em qual subcategoria cada categoria aparece para a cliente. */
export function SubcategoriasDialog({ items, mapa, onSave }: Props) {
  const [filtro, setFiltro] = useState('');
  const opcoes = useMemo(() => Array.from(new Set(mapa.values())).sort((a, b) => a.localeCompare(b, 'pt-BR')), [mapa]);
  const categorias = useMemo(() => {
    const m = new Map<string, { nome: string; total: number }>();
    items.filter(i => i.tipo === 'despesa').forEach(i => {
      const { categoria } = splitFornecedorCategoria(i.descricao);
      if (categoria === 'Sem categoria') return;
      const k = categoriaKey(categoria);
      const cur = m.get(k) || { nome: categoria, total: 0 };
      cur.total += Math.abs(Number(i.valor) || 0);
      m.set(k, cur);
    });
    return Array.from(m, ([k, v]) => ({ k, ...v })).sort((a, b) => b.total - a.total);
  }, [items]);
  const visiveis = categorias.filter(c => !filtro || c.nome.toLowerCase().includes(filtro.toLowerCase()));

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="rounded-xl gap-2"><Tags className="w-4 h-4" /> Subcategorias</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Subcategorias das despesas</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">Só muda o agrupamento que a cliente vê. Nenhum valor é alterado.</p>
        <Input placeholder="Buscar categoria" value={filtro} onChange={e => setFiltro(e.target.value)} className="rounded-xl h-9" />
        <div className="space-y-1">
          {visiveis.map(c => (
            <div key={c.k} className="flex items-center gap-2 text-sm border-b border-border/50 py-1.5">
              <span className="flex-1 truncate" title={c.nome}>{c.nome}</span>
              <span className="text-xs text-muted-foreground whitespace-nowrap">{formatCurrency(c.total)}</span>
              <select
                aria-label={`Subcategoria de ${c.nome}`}
                className="h-8 rounded-lg border border-input bg-background px-2 text-xs w-56"
                value={mapa.get(c.k) || ''}
                onChange={async e => {
                  try { await onSave(c.k, e.target.value || null); toast.success('Subcategoria salva'); }
                  catch { toast.error('Não foi possível salvar'); }
                }}
              >
                <option value="">{SEM_SUBCATEGORIA}</option>
                {opcoes.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
