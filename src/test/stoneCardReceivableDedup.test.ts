// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { sameBankEntryText } from '@/lib/bankStatements/parsers';

describe('Stone: recebível em planilha × OFX', () => {
  it('reconhece como o mesmo lançamento', () => {
    expect(sameBankEntryText('Recebível de Cartão — R.C. LEAL ENSINO DE IDIOMAS LTDA', 'Recebimento vendas - Visa | Crédito')).toBe(true);
  });
  it('não junta recebível com Pix', () => {
    expect(sameBankEntryText('Recebível de Cartão — R.C. LEAL', 'Pix enviado - Fulano')).toBe(false);
  });
});
