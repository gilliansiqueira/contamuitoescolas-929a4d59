// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { findSupersededScheduled, type SavedRow, type FileRow } from '@/lib/bankStatements/scheduledReplacement';
import { sameBankEntryText } from '@/lib/bankStatements/parsers';

const saved = (id: string, data: string, tipo: string, valor: number, descricao: string, sentDay: string, extra: Partial<SavedRow> = {}): SavedRow =>
  ({ id, data, tipo, valor, descricao, sentDay, reconStatus: 'pendente', movementKind: 'normal', paired: false, ...extra });
const file = (data: string, tipo: string, valor: number, descricao: string, isNew = false): FileRow => ({ data, tipo, valor, descricao, isNew });

describe('agendado trocado pelo banco (Manaus Centro, dez/2026)', () => {
  const arquivo = [
    file('2026-12-09', 'saida', 8500, 'PIX ENVIADO DES: ROBERTO SANTORO 08/12'),
    file('2026-12-28', 'entrada', 287.84, 'TED-TRANSF ELET DISPON REMET.PAGAR.ME PAGAMENTOS', true),
    file('2026-12-28', 'saida', 2121.44, 'OPERACAO CAPITAL GIRO CONTR 016322975 PARC 032/042', true),
    file('2026-12-30', 'saida', 359, 'PAGTO ELETRON  COBRANCA', true),
  ];

  it('as duas parcelas agendadas de capital de giro dão lugar ao valor definitivo', () => {
    const rows = [
      saved('a', '2026-12-28', 'saida', 2116.06, 'OPERACAO CAPITAL GIRO', '2026-12-18'),
      saved('b', '2026-12-28', 'saida', 2117.14, 'OPERACAO CAPITAL GIRO', '2026-12-21'),
    ];
    const r = findSupersededScheduled(rows, arquivo, '2026-12-30');
    expect(r.replace.map(m => [m.oldId, m.newValor])).toEqual([['a', 2121.44], ['b', 2121.44]]);
    expect(r.missing).toEqual([]);
  });

  it('linha gravada em 08/12 que o banco passou para 09/12 vira aviso, não é trocada sozinha', () => {
    const rows = [saved('x', '2026-12-08', 'saida', 8500, 'PIX ENVIADO DES: ROBERTO SANTORO 08/12', '2026-12-09', { reconStatus: 'conciliado', movementKind: 'operacao' })];
    const r = findSupersededScheduled(rows, [file('2026-12-07', 'entrada', 10, 'x'), ...arquivo], '2026-12-30');
    expect(r.replace).toEqual([]);
    expect(r.missing.map(m => m.id)).toEqual(['x']);
  });

  it('linha que continua no extrato não é tocada, mesmo repetida', () => {
    const rows = [saved('p', '2026-12-09', 'saida', 8500, 'PIX ENVIADO', '2026-12-09')];
    expect(findSupersededScheduled(rows, arquivo, '2026-12-30')).toEqual({ replace: [], missing: [] });
    const dois = [...rows, saved('q', '2026-12-09', 'saida', 8500, 'PIX ENVIADO', '2026-12-10')];
    expect(findSupersededScheduled(dois, arquivo, '2026-12-30').missing.map(m => m.id)).toEqual(['q']);
  });

  it('dúvida não troca: já conciliada, valor muito diferente, duas candidatas ou dia do download', () => {
    const conc = [saved('a', '2026-12-28', 'saida', 2116.06, 'OPERACAO CAPITAL GIRO', '2026-12-18', { reconStatus: 'conciliado' })];
    expect(findSupersededScheduled(conc, arquivo, '2026-12-30').replace).toEqual([]);
    const longe = [saved('a', '2026-12-28', 'saida', 1500, 'OPERACAO CAPITAL GIRO', '2026-12-18')];
    expect(findSupersededScheduled(longe, arquivo, '2026-12-30').replace).toEqual([]);
    const duas = [...arquivo, file('2026-12-28', 'saida', 2120, 'OPERACAO CAPITAL GIRO CONTR 999 PARC 001/010', true)];
    expect(findSupersededScheduled([saved('a', '2026-12-28', 'saida', 2116.06, 'OPERACAO CAPITAL GIRO', '2026-12-18')], duas, '2026-12-30').replace).toEqual([]);
    // Agendado para o próprio dia do download: o extrato ainda está aberto.
    expect(findSupersededScheduled([saved('h', '2026-12-30', 'saida', 400, 'PAGTO ELETRON COBRANCA', '2026-12-21')], arquivo, '2026-12-30')).toEqual({ replace: [], missing: [] });
    // Antes do primeiro dia do arquivo: fora do que ele cobre.
    expect(findSupersededScheduled([saved('v', '2026-12-01', 'saida', 400, 'X', '2026-11-20')], arquivo, '2026-12-30')).toEqual({ replace: [], missing: [] });
  });

  it('"Provisão gasto cartão" e "Gastos cartão de crédito" do Bradesco são o mesmo lançamento', () => {
    expect(sameBankEntryText('PROVISAO GASTO CART CRED', 'GASTOS CARTAO DE CREDITO')).toBe(true);
    expect(sameBankEntryText('GASTOS CARTAO DE CREDITO', 'PAGTO ELETRON  COBRANCA')).toBe(false);
  });
});
