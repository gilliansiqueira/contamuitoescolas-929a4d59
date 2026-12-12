// Regras puras da sincronização de pedidos da Olist/Tiny (V3) da Srta Lolli.
// Portadas de src/lib/olist/client-v3.server.ts + sync.server.ts (upsertPedido) do projeto de origem.
import { normalizarFormaPagamento, labelTipoPagamentoNfe, isFormaGenerica, normalizarProvedor, provedorPorCnpj, provedorDoTexto, comProvedor, formaBase } from './paymentMethods.ts';

export const ORDERS_MIN_DATE = '2026-05-01';

export const SITUACAO_LABEL: Record<string, string> = {
  '0': 'Em aberto', '1': 'Faturado', '2': 'Cancelado', '3': 'Aprovado', '4': 'Preparando envio',
  '5': 'Enviado', '6': 'Entregue', '7': 'Pronto para envio', '8': 'Dados incompletos', '9': 'Não entregue',
};
export function situacaoLabel(v: unknown): string {
  if (v == null) return '';
  const s = String(v).trim();
  return SITUACAO_LABEL[s] ?? s;
}
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const isoDate = (v: unknown): string | null => { const m = String(v ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };

// deno-lint-ignore no-explicit-any
export function analisarPagamentos(p: any): { forma?: string; detalhe: { forma: string; valor: number }[] } {
  const nome = p?.pagamento?.formaPagamento?.nome || p?.pagamento?.formaRecebimento?.nome || '';
  const provedorGeral = normalizarProvedor(p?.pagamento?.meioPagamento?.nome) ?? provedorPorCnpj((p?.pagamentosIntegrados ?? [])[0]?.cnpjIntermediador) ?? provedorDoTexto(nome);
  const provedorDoLabel = (label: string) => { const m = String(label).match(/\(([^)]+)\)\s*$/); return m ? normalizarProvedor(m[1]!) : undefined; };
  const aplicarProvedor = (label: string, prov?: string) => /cart[aã]o|pix/i.test(formaBase(label)) ? comProvedor(formaBase(label), prov ?? provedorDoLabel(label) ?? provedorGeral) : label;
  const provedorPorForma = new Map<string, string>();
  for (const x of p?.pagamento?.parcelas ?? []) {
    const bruto = x?.formaPagamento?.nome || x?.formaRecebimento?.nome;
    if (!bruto) continue;
    const prov = normalizarProvedor(x?.meioPagamento?.nome) ?? provedorDoTexto(bruto);
    const base = formaBase(normalizarFormaPagamento(bruto) ?? bruto).toLowerCase();
    if (prov && base && !provedorPorForma.has(base)) provedorPorForma.set(base, prov);
  }
  const listar = (m: Map<string, number>) => Array.from(m.entries()).map(([forma, valor]) => ({ forma, valor })).sort((a, b) => b.valor - a.valor);
  const integrados = Array.isArray(p?.pagamentosIntegrados) ? p.pagamentosIntegrados : Array.isArray(p?.pagamentos) ? p.pagamentos : [];
  const porValor = new Map<string, number>();
  for (const pg of integrados) {
    const base = labelTipoPagamentoNfe(pg?.tipoPagamento) ?? normalizarFormaPagamento(pg?.formaPagamento?.nome || pg?.meioPagamento || pg?.nome);
    if (!base || isFormaGenerica(base)) continue;
    const label = aplicarProvedor(base, provedorPorCnpj(pg?.cnpjIntermediador) ?? normalizarProvedor(pg?.meioPagamento) ?? provedorDoTexto(pg?.codigoAutorizacao) ?? provedorPorForma.get(formaBase(base).toLowerCase()));
    porValor.set(label, (porValor.get(label) ?? 0) + (Number(pg?.valor ?? pg?.valorPago ?? 0) || 0));
  }
  if (porValor.size > 0) { const detalhe = listar(porValor); return { forma: detalhe[0]!.forma, detalhe }; }
  const porParcela = new Map<string, number>();
  for (const x of p?.pagamento?.parcelas ?? []) {
    const bruto = x?.formaPagamento?.nome || x?.formaRecebimento?.nome;
    if (!bruto || isFormaGenerica(bruto)) continue;
    const label = aplicarProvedor(normalizarFormaPagamento(bruto) ?? bruto, normalizarProvedor(x?.meioPagamento?.nome));
    porParcela.set(label, (porParcela.get(label) ?? 0) + (Number(x?.valor ?? 0) || 0));
  }
  const detalheParcelas = listar(porParcela);
  if (nome && !isFormaGenerica(nome)) return { forma: aplicarProvedor(normalizarFormaPagamento(nome) ?? nome), detalhe: detalheParcelas };
  if (detalheParcelas.length > 0) return { forma: detalheParcelas[0]!.forma, detalhe: detalheParcelas };
  const meio = p?.pagamento?.meioPagamento?.nome;
  if (meio && !normalizarProvedor(meio) && !isFormaGenerica(meio)) return { forma: normalizarFormaPagamento(meio) ?? meio, detalhe: [] };
  return { forma: nome ? (aplicarProvedor(normalizarFormaPagamento(nome) ?? nome) ?? undefined) : undefined, detalhe: [] };
}

