import { describe, expect, it } from 'vitest';
import { sameBankEntryText } from '@/lib/bankStatements/parsers';

describe('BB: planilha sem contraparte sobreposta ao OFX', () => {
  it.each([
    ['Pix - Enviado', 'PIX - ENVIADO - 03/12 16:30 GROW IDIOMAS LTDA'],
    ['Pagamento de Boleto', 'PAGAMENTO DE BOLETO - INFLUX HOLDING E FRANQUIAS LTD'],
    ['TED-Crédito em Conta', 'TED TRANSF.ELETR.DISPONÍV - 197 0000 18727053000174 PAGAR.ME PAGAM'],
  ])('reconhece %s sem nome como a mesma operação detalhada', (generic, detailed) => {
    expect(sameBankEntryText(generic, detailed)).toBe(true);
    expect(sameBankEntryText(detailed, generic)).toBe(true);
  });
  it('preserva dois pagamentos iguais no mesmo dia com consumo um para um', () => {
    const pool = ['PIX - ENVIADO - 03/12 16:30 GROW IDIOMAS LTDA'];
    const incoming = ['Pix - Enviado', 'Pix - Enviado'];
    const newRows = incoming.filter(text => {
      const match = pool.findIndex(old => sameBankEntryText(old, text));
      if (match < 0) return true;
      pool.splice(match, 1);
      return false;
    });
    expect(newRows).toEqual(['Pix - Enviado']);
    expect(pool).toEqual([]);
  });
  it('não une contrapartes identificadas diferentes', () => {
    expect(sameBankEntryText('PIX - ENVIADO - GROW IDIOMAS', 'PIX - ENVIADO - ICH ADMINISTRACAO')).toBe(false);
  });
  it('não une operações diferentes nem texto vazio', () => {
    expect(sameBankEntryText('Pix - Enviado', 'PAGAMENTO DE BOLETO - GROW IDIOMAS')).toBe(false);
    expect(sameBankEntryText('', 'PIX - ENVIADO - GROW IDIOMAS')).toBe(false);
  });
});