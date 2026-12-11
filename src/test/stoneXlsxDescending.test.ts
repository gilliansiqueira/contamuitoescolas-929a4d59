// @vitest-environment node
import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { parseXLSX } from '@/lib/bankStatements/parsers';

function book(rows: (string | number)[][]) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'x');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

describe('planilha Stone em ordem decrescente', () => {
  it('mantém crédito como entrada e Pix de repasse como saída', () => {
    const r = parseXLSX(book([
      ['Data', 'Descrição', 'Valor', 'Saldo'],
      ['11/12/2026', 'Recebível cartão', 510.41, 632.07],
      ['11/12/2026', 'Recebível cartão', 121.66, 121.66],
      ['04/12/2026', 'Pix enviado', 3370.48, 0],
      ['04/12/2026', 'Recebível cartão', 569.21, 3370.48],
      ['04/12/2026', 'Recebível cartão', 2801.27, 2801.27],
      ['03/12/2026', 'Abertura', 0.01, 0],
    ]));
    const t = r.transactions.map(x => `${x.valor}:${x.tipo}`);
    expect(t.slice(0, 5)).toEqual(['510.41:entrada', '121.66:entrada', '3370.48:saida', '569.21:entrada', '2801.27:entrada']);
  });
});