export type SaleRow = {
  olist_pedido_id: string; external_id: string; data_venda: string; canal: string; plataforma: string;
  numero_ecommerce: string | null; vendedor: string | null; cliente: string | null; produto: string | null; sku: string | null;
  quantidade: number; valor_bruto: number; desconto: number; valor_liquido: number; frete_cobrado: number; frete_empresa: number;
  taxa_marketplace: number; marketplace: string | null; forma_pagamento: string | null; pagamentos_detalhe: { forma: string; valor: number }[];
  status: string | null; data_faturamento: string | null; data_envio: string | null; codigo_rastreio: string | null;
};

/** Pedido V3 (detalhe) → uma linha por SKU, com desconto/frete rateados como no projeto de origem. */
// deno-lint-ignore no-explicit-any
export function pedidoToRows(p: any, precoLista: (sku: string) => number | undefined): { rows: SaleRow[]; motivo?: string } {
  const itens = (Array.isArray(p?.itens) ? p.itens : []).map((it: any) => ({
    codigo: it?.produto?.sku ? String(it.produto.sku).trim() : it?.produto?.codigo ? String(it.produto.codigo).trim() : undefined,
    descricao: it?.produto?.descricao ?? undefined,
    quantidade: n(it?.quantidade), valor_unitario: n(it?.valorUnitario),
  }));
  if (itens.length === 0) return { rows: [], motivo: 'sem_itens' };
  const dataVenda = isoDate(p?.data);
  if (!dataVenda) return { rows: [], motivo: 'sem_data' };
  if (dataVenda < ORDERS_MIN_DATE) return { rows: [], motivo: 'antes_do_cutoff' };
  const subtotal = itens.reduce((a: number, it: any) => a + it.quantidade * it.valor_unitario, 0);
  const descontoTotal = n(p?.valorDesconto);
  const valorFrete = n(p?.valorFrete);
  const cot = [p?.transportador?.valorCotacao, p?.transportador?.etiqueta?.valorCotacao, p?.transportador?.etiqueta?.valorFrete, p?.envio?.valorCotacao, p?.envio?.valorFrete, p?.valorFreteCotacao, p?.valorCotacao].find(v => v != null && Number(v) > 0);
  const totalPedido = n(p?.valorTotalPedido);
  const sobra = totalPedido > 0 ? totalPedido - (subtotal - descontoTotal + valorFrete + n(p?.valorOutrasDespesas)) : 0;
  const freteCliente = valorFrete + (sobra > 0.009 ? sobra : 0);
  const freteEmpresa = n(cot);
  const canalEcom = p?.ecommerce?.canalVenda || p?.ecommerce?.nome || null;
  const canal = (canalEcom && String(canalEcom).trim()) || 'Olist Manual';
  const pag = analisarPagamentos(p);
  const grupos = new Map<string, any[]>();
  itens.forEach((it: any, idx: number) => { const k = it.codigo ?? `__null_${idx}`; grupos.set(k, [...(grupos.get(k) ?? []), it]); });
  const numero = p?.numeroPedido != null ? String(p.numeroPedido) : '';
  const rows = Array.from(grupos.values()).map(grupo => {
    const first = grupo[0];
    const qtd = grupo.reduce((a: number, it: any) => a + it.quantidade, 0);
    const cobrado = grupo.reduce((a: number, it: any) => a + it.quantidade * it.valor_unitario, 0);
    const pl = first.codigo ? precoLista(first.codigo) : undefined;
    const cheio = pl ? pl * qtd : 0;
    const descontoItem = cheio > cobrado + 0.009 ? cheio - cobrado : 0;
    const bruto = cobrado + descontoItem;
    const peso = subtotal > 0 ? cobrado / subtotal : 1 / grupos.size;
    const desconto = descontoItem + descontoTotal * peso;
    return {
      olist_pedido_id: String(p.id), external_id: `${numero}-${first.codigo ?? ''}`.trim(), data_venda: dataVenda, canal, plataforma: 'Olist',
      numero_ecommerce: p?.ecommerce?.numeroPedidoEcommerce ?? p?.ecommerce?.numeroPedidoCanalVenda ?? null,
      vendedor: p?.vendedor?.nome ? String(p.vendedor.nome).trim() || null : null,
      cliente: p?.cliente?.nome ?? null, produto: first.descricao ?? null, sku: first.codigo ?? null,
      quantidade: qtd, valor_bruto: bruto, desconto, valor_liquido: bruto - desconto,
      frete_cobrado: freteCliente * peso, frete_empresa: freteEmpresa * peso, taxa_marketplace: 0,
      marketplace: canalEcom, forma_pagamento: normalizarFormaPagamento(pag.forma) ?? normalizarFormaPagamento(p?.pagamento?.meioPagamento?.nome) ?? null,
      pagamentos_detalhe: pag.detalhe.length > 1 ? pag.detalhe : [],
      status: situacaoLabel(p?.situacao) || null, data_faturamento: isoDate(p?.dataFaturamento), data_envio: isoDate(p?.dataEnvio),
      codigo_rastreio: p?.transportador?.codigoRastreamento || null,
    };
  });
  return { rows };
}

/** Quais pedidos da listagem precisam ser lidos: novos ou com situação diferente da gravada. */
export function pedidosParaLer(listados: Map<string, string>, gravados: Map<string, string>, ignorados: Set<string>): { novos: string[]; mudaram: string[] } {
  const novos: string[] = [], mudaram: string[] = [];
  for (const [id, sit] of listados) {
    if (ignorados.has(id)) continue;
    if (!gravados.has(id)) novos.push(id);
    else if ((gravados.get(id) ?? '') !== sit) mudaram.push(id);
  }
  return { novos, mudaram };
}
