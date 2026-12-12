// Copiado do projeto de origem da Srta Lolli (src/lib/payment-methods.ts) — manter idêntico.
// Normalização das formas de pagamento vindas da Olist.
//
// A API V3 devolve o nome cadastrado pelo cliente na Olist
// (ex.: "PIX CNPJ - banco inter", "Cartão de crédito", "Vale-troca").
// Quando o pedido tem mais de uma forma, a Olist grava "Múltiplas" e o meio
// real fica em `pagamentosIntegrados[].tipoPagamento` (códigos da NF-e).

/** Códigos de meio de pagamento da NF-e (campo tPag). */
const TIPO_PAGAMENTO_NFE: Record<number, string> = {
  1: "Dinheiro",
  2: "Cheque",
  3: "Cartão de crédito",
  4: "Cartão de débito",
  5: "Crédito loja",
  10: "Vale alimentação",
  11: "Vale refeição",
  12: "Vale presente",
  13: "Vale combustível",
  15: "Boleto",
  16: "Depósito bancário",
  17: "PIX",
  18: "Transferência bancária",
  19: "Cashback",
  90: "Sem pagamento",
  99: "Outros",
};

export function labelTipoPagamentoNfe(codigo: unknown): string | undefined {
  const n = Number(codigo);
  if (!Number.isFinite(n)) return undefined;
  return TIPO_PAGAMENTO_NFE[n];
}

const semAcento = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Provedores/adquirentes que a cliente quer ver separados. */
const PROVEDORES = ["PagSeguro", "Rede", "Nuvem Pago", "Inter", "Mercado Pago", "Cielo", "Stone"];

/** CNPJ do intermediador informado no pagamento integrado da Olist. */
const CNPJ_INTERMEDIADOR: Record<string, string> = {
  "08561701000101": "PagSeguro",
  "18727053000174": "Nuvem Pago",
  "10573521000191": "Mercado Pago",
};

export function provedorPorCnpj(cnpj: unknown): string | undefined {
  const digits = String(cnpj ?? "").replace(/\D/g, "");
  return CNPJ_INTERMEDIADOR[digits];
}

/** Extrai o provedor a partir de um texto livre ("PIX CNPJ - banco inter"). */
export function provedorDoTexto(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const s = semAcento(String(raw));
  if (s.includes("pagseguro") || s.includes("pagbank")) return "PagSeguro";
  if (s.includes("nuvem")) return "Nuvem Pago";
  if (s.includes("mercado pago") || s.includes("mercadopago")) return "Mercado Pago";
  if (/\binter\b/.test(s) || s.includes("banco inter")) return "Inter";
  if (/\brede\b/.test(s)) return "Rede";
  if (s.includes("cielo")) return "Cielo";
  if (s.includes("stone")) return "Stone";
  return undefined;
}

export function normalizarProvedor(raw: string | null | undefined): string | undefined {
  const direto = provedorDoTexto(raw);
  if (direto) return direto;
  const s = semAcento(String(raw ?? ""));
  return PROVEDORES.find((p) => semAcento(p) === s);
}

/** Junta a forma com o provedor: "Cartão de crédito (Rede)". */
export function comProvedor(base: string, provedor: string | null | undefined): string {
  const p = normalizarProvedor(provedor);
  return p ? `${base} (${p})` : base;
}

/** true quando o texto é apenas o provedor ("Pagseguro", "Rede"). */
export function ehSomenteProvedor(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const s = semAcento(String(raw));
  if (!normalizarProvedor(s)) return false;
  return !/cart|pix|boleto|dinheiro|vale|transfer|deposit|cheque|link|multipla/.test(s);
}

/** Só a forma, sem o provedor entre parênteses. */
export function formaBase(forma: string | null | undefined): string {
  return String(forma ?? "").replace(/\s*\([^)]*\)\s*$/, "").trim();
}

/**
 * Converte o rótulo bruto da Olist num rótulo canônico e curto para os
 * relatórios (Crédito, PIX, Débito, Dinheiro, Boleto, Vale-troca, ...).
 * Devolve `null` quando o valor não é uma forma de pagamento de verdade
 * (ex.: condição de pagamento "0 30 60", vazio).
 */
export function normalizarFormaPagamento(raw: string | null | undefined): string | null {
  if (!raw) return null;
  // Rótulo já canônico com provedor: "Cartão de crédito (PagSeguro)".
  const mProv = String(raw).match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (mProv) {
    const prov = normalizarProvedor(mProv[2]!);
    const base = normalizarFormaPagamento(mProv[1]!);
    if (base && prov) return `${base} (${prov})`;
  }
  const s = semAcento(String(raw));
  if (!s) return null;
  // Condição de pagamento (só números e espaços) não é forma de pagamento.
  if (/^[\d\s/]+$/.test(s)) return null;

  if (s.includes("pix")) return comProvedor("PIX", provedorDoTexto(s));
  if (s.includes("credito") && s.includes("cart"))
    return comProvedor("Cartão de crédito", provedorDoTexto(s));
  if (s.includes("debito") && s.includes("cart"))
    return comProvedor("Cartão de débito", provedorDoTexto(s));
  if (s === "credito") return "Cartão de crédito";
  if (s === "debito") return "Cartão de débito";
  if (s.includes("dinheiro") || s.includes("especie")) return "Dinheiro";
  if (s.includes("boleto")) return "Boleto";
  if (s.includes("transferencia") || s.includes("ted") || s.includes("doc")) return "Transferência";
  if (s.includes("deposito")) return "Depósito bancário";
  if (s.includes("vale")) return "Vale-troca";
  if (s.includes("cashback")) return "Cashback";
  if (s.includes("cheque")) return "Cheque";
  if (s.includes("link")) return "Link de pagamento";
  if (s.includes("multipla")) return "Múltiplas formas";
  if (s.includes("sem pagamento")) return "Sem pagamento";

  // Mantém o nome original (capitalizado) para formas próprias do cliente.
  return String(raw).trim();
}

/**
 * Rótulos que não identificam um meio real (condição de pagamento, "múltiplas",
 * "a combinar", vazio). Quando o rótulo é genérico, precisamos olhar os
 * pagamentos integrados do pedido.
 */
export function isFormaGenerica(raw: string | null | undefined): boolean {
  const norm = normalizarFormaPagamento(raw);
  if (!norm) return true;
  const s = semAcento(norm);
  return (
    s.includes("multipla") ||
    s.includes("a combinar") ||
    s === "outros" ||
    s === "outro" ||
    s === "sem pagamento"
  );
}

