import type { BacklogRow } from '@/hooks/useManagementPortfolio';
import { cardFinal } from '@/lib/cardLots';
import { fmtBRL } from './shared';

export function CardLotRow({rows}: {rows: BacklogRow[]}) {
 const first = rows[0];
 const pending = rows.reduce((s,r)=>s+Number(r.valor),0);
 return <details className="m-2 rounded-md border border-border bg-card">
 <summary className="cursor-pointer p-2 text-xs"><strong>Lote de cartões · {first.adquirente}</strong> · {first.account_name} · Total {fmtBRL(Number(first.lot_total ?? pending))} · Baixado {fmtBRL(Number(first.lot_settled ?? 0))} · <strong>Pendente {fmtBRL(pending)}</strong> ({rows.length} cartões)</summary>
 <div className="divide-y divide-border">{rows.map(r=><div key={r.card_row_id} className="flex flex-wrap justify-between gap-2 p-2 text-xs">
 <div><div>{r.descricao}</div><div className="font-mono">{r.adquirente==='Rede'?'NSU/CV':'Stone ID'}: {r.nsu ?? '—'} · {r.adquirente==='Rede'?'Final do cartão':'Final do Stone ID'}: {cardFinal(r) ?? '—'}</div>
 {r.reason_name && <div className="text-info">{r.reason_name}</div>}{r.justification_note && <div>{r.justification_note}</div>}</div><strong>{fmtBRL(Number(r.valor))}</strong>
 </div>)}</div></details>;
}

/** One group may cover several deposits: render the group's open cards only once. */
export function BacklogItems({items}: {items: BacklogRow[]}) {
 const lots = new Map<string,BacklogRow[]>();
 const normal: BacklogRow[]=[];
 for(const r of items) { if(r.group_id && r.card_row_id) {const group=lots.get(r.group_id)??[];if(!group.some(c=>c.card_row_id===r.card_row_id))group.push(r);lots.set(r.group_id,group);}else normal.push(r); }
 return <>{[...lots.entries()].map(([id,rows])=><CardLotRow key={id} rows={rows}/>)}{normal.map((i,n)=><div key={`${i.transaction_id}-${n}`} className="grid grid-cols-[1fr_auto] gap-2 px-3 py-1.5 text-[11px] sm:grid-cols-[2fr_1fr_auto]"><span title={i.descricao}>{i.descricao}{i.reason_name && <span className="ml-1 text-info"> · {i.reason_name}</span>}{i.justification_note && <div>{i.justification_note}</div>}</span><span className="text-muted-foreground">{i.account_name ?? '—'}</span><span className="text-right font-medium">{i.tipo==='entrada'?'':'-'}{fmtBRL(Math.abs(i.valor))}</span></div>)}</>;
}
