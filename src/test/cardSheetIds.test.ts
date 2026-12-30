import { describe, it, expect } from 'vitest';
import { parseCardSheet, isScientificId } from '@/lib/cardSheetParse';
import { buildCardSheetWorkbook, buildCardSheetFromObjects } from '@/lib/cardSheetExport';

describe('Stone ID nas planilhas de cartão', () => {
  it('reconhece o ID abreviado pelo Excel', () => {
    expect(isScientificId('4,14627E+13')).toBe(true);
    expect(isScientificId('29763997308072')).toBe(false);
  });
  it('bloqueia linhas com ID abreviado e guarda IDs inteiros como texto', () => {
    const rows = [['DATA DA VENDA', 'VALOR BRUTO', 'VALOR LÍQUIDO', 'STONE ID'],
      ['01/11/2026', '10,00', '9,50', 29763997308072], ['01/11/2026', '10,00', '9,50', '4,14627E+13']];
    const res = parseCardSheet(rows, 0, { data_venda: 0, bruto: 1, liquido: 2, nsu: 3 }, 'venda');
    expect(res.sciLines).toEqual([3]);
    expect(res.rows[0].nsu).toBe('29763997308072');
    expect(res.rows[0].raw['STONE ID']).toBe('29763997308072');
  });
  it('exporta Stone ID de 14 dígitos como texto e com largura aberta na planilha .xlsx', () => {
    const wb = buildCardSheetWorkbook(
      ['DATA DA VENDA', 'STONE ID', 'VALOR LÍQUIDO'],
      [['30/12/2026', 43562087521322, 199.9], ['30/12/2026', '26262081693883', 89.5]],
    );
    const ws = wb.Sheets['Planilha'];
    expect(ws['B2']).toEqual({ t: 's', v: '43562087521322' });
    expect(ws['B3']).toEqual({ t: 's', v: '26262081693883' });
    expect((ws['!cols']?.[1]?.wch ?? 0)).toBeGreaterThanOrEqual(20);
  });
  it('exporta Lista pra escola mantendo Stone ID como texto sem notação científica', () => {
    const wb = buildCardSheetFromObjects([
      { Data: '30/12/2026', Valor: 100, Nome: 'não encontrado', 'Stone ID': '43562087521322', Final: '1322' },
    ], 'Cartões');
    const ws = wb.Sheets['Cartões'];
    expect(ws['D2']).toEqual({ t: 's', v: '43562087521322' });
    expect((ws['!cols']?.[3]?.wch ?? 0)).toBeGreaterThanOrEqual(20);
  });
});
