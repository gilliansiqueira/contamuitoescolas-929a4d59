import { describe, it, expect } from 'vitest';
import { categoriaKey, subcategoriaDe, SEM_SUBCATEGORIA } from './costCenterAnalytics';

const mapa = new Map([['materiais', 'Materiais'], ['mao de obra terceiros', 'Mão de obra'], ['outras despesas', 'Administrativo e impostos']]);

describe('subcategorias do centro de custo', () => {
  it('normaliza sufixos e códigos da categoria', () => {
    expect(categoriaKey('Mão de Obra Terceiros (R$ 4.800,00 + R$ 9.300,00)')).toBe('mao de obra terceiros');
    expect(categoriaKey('Materiais — 1/3 ABF Decor R$ 10.198,57')).toBe('materiais');
    expect(categoriaKey('Mão de Obra Terceiros; JEAN R$ 3.920,00')).toBe('mao de obra terceiros');
    expect(categoriaKey('4.11 Outras Despesas')).toBe('outras despesas');
  });
  it('agrupa pela categoria do lançamento', () => {
    expect(subcategoriaDe('FEKSA E CIA LTDA · Materiais', mapa)).toBe('Materiais');
    expect(subcategoriaDe('JOÃO · Mão de Obra Terceiros', mapa)).toBe('Mão de obra');
  });
  it('sem categoria ou categoria desconhecida vira Não classificado', () => {
    expect(subcategoriaDe('Pagamento avulso', mapa)).toBe(SEM_SUBCATEGORIA);
    expect(subcategoriaDe('X · Categoria nova', mapa)).toBe(SEM_SUBCATEGORIA);
  });
});
