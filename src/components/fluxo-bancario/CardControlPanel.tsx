import { Component, useMemo, useState, type ReactNode } from 'react';
import * as XLSX from 'xlsx';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Download, ListChecks, Search, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import {
  CARD_STATUS_LABEL, OLD_PENDING_DAYS, dedupeOmni, dedupeStone, lastFour, matchCards, omniTitleFromRow, schoolListRows,
  type CardMatch, type CardStatus, type StoneCard,
} from '@/lib/cardOmniMatch';
import { fmtBRL, fmtDate, todayIso } from './shared';

const db = supabase as any;
const PAGE = 1000;

/** Lê todas as páginas de uma consulta (o servidor devolve no máximo 1000 linhas por vez). */
async function fetchAll(build: (from: number, to: number) => any): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

const isoShift = (base: string, months: number, end = false) => {
  const [y, m] = base.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months + (end ? 1 : 0), end ? 0 : 1));
  return d.toISOString().slice(0, 10);
};

const STATUS_ORDER: CardStatus[] = ['falta_baixar', 'sem_dono', 'conferir', 'aguardando', 'baixado_antes', 'baixado_omni'];
const STATUS_TONE: Record<CardStatus, string> = {
  falta_baixar: 'bg-warning/15 text-warning',
  sem_dono: 'bg-destructive/10 text-destructive',
  conferir: 'bg-info/15 text-info',
  aguardando: 'bg-muted text-muted-foreground',
  baixado_antes: 'bg-info/15 text-info',
  baixado_omni: 'bg-success/15 text-success',
};
const DEPOSIT_LABEL: Record<string, string> = { baixado: 'Baixado no depósito', justificado: 'Justificado no depósito', aberto: 'Em aberto no depósito' };

function useCardControlData(schoolId: string, from: string, to: string) {
  return useQuery({
    queryKey: ['cardControl', schoolId, from, to],
    enabled: !!schoolId && !!from && !!to,
    staleTime: 60_000,
    queryFn: async () => {
      const [stoneRows, settlements, omniRows] = await Promise.all([
        fetchAll((a, b) => db.from('card_sheet_rows')
          .select('id,card_key,nsu,terminal,parcela,bandeira,forma,data_venda,data_pagamento,liquido,bruto,situacao,categoria,imported_at,coverage_group_id')
          .eq('school_id', schoolId).eq('source_kind', 'recebimento').eq('adquirente', 'Stone')
          .gte('data_pagamento', from).lte('data_pagamento', to).order('id').range(a, b)),
        fetchAll((a, b) => db.from('card_row_settlements').select('card_key,status,settled_by_email,settled_at')
          .eq('school_id', schoolId).eq('adquirente', 'Stone').order('card_key').range(a, b)),
        fetchAll((a, b) => db.from('card_sheet_rows')
          .select('raw,imported_at,data_venda,data_pagamento,liquido,bruto,parcela,bandeira')
          .eq('school_id', schoolId).eq('source_kind', 'venda').eq('adquirente', 'Omni').order('id').range(a, b)),
      ]);
      const stone: StoneCard[] = stoneRows
        .filter((r: any) => Number(r.liquido) > 0 && (r.categoria ?? 'Venda') === 'Venda' && r.card_key)
        .map((r: any) => ({
          id: r.id, card_key: r.card_key, stone_id: r.nsu ?? null, final: lastFour(r.nsu), terminal: r.terminal ?? null,
          bandeira: r.bandeira ?? null, forma: r.forma ?? null, parcela: r.parcela ?? null, data_venda: r.data_venda ?? null,
          data_pagamento: r.data_pagamento ?? null, liquido: Number(r.liquido), bruto: r.bruto == null ? null : Number(r.bruto),
          situacao: r.situacao ?? null, imported_at: r.imported_at ?? '', in_deposit: !!r.coverage_group_id,
        }));
      const omni = dedupeOmni(omniRows.map((r: any) => omniTitleFromRow(r)));
      const settled = new Map<string, any>(settlements.map((s: any) => [s.card_key, s]));
      return { stone: dedupeStone(stone), omni, settled, omniImported: omniRows.reduce((m: string, r: any) => (r.imported_at > m ? r.imported_at : m), '') };
    },
  });
}

