import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { bankReadingIssue } from '../../supabase/functions/_shared/bankReadingGuard';
import { parseBRNumber, parseCSV, parseXLSX } from '@/lib/bankStatements/parsers';

const header = ['DOCUMENTO', 'STONECODE', 'DATA DA VENDA', 'DATA DE VENCIMENTO', 'BANDEIRA', 'PRODUTO', 'STONE ID', 'QTD DE PARCELAS', 'VALOR BRUTO', 'VALOR LÍQUIDO', 'DESCONTO DE MDR', 'ENTRADAS BRUTAS'];
describe('bank file reading controls', () => {
  it('preserves six-decimal Brazilian amounts, not millions', () => {
    expect(parseBRNumber('999,000000')).toBe(999);
    expect(parseBRNumber('296,000000')).toBe(296);
    expect(parseBRNumber('289,280800')).toBe(289.2808);
    expect(parseBRNumber('1.234,567890')).toBe(1234.56789);
  });
  it('refuses explicit Stone sales headers in CSV before parsing transactions', () => {
    expect(() => parseCSV(header.join(';') + '\n36.210.951/0001-32;546109109;14/11/2026;30/11/2026;Visa;Credito;123;1;999,000000;990,000000;-9,000000;999,000000')).toThrow(/relatório de vendas/);
  });
  it('refuses the same report in Excel', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header]), 'Dados');
    expect(() => parseXLSX(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }))).toThrow(/relatório de vendas/);
  });
  it('does not reject a Stone bank statement just because it mentions Stone', () => {
    expect(bankReadingIssue([['Data', 'Descrição', 'Valor', 'Saldo'], ['14/11/2026', 'Stone recebimento', '999,00', '999,00']])).toBeUndefined();
  });
  it('refuses the actual 999-million corruption at server validation', () => {
    expect(bankReadingIssue([], [{ data: '2026-11-14', valor: 999000000 }])).toMatch(/Lançamento 1/);
    expect(bankReadingIssue([], [{ valor: 100000000 }])).toBeUndefined();
    expect(bankReadingIssue([], [{ valor: 100000000.01 }])).toBeDefined();
    expect(bankReadingIssue([], [{ valor: Infinity }])).toBeDefined();
  });
  it('keeps authentic bank CSV amounts with six decimal places', () => {
    const result = parseCSV('Data;Descrição;Valor\n14/11/2026;Recebimento;999,000000\n15/11/2026;Tarifa;-9,500000');
    expect(result.transactions.map(t => [t.valor, t.tipo])).toEqual([[999, 'entrada'], [9.5, 'saida']]);
  });
});