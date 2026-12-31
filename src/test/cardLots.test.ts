import { describe, it, expect } from 'vitest';
import { cardFinal, groupCardLots, type LotCard } from '@/lib/cardLots';
const row=(id:string,status:string,liquido:number):LotCard=>({id,status,liquido,group_id:'visa',deposit_date:'2026-12-28',account_name:'Stone',nsu:'12345678901234',adquirente:'Stone',lot_total:2000,lot_settled:400,lot_open:1600});
describe('lotes de cartões',()=>{
 it('R$ 2 mil, R$ 400 baixados: mostra só R$ 1600 pendentes',()=>{const [g]=groupCardLots([row('1','baixado',400),row('2','aberto',1600)]);expect(g.total).toBe(2000);expect(g.settled).toBe(400);expect(g.open).toBe(1600);expect(g.cards.map(c=>c.id)).toEqual(['2']);});
 it('justificado continua pendente com observação',()=>{const c={...row('1','justificado',1600),note:'Erro no Omni'};expect(groupCardLots([c])[0].cards[0].note).toBe('Erro no Omni');});
 it('lote todo baixado desaparece',()=>expect(groupCardLots([row('1','baixado',2000)])).toEqual([]));
 it('grupo de vários depósitos não repete cartões',()=>expect(groupCardLots([row('1','aberto',1600),row('1','aberto',1600)])[0].cards).toHaveLength(1));
 it('Stone mostra final do código, Rede mostra o final real',()=>{expect(cardFinal(row('1','aberto',100))).toBe('1234');expect(cardFinal({...row('2','aberto',100),adquirente:'Rede',final_cartao:'8254'})).toBe('8254');expect(cardFinal({...row('2','aberto',100),adquirente:'Rede'})).toBeNull();});
});
