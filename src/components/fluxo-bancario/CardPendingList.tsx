import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePendingCards, useCardAvailability } from '@/hooks/useCardCoverage';
import { groupCardLots, lotBrand, cardAvailabilityMessage, cardFinal } from '@/lib/cardLots';
import { CardSettlementPanel } from './CardDepositCards';
import { ChevronDown } from 'lucide-react';
import { fmtBRL, fmtDate } from './shared';

/** One shared card source for Movimentações and Cartões. */
export function CardPendingList({schoolId, until, from = '', accountId = 'all', lots = false}: {
 schoolId: string; until: string; from?: string; accountId?: string; lots?: boolean;
}) {
 const query = usePendingCards(schoolId, until);
 const availability = useCardAvailability(schoolId, from, until);
 const message = availability.data ? cardAvailabilityMessage(availability.data) : '';
 const [params,setParams] = useSearchParams();
 const filter = params.get('cardStatus') ?? 'open';
 const search = params.get('cardSearch') ?? '';
 const set = (key:string,value:string) => setParams(p=>{p.set(key,value);return p;},{replace:true});
 const all = (query.data ?? []).filter(c=> (!params.get('cardGroup') || c.group_id===params.get('cardGroup')) && c.deposit_date >= from && (accountId==='all'||c.account_id===accountId));
 const visible = all.filter(c=> (filter==='all'|| (filter==='errors'?c.status==='justificado':c.status!=='baixado')) &&
 (!search || `${c.nsu ?? ''} ${cardFinal(c) ?? ''} ${c.account_name} ${c.note ?? ''}`.toLowerCase().includes(search.toLowerCase())));
 const selectedGroup = params.get('cardGroup');
 const groups = groupCardLots(visible,filter==='all');
 return <section id="card-pending-list" aria-label="Cartões a baixar" className="space-y-3 rounded-lg border border-border bg-card p-3">
 <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">Cartões a baixar ({all.filter(c=>c.status!=='baixado').length})</h3>
 {(['open','errors','all'] as const).map((v,i)=><Button key={v} size="sm" variant={filter===v?'default':'outline'} onClick={()=>set('cardStatus',v)}>{['Em aberto','Com erro / justificados','Todos'][i]}</Button>)}
 <Input aria-label="Buscar cartão por código ou final" placeholder="Stone ID, NSU ou final" value={search} onChange={e=>set('cardSearch',e.target.value)} className="max-w-64"/>
 </div>
 {selectedGroup && <Button variant="outline" onClick={()=>setParams(p=>{p.delete('cardGroup');return p;})}>Ver todos os lotes</Button>}
 {lots && <Button variant="outline" onClick={()=>setParams(p=>{p.set('fbTab','movimentacoes');p.set('movView','cards');return p;})}>Abrir em Movimentações</Button>}
 <p className="text-xs text-muted-foreground">Stone e Rede · desde 01/09/2026 (antes de 18/12, só depósitos ainda pendentes). Justificado continua pendente até a baixa. Depósito sem ligação segura continua nas movimentações.</p>
 {message && <p role="status" className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">{message}</p>}
 {availability.isError && <p role="alert">Não foi possível conferir a disponibilidade dos lotes. <Button variant="outline" onClick={()=>availability.refetch()}>Tentar novamente</Button></p>}
 {query.isError ? <div role="alert">Não foi possível consultar os cartões. <Button variant="outline" onClick={()=>query.refetch()}>Tentar novamente</Button></div> : query.isLoading ? <p>Carregando cartões…</p> : !visible.length ? <p>Nenhum cartão neste filtro.</p> : lots ? groups.map(g=><details key={g.id} className="group rounded-md border border-border">
 <summary className="flex list-none cursor-pointer flex-wrap items-center gap-3 p-3 text-sm"><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180"/><div className="min-w-0 flex-1"><span className="text-xs font-semibold text-success">Entrada · Cartões</span><div className="font-semibold">Lote de cartões {lotBrand(g.cards)} — {g.cards[0].adquirente}</div><div className="text-xs text-muted-foreground">{fmtDate(g.date)} · {g.account} · Total {fmtBRL(g.total)} · Baixado {fmtBRL(g.settled)}</div><div className="text-xs text-muted-foreground">1 pendência · {g.cards.length} cartões</div></div><strong className="ml-auto text-right text-success tabular-nums"><span className="block text-xs font-medium">Pendente</span>{fmtBRL(g.open)}</strong></summary>
 <CardSettlementPanel schoolId={schoolId} cards={g.cards} day={g.date} groupId={g.id}/>
 </details>) : <>
 <p className="text-xs text-muted-foreground">{groups.length} lotes · <span className="font-semibold text-success">Pendente {fmtBRL(groups.reduce((sum,g)=>sum+g.open,0))}</span></p>
 <CardSettlementPanel schoolId={schoolId} cards={visible} day={until} groupId="lista"/>
 </>}
 </section>;
}
