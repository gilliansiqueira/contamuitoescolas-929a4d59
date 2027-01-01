import type { BacklogRow } from '@/hooks/useManagementPortfolio';
import { pendingUnits, lotBrand, cardFinal, cardDetailLabel, lotConfirmedByStatement } from '@/lib/cardLots';
import { Button } from '@/components/ui/button';
import { ChevronDown } from 'lucide-react';
import { fmtBRL } from './shared';

export function CardLotRow({rows, onOpen}: {rows: BacklogRow[]; onOpen?: () => void}) {
 const first = rows[0];
 const pending = rows.reduce((s,r)=>s+Number(r.valor),0);
 return <details className="group m-2 rounded-md border border-border bg-card">
 <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-3 text-sm"><ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"/><div className="min-w-0 flex-1"><span className="text-xs font-semibold text-success">Entrada · Cartões</span><div className="font-semibold">Lote de cartões {lotBrand(rows)} — {first.adquirente}</div><div className="text-xs text-muted-foreground">{first.account_name} · Total {fmtBRL(Number(first.lot_total ?? pending))} · Baixado {fmtBRL(Number(first.lot_settled ?? 0))}</div><div className="text-xs text-muted-foreground">{rows.length} cartões dentro de 1 pendência</div>{lotConfirmedByStatement(first.lot_nivel) && <div className="text-xs text-info">Planilha ainda marca “Aberto”; confirmado pelo extrato</div>}</div><strong className="ml-auto text-right text-success tabular-nums"><span className="block text-xs font-medium">Pendente</span>{fmtBRL(pending)}</strong></summary>
 {onOpen && <Button className="m-2" size="sm" variant="outline" onClick={onOpen}>Abrir lote em Movimentações</Button>}
 <div className="max-h-80 overflow-y-auto divide-y divide-border">{rows.map(r=><div key={r.card_row_id} className="flex flex-wrap justify-between gap-3 p-3 text-sm">
 <div><div>{r.descricao}</div><div className="font-mono">{r.adquirente==='Rede'?'NSU/CV':'Stone ID'}: {r.nsu ?? '—'} · {r.adquirente==='Rede'?'Final do cartão':'Final do Stone ID'}: {cardFinal(r) ?? '—'}</div>
 {r.reason_name && <div className="text-info">{r.reason_name}</div>}{r.justification_note && <div>{r.justification_note}</div>}</div><strong className="text-success tabular-nums">{fmtBRL(Number(r.valor))}</strong>
 </div>)}</div></details>;
}

/** One group may cover several deposits: render the group's open cards only once. */
export function BacklogItems({items, onOpen}: {items: BacklogRow[]; onOpen?: (id: string, group: string) => void}) {
 const lots = new Map<string,BacklogRow[]>();
 const normal: BacklogRow[]=[];
 for(const r of pendingUnits(items)) { if(r.group_id && r.card_row_id) {const group=lots.get(r.group_id)??[];if(!group.some(c=>c.card_row_id===r.card_row_id))group.push(r);lots.set(r.group_id,group);}else normal.push(r); }
 return <>{[...lots.entries()].map(([id,rows])=><CardLotRow key={id} rows={rows} onOpen={onOpen ? () => onOpen(rows[0].school_id, id) : undefined}/>)}{normal.map((i,n)=>{
 const isEntrada = i.tipo === 'entrada';
 const tone = isEntrada ? 'text-success' : i.tipo === 'saida' ? 'text-destructive' : 'text-foreground';
 const detail = cardDetailLabel(i);
 return <div key={`${i.transaction_id}-${n}`} className="m-2 flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3 text-sm">
 <div className="min-w-0 flex-1"><span className={`text-xs font-semibold ${tone}`}>{isEntrada ? 'Entrada' : i.tipo === 'saida' ? 'Saída' : 'Movimentação'}</span><div title={i.descricao} className="break-words font-semibold">{i.descricao}</div><div className="text-xs text-muted-foreground">{i.account_name ?? '—'}</div>
 {i.reason_name && <div className="text-xs text-info">{i.reason_name}</div>}{i.justification_note && <div className="text-xs text-muted-foreground">{i.justification_note}</div>}
 {detail && <div className="mt-1"><span title={detail.long} className="inline-block rounded bg-progress/15 px-1.5 py-0.5 text-xs font-semibold text-foreground">Sem detalhamento: {detail.short}</span></div>}</div>
 <strong className={`ml-auto text-right tabular-nums ${tone}`}><span className="block text-xs font-medium">Pendente</span>{i.tipo==='saida'?'-':''}{fmtBRL(Math.abs(i.valor))}</strong>
 </div>;
 })}</>;
}
