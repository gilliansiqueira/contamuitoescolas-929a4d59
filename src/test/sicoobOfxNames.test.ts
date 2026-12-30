import { describe, expect, it } from 'vitest';
import { parseOFX, sameBankEntryText } from '@/lib/bankStatements/parsers';
import { sicoobDescriptionUpdates, sicoobOfxName } from '@/lib/bankStatements/sicoobDescription';

const trn = (memo: string, name: string | null, amt: string, fit: string) => `<STMTTRN><TRNTYPE>X</TRNTYPE><DTPOSTED>20261015120000[-3:BRT]</DTPOSTED><TRNAMT>${amt}</TRNAMT><FITID>${fit}</FITID><MEMO>${memo}</MEMO>${name ? `<NAME>${name}</NAME>` : ''}</STMTTRN>`;
const ofx = (bank: string) => `<OFX><BANKACCTFROM><BANKID>${bank}</BANKID></BANKACCTFROM><BANKTRANLIST>
${trn('PIX RECEBIDO - OUTRA IF', 'Recebimento Pix CASA DE BOLOS 19', '100.00', '1')}
${trn('PIX EMITIDO OUTRA IF', 'Pagamento Pix ***.876.531-**', '-50.00', '2')}
${trn('TRANSF.REALIZADA PIX SICOOB', 'FAV.: WALLACE LOUREIRO COLODETTI', '-70.00', '3')}
${trn('CR COMPRAS VISA', 'Stone Pagament_Cred._Visa', '30.00', '4')}
${trn('TARIFA COBRANÇA', null, '-2.00', '5')}
</BANKTRANLIST></OFX>`;

describe('OFX do Sicoob: nome do favorecido', () => {
  it('junta o nome à operação; documento mascarado não é nome', () => {
    expect(parseOFX(ofx('756')).transactions.map(t => t.descricao)).toEqual([
      'PIX RECEBIDO - OUTRA IF - CASA DE BOLOS 19', 'PIX EMITIDO OUTRA IF', 'TRANSF.REALIZADA PIX SICOOB - WALLACE LOUREIRO COLODETTI', 'CR COMPRAS VISA - Stone Pagament_Cred._Visa', 'TARIFA COBRANÇA',
    ]);
    expect(sicoobOfxName('CPF: 081.907.677-55 ENVELOPE: 07')).toBeNull();
  });
  it('outros bancos continuam só com o MEMO', () => {
    expect(parseOFX(ofx('341')).transactions[0].descricao).toBe('PIX RECEBIDO - OUTRA IF');
  });
  it('reenvio reconhece o lançamento antigo sem nome, em PDF ou OFX, e não mistura pessoas', () => {
    expect(sameBankEntryText('PIX RECEBIDO - OUTRA IF', 'PIX RECEBIDO - OUTRA IF - CASA DE BOLOS 19')).toBe(true);
    expect(sameBankEntryText('PIX RECEB.OUTRA IF', 'PIX RECEBIDO - OUTRA IF - CASA DE BOLOS 19')).toBe(true);
    expect(sameBankEntryText('PIX EMIT.OUTRA IF - Roberto Santoro', 'PIX EMITIDO OUTRA IF - Roberto Santor')).toBe(true);
    expect(sameBankEntryText('PIX EMITIDO OUTRA IF - Maria Souza', 'PIX EMITIDO OUTRA IF - Roberto Santoro')).toBe(false);
  });
  it('completa só o que ganha nome e nunca sobre edição da equipe', () => {
    const source = [
      { data: '2026-10-15', tipo: 'entrada', valor: 100, descricao: 'PIX RECEBIDO - OUTRA IF - CASA DE BOLOS 19' },
      { data: '2026-10-15', tipo: 'saida', valor: 50, descricao: 'PIX EMITIDO OUTRA IF' },
      { data: '2026-10-15', tipo: 'entrada', valor: 30, descricao: 'CR COMPRAS VISA - Stone Pagament_Cred._Visa' },
    ];
    const stored = [
      { id: 'a', data: '2026-10-15', tipo: 'entrada', valor: 100, descricao: 'PIX RECEBIDO - OUTRA IF', descricao_editada: null },
      { id: 'b', data: '2026-10-15', tipo: 'saida', valor: 50, descricao: 'PIX EMIT.OUTRA IF', descricao_editada: null },
      { id: 'c', data: '2026-10-15', tipo: 'entrada', valor: 30, descricao: 'CR CMP VISA', descricao_editada: 'Cartão Visa' },
    ];
    expect(sicoobDescriptionUpdates(source, stored)).toEqual([{ id: 'a', original: 'PIX RECEBIDO - OUTRA IF', descricao: 'PIX RECEBIDO - OUTRA IF - CASA DE BOLOS 19' }]);
  });
});
