import { describe, expect, it } from 'vitest';
import { isBBImageText, parseBBImageText } from '@/lib/bankStatements/parsers';

// Texto reconhecido (OCR) de dois extratos do BB impressos pela tela (Bairro Alto, 30/12/2026), com as falhas reais de leitura.
const HEAD = `30/12/2026, 15:39 Banco do Brasil
Extrato conta corrente 30/12/2026 15:38:56
Cliente - Conta atual
Agência 1265-3
Lançamentos
balancete movimento 9: origem ote istórico ocumento alor aldo`;
const NOV = `${HEAD}
21/10/2026 0000 00000 — OOO Saldo Anterior 0,00 C
10/11/2026 0000 13113 435 Tarifa Pacote de Serviços 823.141.102.621.402 93,10 D
Cobrança referente 10/11/2026
10/11/2026 0000 00000 798 BB Rende Fácil 9.903 93,10C  000C
Rende Facil
19/11/2026 0000 14397 821] Pix - Recebido 190.202.212.033.561 7.500,00 C
19/11 02:02 30653074000198 AMEC - SERV
19/11/2026 0000 13128 500 BBGIROFGO PRONAMPE 126.505.503.000.591 5.849,94 D
19/11/2026 0000 00000  351BBRende Fácil 9.903 1.650,06 D 0,00 C
Rende Facil
30/11/2026 0000 00000 999SALDO 0,00 C
*** A CONTA NÃO FOI MOVIMENTADA ***
Transação efetuada com sucesso por: JEOO05132 FULANO.`;
const DEZ = `${HEAD}
19/11/2026 0000 00000 — OOO Saldo Anterior 0,00 C
10/12/2026 0000 13113 435 Tarifa Pacote de Serviços 843.441.100.928.169 93,10 D
Cobrança referente 10/12/2026
10/12/2026 0000 00000 798 BB Rende Fácil 9.903 93,10 C 0,00 E
Rende Facil
18/12/2026 0000 14397 821] Pix - Recebido 180.136.060.820.841 7.500,00 C
18/12 01:36 30653074000198 AMEC - SERV
18/12/2026 0000 00000 351BBRende Fácil 9.903 7.500,00 D 0,00 C
Rende Facil
21/12/2026 0000 13128 500 BBGIROFGO PRONAMPE 126.505.503.000.612 5.723,62 D
21/12/2026 0000 00000 798 BBRende Fácil 9.903 5.723,62 C 0,00 C
Rende Facil
30/12/2026 0000 00000 999SALDO 0,00 C
Invest. Resgate Autom. 9.132,80 C
Saldo 9.132,80 C
Saldo de fundos de investimento
BB RENDE FACIL 9.133,24
*** A CONTA NÃO FOI MOVIMENTADA ***`;

describe('PDF do Banco do Brasil somente-imagem', () => {
  it('novembro: 5 lançamentos, sentidos pelo C/D e saldos fechando', () => {
    const r = parseBBImageText(NOV);
    expect(r.transactions.map(t => [t.data, t.tipo, t.valor])).toEqual([
      ['2026-11-10', 'saida', 93.1], ['2026-11-10', 'entrada', 93.1], ['2026-11-19', 'entrada', 7500],
      ['2026-11-19', 'saida', 5849.94], ['2026-11-19', 'saida', 1650.06],
    ]);
    expect(r.transactions.map(t => t.descricao)).toEqual(['435 Tarifa Pacote de Serviços', '798 BB Rende Fácil - Rende Facil', '821 Pix - Recebido - AMEC - SERV', '500 BB GIROFGO PRONAMPE', '351 BB Rende Fácil - Rende Facil']);
    expect(r.saldoFinalInformado).toBe(0);
    expect(r.periodoFim).toBe('2026-11-30');
    expect(r.bloqueiaImportacao).toBe(false);
  });
  it('dezembro: 6 lançamentos, saldo R$ 0,00 e aplicação de R$ 9.133,24', () => {
    const r = parseBBImageText(DEZ);
    expect(r.transactions).toHaveLength(6);
    expect(r.saldoFinalInformado).toBe(0);
    expect(r.saldoComAplicacaoInformado).toBe(9133.24);
    expect(r.bloqueiaImportacao).toBe(false);
  });
  it('dígito trocado na leitura: não fecha com o saldo impresso e bloqueia', () => {
    const r = parseBBImageText(DEZ.replace('7.500,00 D 0,00 C', '7.300,00 D 0,00 C'));
    expect(r.bloqueiaImportacao).toBe(true);
    expect(r.avisos.join(' ')).toMatch(/saldo impresso/);
  });
  it('sem saldo final legível nada é importado; outro banco não é reconhecido', () => {
    expect(() => parseBBImageText(DEZ.replace('999SALDO 0,00 C', '999SALDO'))).toThrow(/Nada foi importado/);
    expect(isBBImageText('Itaú extrato conta corrente lançamentos saldo anterior')).toBe(false);
  });
});