function StatusPill({ m, today }: { m: CardMatch; today: string }) {
  const old = (m.status === 'falta_baixar' || m.status === 'sem_dono' || m.status === 'conferir') && (m.dias ?? 0) > OLD_PENDING_DAYS;
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', STATUS_TONE[m.status], old && 'ring-1 ring-destructive')}
      title={old ? `Pendente há ${m.dias} dias` : undefined}>
      {CARD_STATUS_LABEL[m.status]}{old ? ` · ${m.dias}d` : ''}
    </span>
  );
}

function CardControlInner({ schoolId }: { schoolId: string }) {
  const today = todayIso();
  const [from, setFrom] = useState(() => isoShift(today, -2));
  const [to, setTo] = useState(() => isoShift(today, 1, true));
  const [filter, setFilter] = useState<CardStatus | 'todos' | 'atrasados'>('todos');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(200);
  const { data, isLoading, error } = useCardControlData(schoolId, from, to);

  const result = useMemo(() => (data ? matchCards(data.stone, data.omni, today) : null), [data, today]);
  const counts = useMemo(() => {
    const c: Record<string, { n: number; v: number }> = {};
    for (const m of result?.matches ?? []) { const k = m.status; c[k] ??= { n: 0, v: 0 }; c[k].n++; c[k].v += m.card.liquido; }
    return c;
  }, [result]);
  const atrasados = useMemo(() => (result?.matches ?? []).filter(m => (m.status === 'falta_baixar' || m.status === 'sem_dono' || m.status === 'conferir') && (m.dias ?? 0) > OLD_PENDING_DAYS).length, [result]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    return (result?.matches ?? [])
      .filter(m => filter === 'todos' || (filter === 'atrasados'
        ? (m.status === 'falta_baixar' || m.status === 'sem_dono' || m.status === 'conferir') && (m.dias ?? 0) > OLD_PENDING_DAYS
        : m.status === filter))
      .filter(m => !term || (digits.length >= 4 && ((m.card.stone_id ?? '').includes(digits) || m.card.final === digits))
        || [...m.titles, ...m.candidates].some(t => t.pagador.toLowerCase().includes(term)))
      .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || (a.card.data_pagamento ?? '').localeCompare(b.card.data_pagamento ?? ''));
  }, [result, filter, q]);

  const exportSchool = () => {
    if (!result) return;
    const list = schoolListRows(result.matches, today);
    if (!list.length) return;
    const ws = XLSX.utils.json_to_sheet(list);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Cartões');
    XLSX.writeFile(wb, `cartoes_nao_encontrados_${today}.xlsx`);
  };

  if (isLoading) return <p className="text-xs text-muted-foreground">Carregando cartões…</p>;
  if (error) return <p className="text-xs text-destructive">Não foi possível carregar os cartões: {(error as any).message}</p>;
  if (!data || !result) return null;

  const schoolCount = schoolListRows(result.matches, today).length;
  const chip = (k: CardStatus | 'todos' | 'atrasados', label: string, n: number, v?: number) => (
    <button type="button" key={k} onClick={() => { setFilter(k); setLimit(200); }}
      className={cn('rounded-md border px-2 py-1 text-left text-xs', filter === k ? 'border-primary bg-primary/10' : 'border-border bg-card hover:bg-muted')}>
      <span className="block text-[10px] uppercase text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground">{n}</span>{v !== undefined && <span className="ml-1 text-muted-foreground">{fmtBRL(v)}</span>}
    </button>
  );

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted-foreground">Pagamento na Stone de
          <Input type="date" value={from} onChange={e => e.target.value && setFrom(e.target.value)} className="h-8 w-40" />
        </label>
        <label className="text-xs text-muted-foreground">até
          <Input type="date" value={to} onChange={e => e.target.value && setTo(e.target.value)} className="h-8 w-40" />
        </label>
        <div className="relative">
          <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={e => { setQ(e.target.value); setLimit(200); }} placeholder="Final, Stone ID ou pagador" className="h-8 w-56 pl-7" />
          {q && <button type="button" className="absolute right-2 top-2" aria-label="Limpar busca" onClick={() => setQ('')}><X className="h-4 w-4 text-muted-foreground" /></button>}
        </div>
        <span className="flex-1" />
        <Button size="sm" variant="outline" className="h-8" disabled={!schoolCount} onClick={exportSchool} title="Só entradas que caíram na Stone e não têm dono no Omni">
          <Download className="mr-1 h-4 w-4" /> Lista pra escola ({schoolCount})
        </Button>
      </div>

      {data.stone.length === 0 && <p className="text-xs text-muted-foreground">Nenhum recebimento da Stone neste período. Envie a planilha de recebimentos da Stone em "Recebimentos das adquirentes".</p>}
      {data.omni.length === 0 && <p className="text-xs text-warning">Ainda não há Controle de Créditos do Omni nesta empresa, então todos os cartões aparecem sem dono. Envie em "Vendas", escolhendo Omni.</p>}
      {data.omni.length > 0 && <p className="text-xs text-muted-foreground">Omni enviado por último em {fmtDate(data.omniImported)}: {data.omni.length} títulos de cartão. Cruzamento: mesmo final, venda com até 3 dias de diferença e valor com até R$ 5.</p>}

      {data.stone.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chip('todos', 'Todos', result.matches.length)}
          {STATUS_ORDER.filter(k => counts[k]).map(k => chip(k, CARD_STATUS_LABEL[k], counts[k].n, counts[k].v))}
          {atrasados > 0 && chip('atrasados', `Pendentes há +${OLD_PENDING_DAYS} dias`, atrasados)}
        </div>
      )}

      {rows.length > 0 && (
        <div className="max-h-[520px] overflow-auto rounded-md border border-border bg-card">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-muted text-left text-muted-foreground"><tr>
              <th className="p-1.5">Pagamento</th><th className="p-1.5">Venda</th><th className="p-1.5">Final</th><th className="p-1.5">Stone ID</th>
              <th className="p-1.5">Produto</th><th className="p-1.5">Parcela</th><th className="p-1.5 text-right">Líquido</th><th className="p-1.5">Maquininha</th>
              <th className="p-1.5">Stone</th><th className="p-1.5">Status</th><th className="p-1.5">Omni</th><th className="p-1.5 text-right">Diferença</th>
            </tr></thead>
            <tbody>{rows.slice(0, limit).map(m => {
              const st = data.settled.get(m.card.card_key);
              const omniList = m.titles.length ? m.titles : m.candidates;
              return (
                <tr key={m.card.card_key} className="border-t border-border align-top">
                  <td className="p-1.5 whitespace-nowrap">{fmtDate(m.card.data_pagamento)}</td>
                  <td className="p-1.5 whitespace-nowrap">{fmtDate(m.card.data_venda)}</td>
                  <td className="p-1.5">{m.card.final
                    ? <button type="button" className="font-mono text-primary underline-offset-2 hover:underline" title="Ver todas as parcelas deste final" onClick={() => { setQ(m.card.final!); setFilter('todos'); }}>{m.card.final}</button>
                    : '—'}</td>
                  <td className="p-1.5 font-mono">{m.card.stone_id ?? '—'}</td>
                  <td className="p-1.5">{[m.card.forma, m.card.bandeira].filter(Boolean).join(' · ') || '—'}</td>
                  <td className="p-1.5">{m.card.parcela ?? '—'}</td>
                  <td className="p-1.5 text-right font-medium tabular-nums">{fmtBRL(m.card.liquido)}</td>
                  <td className="p-1.5 font-mono">{m.card.terminal ?? '—'}</td>
                  <td className="p-1.5">{m.card.situacao ?? '—'}{st && m.card.in_deposit ? <span className="block text-[10px] text-muted-foreground">{DEPOSIT_LABEL[st.status] ?? st.status}</span> : null}</td>
                  <td className="p-1.5"><StatusPill m={m} today={today} /></td>
                  <td className="p-1.5 min-w-[220px]">
                    {omniList.length === 0 ? <span className="text-muted-foreground">—</span> : omniList.slice(0, 4).map(t => (
                      <div key={t.key} className={cn(!m.titles.length && 'text-muted-foreground')}>
                        <span className="font-medium text-foreground">{t.pagador}</span>{t.cpf ? <span className="text-muted-foreground"> · {t.cpf}</span> : null}
                        <span className="block text-[11px]">{t.descricao || t.parcela} · {fmtBRL(t.liquido)} · {t.status_txt || '—'}</span>
                      </div>
                    ))}
                    {omniList.length > 4 && <span className="text-[11px] text-muted-foreground">+{omniList.length - 4} título(s)</span>}
                  </td>
                  <td className={cn('p-1.5 text-right tabular-nums', m.diferenca != null && Math.abs(m.diferenca) >= 0.01 && 'text-warning')}
                    title={m.diferenca != null && Math.abs(m.diferenca) >= 0.01 ? 'Diferença até R$ 5: pode baixar e lançar no caixa' : undefined}>
                    {m.diferenca == null ? '—' : Math.abs(m.diferenca) < 0.01 ? 'ok' : fmtBRL(m.diferenca)}
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
          {rows.length > limit && <div className="p-2 text-center"><Button size="sm" variant="ghost" onClick={() => setLimit(l => l + 200)}>Mostrar mais ({rows.length - limit})</Button></div>}
        </div>
      )}
      {data.stone.length > 0 && rows.length === 0 && <p className="text-xs text-muted-foreground">Nenhum cartão com esse filtro.</p>}

      {result.orphans.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger className="flex items-center gap-1 text-xs font-medium text-primary"><ChevronDown className="h-3 w-3" /> No Omni pendente, sem recebimento na Stone ({result.orphans.length})</CollapsibleTrigger>
          <CollapsibleContent className="mt-2 max-h-72 overflow-auto rounded-md border border-border bg-card">
            <p className="p-2 text-[11px] text-muted-foreground">Títulos com repasse previsto já vencido que não acharam recebimento na Stone neste período. Podem ter caído em outra maquininha ou adquirente, ou fora do período escolhido.</p>
            <table className="w-full text-xs"><thead className="bg-muted text-left text-muted-foreground"><tr>
              <th className="p-1.5">Pagador</th><th className="p-1.5">Descrição</th><th className="p-1.5">Final</th><th className="p-1.5">Venda</th><th className="p-1.5">Repasse</th><th className="p-1.5 text-right">Líquido</th><th className="p-1.5">Status</th>
            </tr></thead><tbody>{result.orphans.slice(0, 300).map(t => (
              <tr key={t.key} className="border-t border-border">
                <td className="p-1.5">{t.pagador}</td><td className="p-1.5">{t.descricao}</td><td className="p-1.5 font-mono">{t.final ?? '—'}</td>
                <td className="p-1.5">{fmtDate(t.data_pagamento)}</td><td className="p-1.5">{fmtDate(t.data_liquidacao)}</td>
                <td className="p-1.5 text-right tabular-nums">{fmtBRL(t.liquido)}</td><td className="p-1.5">{t.status_txt}</td>
              </tr>
            ))}</tbody></table>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

/** Se algo falhar aqui, só este quadro some; o resto do Fluxo Bancário continua funcionando. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error('CardControlPanel', e); }
  render() { return this.state.failed ? <p className="text-xs text-destructive">O controle de cartões não abriu agora. O restante da aba segue normal.</p> : this.props.children; }
}

/** Controle de cartões: todos os recebimentos da Stone com Stone ID, final e status, cruzados com o Controle de Créditos do Omni. Só leitura e conferência. */
export function CardControlPanel({ schoolId }: { schoolId: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base"><ListChecks className="h-4 w-4 text-primary" /> Controle de cartões (Stone × Omni)</CardTitle>
        <p className="text-xs text-muted-foreground">Cada recebimento da Stone, com Stone ID e final, e como ele está no Omni. Só consulta: não baixa, não apaga e não muda nada no Omni nem nos saldos.</p>
      </CardHeader>
      <CardContent><Guard><CardControlInner schoolId={schoolId} /></Guard></CardContent>
    </Card>
  );
}
