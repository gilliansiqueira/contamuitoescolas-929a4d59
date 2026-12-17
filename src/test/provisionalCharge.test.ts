// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { findProvisionalCharges, isBbCharge, isBbChargeFee, type ChargeRow } from '@/lib/bankStatements/provisionalCharge';

const row = (id: string, data: string, tipo: string, valor: number, descricao: string, importId: string, periodoFim: string): ChargeRow =>
  ({ id, data, tipo, valor, descricao, importId, periodoFim });
const FEE = 'DÉBITO SERVIÇO COBRANÇA - TAR. AGRUPADAS - OCORRENCIA 10/12/2026';
const base = (oldFim = '2026-12-11', newValor = 1472.45) => [
  row('old', '2026-12-11', 'entrada', 1465.04, 'COBRANÇA', 'f4', oldFim),
  row('new', '2026-12-11', 'entrada', newValor, 'COBRANÇA', 'f5', '2026-12-14'),
  row('fee', '2026-12-11', 'saida', 7.41, FEE, 'f5', '2026-12-14'),
];

describe('cobrança do BB que muda de valor no dia seguinte', () => {
  it('reconhece os textos do OFX e do PDF e ignora outras tarifas', () => {
    expect(isBbCharge('COBRANÇA')).toBe(true);
    expect(isBbCharge('Cobrança 113311000011703')).toBe(true);
    expect(isBbCharge('TARIFA PACOTE DE SERVIÇOS - COBRANÇA REFERENTE 10/12/2026')).toBe(false);
    expect(isBbChargeFee('Débito Serviço Cobrança 1365214017019')).toBe(true);
    expect(isBbChargeFee('TARIFA PIX ENVIADO - TAR. AGRUPADAS')).toBe(false);
  });

  it('11/12: R$ 1.465,04 vira R$ 1.472,45 com tarifa de R$ 7,41 — a provisória é substituída', () => {
    expect(findProvisionalCharges(base(), { importId: 'f5', charges: [{ data: '2026-12-11', valor: 1472.45 }] }))
      .toEqual([{ oldId: 'old', newId: 'new', data: '2026-12-11', oldValor: 1465.04, newValor: 1472.45, tarifa: 7.41 }]);
  });

  it('15/12 com duas tarifas (12,30 e 2,47): casa pela de 2,47', () => {
    const rows = [
      row('old', '2026-12-15', 'entrada', 504.47, 'COBRANÇA', 'f6', '2026-12-15'),
      row('new', '2026-12-15', 'entrada', 506.94, 'COBRANÇA', 'f7', '2026-12-16'),
      row('a', '2026-12-15', 'saida', 12.3, FEE, 'f7', '2026-12-16'),
      row('b', '2026-12-15', 'saida', 2.47, FEE, 'f7', '2026-12-16'),
    ];
    expect(findProvisionalCharges(rows).map(m => [m.oldId, m.newId, m.tarifa])).toEqual([['old', 'new', 2.47]]);
  });

  it('24/11: tarifa veio num extrato intermediário e a definitiva em outro — ainda é o mesmo recebimento', () => {
    const rows = [
      row('old', '2026-11-24', 'entrada', 569.82, 'COBRANÇA', 'f22', '2026-11-24'),
      row('a', '2026-11-24', 'saida', 2.47, FEE, 'f23', '2026-11-25'),
      row('b', '2026-11-24', 'saida', 3.22, FEE, 'f23', '2026-11-25'),
      row('new', '2026-11-24', 'entrada', 572.29, 'COBRANÇA', 'f24', '2026-11-27'),
    ];
    expect(findProvisionalCharges(rows).map(m => m.oldId)).toEqual(['old']);
  });

  it('08/12: cobrança de R$ 2.081,10 sem par permanece', () => {
    const rows = [
      row('c', '2026-12-08', 'entrada', 2081.1, 'COBRANÇA', 'f2', '2026-12-09'),
      row('fee', '2026-12-08', 'saida', 9.88, FEE, 'f2', '2026-12-09'),
    ];
    expect(findProvisionalCharges(rows)).toEqual([]);
  });

  it('não substitui quando a diferença não é uma tarifa de cobrança do dia', () => {
    expect(findProvisionalCharges(base('2026-12-11', 1480))).toEqual([]);
  });

  it('não substitui quando a linha antiga veio de um extrato que já cobria dias seguintes', () => {
    expect(findProvisionalCharges(base('2026-12-12'))).toEqual([]);
  });

  it('não substitui quando o extrato novo ainda traz o valor antigo (são dois recebimentos)', () => {
    const charges = [{ data: '2026-12-11', valor: 1465.04 }, { data: '2026-12-11', valor: 1472.45 }];
    expect(findProvisionalCharges(base(), { importId: 'f5', charges })).toEqual([]);
  });

  it('duas combinações possíveis no mesmo dia = dúvida, nada é substituído', () => {
    const rows = [
      row('o1', '2026-12-11', 'entrada', 500, 'COBRANÇA', 'f4', '2026-12-11'),
      row('n1', '2026-12-11', 'entrada', 502.47, 'COBRANÇA', 'f5', '2026-12-14'),
      row('n2', '2026-12-11', 'entrada', 502.47, 'COBRANÇA', 'f6', '2026-12-15'),
      row('fee', '2026-12-11', 'saida', 2.47, FEE, 'f5', '2026-12-14'),
    ];
    expect(findProvisionalCharges(rows)).toEqual([]);
  });
});
