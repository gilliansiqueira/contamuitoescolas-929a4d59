// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { parseCaixaImageText } from '@/lib/bankStatements/parsers';

// Texto real da leitura visual (tesseract) do extrato Caixa de Pinheirinho, nov/2026 — note o "Dº".
const OCR = `Extrato por período
Período dos lançamentos 01/11/2026 até 30/11/2026
SALDO ANTERIOR R$ 450,53 C
30/11/2026 - 00:00:00 000000 SALDO DIA 0,00 C 320,52 C
30/11/2026 - 13:33:54 301333 CRED PIX CHAVE R C Leal Ensino de **887.546/0*** 10.288,81 C 320,52C
30/11/2026 - 00:45:44 000000 DEBITO PRESTACAO HAB 10.288,81 Dº 9.968,29 D
27/11/2026 - 00:00:00 000000 SALDO DIA 0,00 C 320,52 C
27/11/2026 - 02:08:30 444055 LUZ Copel Distribuicao **368.898/0*** 105,65 D 320,52 C
25/11/2026 - 00:00:00 000000 SALDO DIA 0,00 C 426,17 C
25/11/2026 - 05:31:08 202610 MENSALIDADE CESTA SERVICO 75,00 D 426,17 C
16/11/2026 - 00:00:00 000000 SALDO DIA 0,00 C 501,17 C
15/11/2026 - 07:46:45 150746 CRED PIX CHAVE R C Leal Ensino de **887.546/0*** 1.000,00 C 501,17 C
10/11/2026 - 00:00:00 000000 SALDO DIA 0,00 C 498,83 D
10/11/2026 - 05:11:31 329493 SEGURADORA Caixa Vida E Previ **730.204/0*** 358,31 D 498,83 D
10/11/2026 - 05:11:31 329493 SEGURADORA Caixa Vida E Previ **730.204/0*** 340,34 D 140,52 D
10/11/2026 - 05:11:31 056614 SEGURADORA Caixa Seguradora **020.354/0*** 250,71 D 199,82 C
Alô CAIXA: 4004 0104`;

describe('PDF imagem da Caixa (Pinheirinho)', () => {
  it('aceita sinal colado no D/C e fecha com os saldos impressos', () => {
    const r = parseCaixaImageText(OCR);
    expect(r.transactions).toHaveLength(8);
    expect(r.bloqueiaImportacao).toBe(false);
    expect(r.saldoFinalInformado).toBe(320.52);
    expect(r.transactions.find(t => t.descricao.startsWith('DEBITO'))).toMatchObject({ valor: 10288.81, tipo: 'saida' });
  });
  it('continua bloqueando quando falta uma linha', () => {
    const r = parseCaixaImageText(OCR.replace(/.*DEBITO PRESTACAO.*\n/, ''));
    expect(r.bloqueiaImportacao).toBe(true);
  });
});
