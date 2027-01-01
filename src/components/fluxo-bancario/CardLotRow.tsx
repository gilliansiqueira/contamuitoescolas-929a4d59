import type { BacklogRow } from '@/hooks/useManagementPortfolio';
import { pendingUnits, lotBrand, cardFinal, cardDetailLabel, lotConfirmedByStatement } from '@/lib/cardLots';
import { Button } from '@/components/ui/button';
import { ChevronDown } from 'lucide-react';
import { fmtBRL } from './shared';

export function CardLotRow({rows, onOpen}: {rows: BacklogRow[]; onOpen?: () => void}) {
 const first = rows[0];
 const pending = rows.reduce((s,r)=>s+Number(r.valor),0);
 return <details className="group m-2 rounded-md border border-border bg-card">
 <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-xs"><ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"/><div className="flex-1"><strong>Lote de cartões {lotBrand(rows)} — {first.adquirente}</strong><div className="text-muted-foreground">{first.account_name} · Total {fmtBRL(Number(first.lot_total ?? pending))} · Baixado {fmtBRL(Number(first.lot_settled ?? 0))}</div><div>{rows.length} cartões dentro de 1 pendência</div>{lotConfirmedByStatement(first.lot_nivel) && <div className="text-info">Planilha ainda marca “Aberto”; confirmado pelo extrato</div>}</div><strong className="text-destructive">Pendente {fmtBRL(pending)}</strong></summary>
 {onOpen && <Button className="m-2" size="sm" variant="outline" onClick={onOpen}>Abrir lote em Movimentações</Button>}
 <div className="max-h-80 overflow-y-auto divide-y divide-border">{rows.map(r=><div key={r.card_row_id} className="flex flex-wrap justify-between gap-2 p-2 text-xs">
 <div><div>{r.descricao}</div><div className="font-mono">{r.adquirente==='Rede'?'NSU/CV':'Stone ID'}: {r.nsu ?? '—'} · {r.adquirente==='Rede'?'Final do cartão':'Final do Stone ID'}: {cardFinal(r) ?? '—'}</div>
 {r.reason_name && <div className="text-info">{r.reason_name}</div>}{r.justification_note && <div>{r.justification_note}</div>}</div><strong className="text-success tabular-nums">{fmtBRL(Number(r.valor))}</strong>
 </div>)}</div></details>;
}

/** One group may cover several deposits: render the group's open cards only once. */
export function BacklogItems({items, onOpen}: {items: BacklogRow[]; onOpen?: (id: string, group: string) => void}) {
 const lots = new Map<string,BacklogRow[]>();
 const normal: BacklogRow[]=[];
 for(const r of pendingUnits(items)) { if(r.group_id && r.card_row_id) {const group=lots.get(r.group_id)??[];if(!group.some(c=>c.card_row_id===r.card_row_id))group.push(r);lots.set(r.group_id,group);}else normal.push(r); }
 return <>{[...lots.entries()].map(([id,rows])=><CardLotRow key={id} rows={rows} onOpen={onOpen ? () => onOpen(rows[0].school_id, id) : undefined}/>)}{normal.map((i,n)=><div key={`${i.transaction_id}-${n}`} className="grid grid-cols-[1fr_auto] gap-2 px-3 py-1.5 text-[11px] sm:grid-cols-[2fr_1fr_auto]"><span title={i.descricao}>{i.descricao}{i.reason_name && <span className="ml-1 text-info"> · {i.reason_name}</span>}{i.justification_note && <div>{i.justification_note}</div>}{(() => { const d = cardDetailLabel(i); return d ? <div className="mt-0.5"><span title={d.long} className="inline-block rounded bg-progress/15 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">Sem detalhamento: {d.short}</span></div> : null; })()}</span><span className="text-muted-foreground">{i.account_name ?? '—'}</span><span className={`text-right font-medium tabular-nums ${i.tipo==='entrada'?'text-success':'text-destructive'}`}>{i.tipo==='entrada'?'':'-'}{fmtBRL(Math.abs(i.valor))}</span></div>)}</>;
}
