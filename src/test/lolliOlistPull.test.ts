// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { pedidoToRows, pedidosParaLer, situacaoLabel } from '../../supabase/functions/lolli-olist-pull/map';

const pedido = {
  id: 99, numeroPedido: 42394, data: '2026-12-01', situacao: 3, valorDesconto: 10, valorFrete: 20, valorTotalPedido: 110,
  cliente: { nome: 'Ana' }, ecommerce: { nome: 'Nuvemshop' },
  pagamento: { formaPagamento: { nome: 'PIX CNPJ - banco inter' } },
  itens: [
    { produto: { sku: 'A1', descricao: 'Vestido' }, quantidade: 1, valorUnitario: 60 },
    { produto: { sku: 'B2', descricao: 'Saia' }, quantidade: 2, valorUnitario: 20 },
  ],
};

describe('Lolli — pedido do Tiny em linhas de venda', () => {
  it('gera uma linha por SKU com desconto e frete rateados pelo valor', () => {
    const { rows } = pedidoToRows(pedido, () => undefined);
    expect(rows.map(r => r.sku)).toEqual(['A1', 'B2']);
    expect(rows[0].desconto).toBeCloseTo(6); expect(rows[1].desconto).toBeCloseTo(4);
    expect(rows[0].frete_cobrado).toBeCloseTo(12);
    expect(rows.reduce((a, r) => a + r.valor_liquido, 0)).toBeCloseTo(90);
    expect(rows[0].status).toBe('Aprovado');
    expect(rows[0].forma_pagamento).toBe('PIX (Inter)');
    expect(rows[0].canal).toBe('Nuvemshop');
  });
  it('usa o preço de lista para achar o desconto do item', () => {
    const { rows } = pedidoToRows(pedido, sku => (sku === 'A1' ? 80 : undefined));
    expect(rows[0].valor_bruto).toBeCloseTo(80);
    expect(rows[0].desconto).toBeCloseTo(26);
  });
  it('ignora pedidos antes de maio/2026 e sem itens', () => {
    expect(pedidoToRows({ ...pedido, data: '2026-04-30' }, () => undefined).motivo).toBe('antes_do_cutoff');
    expect(pedidoToRows({ ...pedido, itens: [] }, () => undefined).motivo).toBe('sem_itens');
  });
  it('lê só pedidos novos ou com situação mudada, pulando os ignorados', () => {
    const listados = new Map([['1', 'Aprovado'], ['2', 'Cancelado'], ['3', 'Enviado'], ['4', 'Aprovado']]);
    const gravados = new Map([['2', 'Aprovado'], ['3', 'Enviado']]);
    expect(pedidosParaLer(listados, gravados, new Set(['4']))).toEqual({ novos: ['1'], mudaram: ['2'] });
    expect(situacaoLabel(2)).toBe('Cancelado');
  });
});
