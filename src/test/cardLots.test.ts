import { describe, it, expect } from 'vitest';
import { countPendingUnits, pendingUnitsValue, cardAvailabilityMessage, cardFinal, groupCardLots, type LotCard } from '@/lib/cardLots';
const row=(id:string,status:string,liquido:number):LotCard=>({id,status,liquido,group_id:'visa',deposit_date:'2026-12-28',account_name:'Stone',nsu:'12345678901234',adquirente:'Stone',lot_total:2000,lot_settled:400,lot_open:1600});
describe('lotes de cartões',()=>{
 it('R$ 2 mil, R$ 400 baixados: mostra só R$ 1600 pendentes',()=>{const [g]=groupCardLots([row('1','baixado',400),row('2','aberto',1600)]);expect(g.total).toBe(2000);expect(g.settled).toBe(400);expect(g.open).toBe(1600);expect(g.cards.map(c=>c.id)).toEqual(['2']);});
 it('justificado continua pendente com observação',()=>{const c={...row('1','justificado',1600),note:'Erro no Omni'};expect(groupCardLots([c])[0].cards[0].note).toBe('Erro no Omni');});
 it('lote todo baixado desaparece',()=>expect(groupCardLots([row('1','baixado',2000)])).toEqual([]));
 it('grupo de vários depósitos não repete cartões',()=>expect(groupCardLots([row('1','aberto',1600),row('1','aberto',1600)])[0].cards).toHaveLength(1));
 it('Stone mostra final do código, Rede mostra o final real',()=>{expect(cardFinal(row('1','aberto',100))).toBe('1234');expect(cardFinal({...row('2','aberto',100),adquirente:'Rede',final_cartao:'8254'})).toBe('8254');expect(cardFinal({...row('2','aberto',100),adquirente:'Rede'})).toBeNull();});
});

describe('unidades de pendência',()=>{
 const c=(id:string,value:number,group='visa')=>({school_id:'school',transaction_id:'deposit',group_id:group,card_row_id:id,valor:value});
 it('R$ 2000 menos R$ 400 baixados: 1 pendência de R$ 1600',()=>{const cards=[c('1',600),c('2',1000)];expect(countPendingUnits(cards)).toBe(1);expect(pendingUnitsValue(cards)).toBe(1600);});
 it('depósitos do mesmo lote não repetem cartões nem valor',()=>{const cards=[c('1',1600),{...c('1',1600),transaction_id:'other'}];expect(countPendingUnits(cards)).toBe(1);expect(pendingUnitsValue(cards)).toBe(1600);});
 it('lotes e lançamentos comuns contam separadamente',()=>expect(countPendingUnits([c('1',10),c('2',20,'master'),{school_id:'school',transaction_id:'pix',valor:30}])).toBe(3));
 it('empresas diferentes não se misturam e filtros contam apenas o lote visível',()=>{expect(countPendingUnits([c('1',10),{...c('2',20),school_id:'other'}])).toBe(2);expect(countPendingUnits([c('1',10)])).toBe(1);});
 it('totalmente baixado não gera unidade de pendência',()=>expect(countPendingUnits([])).toBe(0));
 it('planilha Aberto não é convertida em pagamento',()=>expect(cardAvailabilityMessage({sheet_rows:10,eligible_rows:0,linked_rows:0,open_status_rows:10,unsupported_rows:0})).toContain('não conferem com depósitos'));
 it('explica ligação incompleta e outras maquininhas',()=>{expect(cardAvailabilityMessage({sheet_rows:10,eligible_rows:10,linked_rows:2,open_status_rows:0,unsupported_rows:0})).toContain('sem ligação segura');expect(cardAvailabilityMessage({sheet_rows:10,eligible_rows:0,linked_rows:0,open_status_rows:0,unsupported_rows:10})).toContain('outra maquininha');});
});
