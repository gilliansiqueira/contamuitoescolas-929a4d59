import { describe, it, expect } from 'vitest';
import { parsePdfLines } from '@/lib/bankStatements/parsers';

describe('PDF Sicoob', () => {
  it('importa efetivados (data sem ano) e futuros como previstos', () => {
    const r = parsePdfLines([
      'SICOOB Extrato Período: 01/09/2026 a 25/09/2026',
      '01/09 PIX RECEBIDO - OUTRA IF 500,00C',
      '02/09 DÉB. CONV. SEGUROS 72,20D',
      'LANÇAMENTOS FUTUROS',
      '13/10/2026 DÉB.CONV.TELECOMUN. 143,93',
    ]);
    const efet = r.transactions.filter(t => !t.futuro);
    const fut = r.transactions.filter(t => t.futuro);
    expect(efet).toHaveLength(2);
    expect(efet[0]).toMatchObject({ data: '2026-09-01', tipo: 'entrada', valor: 500 });
    expect(efet[1]).toMatchObject({ data: '2026-09-02', tipo: 'saida' });
    expect(fut).toHaveLength(1);
    expect(fut[0].tipo).toBe('saida');
  });
});

import piraquaraLines from './fixtures/sicoobPiraquara.json';
import { parsePdfLines as parsePira } from '@/lib/bankStatements/parsers';
import { it as itPira, expect as expectPira } from 'vitest';
itPira('Sicoob Piraquara: junta valor/marcador quebrados e fecha no saldo do extrato', () => {
  const r = parsePira(piraquaraLines as string[]);
  const efet = r.transactions.filter(t => !t.futuro);
  const mov = efet.reduce((a, t) => a + (t.tipo === 'entrada' ? t.valor : -t.valor), 0);
  expectPira(Math.round((72577 + mov) * 100) / 100).toBe(20375.72);
  expectPira(r.saldoFinalInformado).toBe(20375.72);
  expectPira(efet.find(t => t.valor === 2065.49)?.tipo).toBe('saida');
  expectPira(efet.find(t => t.valor === 1297.6)?.tipo).toBe('saida');
  expectPira(r.avisos?.some(a => a.includes('não fecha'))).toBeFalsy();
});

import goLines from './fixtures/sicoobGo2610.json';
itPira('Sicoob Go Company: lê saldo em conta e RDC automático como aplicado', () => {
  const r = parsePira(goLines as string[]);
  expectPira(r.saldoFinalInformado).toBe(628.5);
  expectPira(r.saldoComAplicacaoInformado).toBe(27985.26);
  expectPira(r.periodoFim).toBe('2026-10-26');
});

import goNeg from './fixtures/sicoobGo2910.json';
itPira('Sicoob Go Company 29/10: saldo com D na linha de baixo é negativo', () => {
  const r = parsePira(goNeg as string[]);
  expectPira(r.saldoFinalInformado).toBe(-2412);
  expectPira(r.saldoComAplicacaoInformado).toBe(23573.26);
  expectPira(r.transactions.filter(t => !t.futuro)).toHaveLength(5);
  expectPira(r.avisos?.some(a => a.includes('não fecha'))).toBeFalsy();
});

import praiaLines from './fixtures/sicoobPraiaDez.json';
import { sameBankEntryText } from '@/lib/bankStatements/parsers';
import { sicoobDescriptionUpdates } from '@/lib/bankStatements/sicoobDescription';
it('Sicoob Praia: preserva 69 linhas, saldo e nomes, excluindo documento e resumo', () => {
  const r = parsePdfLines(praiaLines);
  expect(r.transactions).toHaveLength(69);
  expect(r.saldoFinalInformado).toBe(18443.15);
  expect(Math.round((17548.54 + r.transactions.reduce((s,t)=>s+(t.tipo==='entrada'?t.valor:-t.valor),0))*100)/100).toBe(18443.15);
  expect(r.transactions.find(t => t.data==='2026-12-30' && t.valor===7000)?.descricao).toBe('PIX EMIT.OUTRA IF - Roberto Santoro');
  expect(r.transactions.find(t => t.data==='2026-12-30' && t.valor===1750)?.descricao).toBe('DÉB.TIT.COMPE.EFETI - Conta muito');
  expect(r.transactions.find(t => t.data==='2026-12-30' && t.valor===390.5)?.descricao).toBe('CR CMP MSTD - Stone Pagament_Cred._Mastercard');
  expect(r.transactions.every(t => !/DOC\.:|\*\*\*|SALDO EM CONTA|RESUMO/.test(t.descricao))).toBe(true);
});
it('reconhece o texto antigo sem misturar pessoas diferentes no mesmo PIX',()=>{
  expect(sameBankEntryText('PIX EMIT.OUTRA IF','PIX EMIT.OUTRA IF - Roberto Santoro')).toBe(true);
  expect(sameBankEntryText('PIX EMIT.OUTRA IF - Roberto Santoro','PIX EMIT.OUTRA IF - Maria Silva')).toBe(false);
  expect(sameBankEntryText('CR CMP MSTD - Stone Mastercard','CR CMP MSTD - Outra adquirente')).toBe(false);
});
it('completa somente correspondência única e nunca substitui edição manual',()=>{
  const t={data:'2026-12-30',tipo:'saida',valor:7000,descricao:'PIX EMIT.OUTRA IF - Roberto Santoro'};
  const old={...t,id:'1',descricao:'PIX EMIT.OUTRA IF',descricao_editada:null};
  expect(sicoobDescriptionUpdates([t],[old])).toEqual([{id:'1',original:old.descricao,descricao:t.descricao}]);
  expect(sicoobDescriptionUpdates([t],[{...old,descricao_editada:'Sócio'}])).toEqual([]);
  expect(sicoobDescriptionUpdates([t],[old,{...old,id:'2'}])).toEqual([]);
  expect(sicoobDescriptionUpdates([t,{...t,descricao:'PIX EMIT.OUTRA IF - Maria Silva'}],[old])).toEqual([]);
  expect(sicoobDescriptionUpdates([t],[{...old,descricao:t.descricao}])).toEqual([]);
});
it('não leva o nome para o próximo lançamento nem muda outro banco',()=>{
  const lines=['SICOOB 30/12/2026','30/12 PIX EMIT.OUTRA IF 7.000,00D','Pix enviado','Roberto Santoro','DOC.: Pix','30/12 DEB PACOTE SERVIÇOS 69,85D','30/12 SALDO DO DIA 100,00C','RESUMO','Texto do rodapé'];
  expect(parsePdfLines(lines).transactions.map(t=>t.descricao)).toEqual(['PIX EMIT.OUTRA IF - Roberto Santoro','DEB PACOTE SERVIÇOS']);
  expect(parsePdfLines(lines.map(l=>l.replace('SICOOB','OUTRO BANCO'))).transactions[0].descricao).toBe('PIX EMIT.OUTRA IF');
});
