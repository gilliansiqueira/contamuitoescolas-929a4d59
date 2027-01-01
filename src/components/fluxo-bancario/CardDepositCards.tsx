import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, Undo2, Tag, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGroupCards, useCardSettle, type GroupCard } from '@/hooks/useCardCoverage';
import { useJustificationReasons } from '@/hooks/useReconJustification';
import { sheetRowCounts, type CardCoverage } from '@/lib/cardDeposit';
import { cardFinal } from '@/lib/cardLots';
import { fmtBRL, fmtDate, fmtDateTime } from './shared';

/** Cartões da planilha da maquininha dentro de um depósito do extrato: baixa cartão por cartão. Só conferência. */
export function CardDepositCards({ schoolId, coverage, day }: { schoolId: string; coverage: CardCoverage; day: string }) {
  const groupId = coverage.group_id;
  const { data: cards = [], isLoading } = useGroupCards(schoolId, groupId, day);
  return <CardSettlementPanel schoolId={schoolId} coverage={coverage} day={day} groupId={groupId} cards={cards} isLoading={isLoading} />;
}

export function CardSettlementPanel({ schoolId, coverage, day, groupId, cards, isLoading = false }: {
 schoolId: string; coverage?: CardCoverage; day: string; groupId: string | null; cards: GroupCard[]; isLoading?: boolean;
}) {
  const { data: reasons = [] } = useJustificationReasons();
  const settle = useCardSettle(schoolId);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const cardIds = cards.map(c=>c.id).join('|');
  useEffect(()=>{setSel(new Set());},[cardIds]);
  const [justify, setJustify] = useState<string[] | null>(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const reasonName = useMemo(() => new Map(reasons.map(r => [r.id, r.nome])), [reasons]);

  const open = cards.filter(c => c.precisa_baixa && c.status !== 'baixado');
  const run = async (ids: string[], action: 'baixado' | 'justificado' | 'reabrir') => {
    if (!ids.length) return;
    try {
      await settle.mutateAsync({ ids, action, reasonId: action === 'justificado' ? reason : null, note: action === 'justificado' ? note : null });
      toast.success(action === 'baixado' ? `${ids.length} cartão(ões) baixado(s)` : action === 'justificado' ? `${ids.length} cartão(ões) justificado(s)` : 'Cartão reaberto');
      setSel(new Set()); setJustify(null); setReason(''); setNote('');
    } catch (e: any) { toast.error(e.message ?? 'Não foi possível gravar'); }
  };

  if (isLoading) return <p className="p-3 text-xs text-muted-foreground">Carregando cartões…</p>;

  if (!groupId) {
    const paid = cards.filter(c => sheetRowCounts(c.situacao));
    const waiting = cards.filter(c => !sheetRowCounts(c.situacao));
    const total = paid.reduce((s, c) => s + (c.liquido ?? 0), 0);
    return (
      <div className="space-y-2 p-3 text-xs" data-testid="cartoes-nao-fecha">
        {cards.length === 0 && <p className="text-muted-foreground">A planilha de recebimentos não tem nenhuma linha com pagamento em {fmtDate(day)}. Baixe a planilha da Stone ou Rede incluindo este dia e envie na aba Cartões para abrir este depósito em cartões.</p>}
        {paid.length > 0 && <>
          <p className="font-medium text-foreground">A planilha tem {paid.length} linha(s) pagas em {fmtDate(day)} sem depósito correspondente: {fmtBRL(total)} na planilha × {fmtBRL(coverage?.sobra_banco ?? 0)} em depósitos de cartão ainda sem ligação — diferença {fmtBRL((coverage?.sobra_banco ?? 0) - total)}.</p>
          <CardsTable cards={paid} reasonName={reasonName} />
        </>}
        {waiting.length > 0 && <p className="text-muted-foreground" data-testid="cartoes-planilha-antiga">A planilha enviada tem {waiting.length} linha(s) para {fmtDate(day)} ainda como previsão ({[...new Set(waiting.map(c => c.situacao))].join(', ')}), porque foi baixada antes do pagamento. Baixe a planilha de recebimentos de novo na maquininha e envie na aba Cartões.</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2 p-3 text-xs" data-testid="cartoes-do-deposito">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-foreground">{cards.filter(c => c.precisa_baixa).length - open.length} de {cards.filter(c => c.precisa_baixa).length} cartões baixados</span>
        {open.length > 0 && <span className="text-warning">faltam {fmtBRL(open.reduce((s, c) => s + (c.liquido ?? 0), 0))}</span>}
        {coverage?.nivel?.endsWith('_aberto') && <span className="text-info">planilha ainda marca “Aberto”; confirmado pelo extrato</span>}
        {Math.abs(coverage?.diferenca ?? 0) >= 0.01 && <span className="text-muted-foreground">arredondamento do banco: {fmtBRL(coverage?.diferenca ?? 0)}</span>}
        <span className="flex-1" />
        {sel.size > 0 && <>
          <Button size="sm" className="h-7" disabled={settle.isPending} onClick={() => run([...sel], 'baixado')}><Check className="mr-1 h-3.5 w-3.5" />Baixar selecionados ({sel.size})</Button>
          <Button size="sm" variant="outline" className="h-7" onClick={() => setJustify([...sel])}><Tag className="mr-1 h-3.5 w-3.5" />Justificar selecionados</Button>
        </>}
        {open.length > 0 && sel.size === 0 && <Button size="sm" variant="outline" className="h-7" onClick={() => setSel(new Set(open.map(c => c.id)))}>Selecionar todos em aberto</Button>}
      </div>
      {justify && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-2">
          <span>Motivo para {justify.length} cartão(ões):</span>
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger className="h-8 w-56 text-xs"><SelectValue placeholder="Escolha o motivo" /></SelectTrigger>
            <SelectContent>{reasons.filter(r => r.ativo).map(r => <SelectItem key={r.id} value={r.id}>{r.nome}</SelectItem>)}</SelectContent>
          </Select>
          <Input value={note} onChange={e => setNote(e.target.value)} maxLength={200} placeholder="Observação (opcional)" className="h-8 w-64 text-xs" />
          <Button size="sm" className="h-8" disabled={!reason || settle.isPending} onClick={() => run(justify, 'justificado')}>Salvar</Button>
          <Button size="sm" variant="ghost" className="h-8" onClick={() => setJustify(null)}>Cancelar</Button>
        </div>
      )}
      <CardsTable cards={cards} reasonName={reasonName} sel={sel} setSel={setSel} busy={settle.isPending}
        onBaixar={id => run([id], 'baixado')} onJustificar={id => setJustify([id])} onReabrir={id => run([id], 'reabrir')} />
    </div>
  );
}

export function CardsTable({ cards, reasonName, sel, setSel, busy, onBaixar, onJustificar, onReabrir }: {
  cards: GroupCard[]; reasonName: Map<string, string>; sel?: Set<string>; setSel?: (s: Set<string>) => void; busy?: boolean;
  onBaixar?: (id: string) => void; onJustificar?: (id: string) => void; onReabrir?: (id: string) => void;
}) {
  const hasDeposit = cards.some(c => c.deposit_date);
  const toggle = (id: string) => { if (!sel || !setSel) return; const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); };
  const copyId = async (id: string) => {
    try { await navigator.clipboard.writeText(id); toast.success('Código copiado'); }
    catch { toast.error('Não foi possível copiar o código'); }
  };
  return (
    <div className="max-h-80 overflow-auto rounded-md border border-border bg-card">
      <table className="w-full text-xs">
        <thead className="bg-muted text-left text-muted-foreground"><tr>
          {setSel && <th className="w-8 p-1.5" />}{hasDeposit && <th className="p-1.5">Depósito / Conta</th>}<th className="p-1.5">Venda</th><th className="p-1.5">Stone ID / NSU</th><th className="p-1.5">Final</th><th className="p-1.5">Bandeira</th><th className="p-1.5">Produto</th><th className="p-1.5">Parcela</th><th className="p-1.5">Tipo</th>
          <th className="p-1.5 text-right">Bruto</th><th className="p-1.5 text-right">Líquido</th><th className="p-1.5">Situação</th>{onBaixar && <th className="p-1.5" />}
        </tr></thead>
        <tbody>{cards.map(c => {
          const done = c.status === 'baixado';
          return (
            <tr key={c.id} className={`border-t border-border ${!c.precisa_baixa ? 'text-muted-foreground' : ''}`}>
              {setSel && <td className="p-1.5">{c.precisa_baixa && !done && <Checkbox checked={sel?.has(c.id)} onCheckedChange={() => toggle(c.id)} aria-label="Selecionar cartão" />}</td>}
              <>{hasDeposit && <td className="p-1.5">{fmtDate(c.deposit_date)}<div>{c.account_name}</div></td>}</><td className="p-1.5 whitespace-nowrap">{fmtDate(c.data_venda)}</td>
              <td className="p-1.5 whitespace-nowrap font-mono">
                {c.nsu ? <span className="inline-flex items-center gap-1">{c.nsu}<button type="button" onClick={() => copyId(c.nsu!)} title="Copiar código" aria-label="Copiar código" className="text-muted-foreground hover:text-foreground"><Copy className="h-3 w-3" /></button></span> : '—'}
              </td>
              <td className="p-1.5 font-mono"><span className="font-semibold">{cardFinal(c) ?? '—'}</span><div className="text-[10px] text-muted-foreground">{c.adquirente === 'Rede' ? 'Cartão' : 'Stone ID'}</div></td>
              <td className="p-1.5">{c.bandeira ?? '—'}</td><td className="p-1.5">{c.forma ?? '—'}</td><td className="p-1.5">{c.parcela ?? '—'}</td>
              <td className="p-1.5">{c.categoria ?? 'Venda'}</td>
              <td className="p-1.5 text-right tabular-nums">{c.bruto == null ? '—' : fmtBRL(c.bruto)}</td>
              <td className="p-1.5 text-right font-medium tabular-nums">{c.liquido == null ? '—' : fmtBRL(c.liquido)}</td>
              <td className="p-1.5">
                {!c.precisa_baixa ? <span>Ajuste (sem baixa)</span>
                  : done ? <span className="text-success" title={c.settled_at ? fmtDateTime(c.settled_at) : ''}>Baixado{c.settled_by_email ? ` por ${c.settled_by_email}` : ''}</span>
                  : c.status === 'justificado' ? <span className="text-info" title={c.note ?? ''}>{reasonName.get(c.reason_id ?? '') ?? 'Justificado'}{c.settled_by_email ? ` · ${c.settled_by_email}` : ''}{c.note && <div className="whitespace-normal">{c.note}</div>}</span>
                  : <span className="font-semibold text-warning">Em aberto</span>}
              </td>
              {onBaixar && <td className="p-1.5 whitespace-nowrap text-right">
                {c.precisa_baixa && !done && <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" disabled={busy} onClick={() => onBaixar(c.id)}>Baixei</Button>}
                {c.precisa_baixa && c.status === 'aberto' && <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => onJustificar?.(c.id)}>Justificar</Button>}
                {c.precisa_baixa && c.status !== 'aberto' && <Button size="sm" variant="ghost" className="h-6 px-1.5" title="Reabrir" aria-label="Reabrir cartão" disabled={busy} onClick={() => onReabrir?.(c.id)}><Undo2 className="h-3.5 w-3.5" /></Button>}
              </td>}
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}
