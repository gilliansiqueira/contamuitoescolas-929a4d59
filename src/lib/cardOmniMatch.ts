/**
 * Controle de cartões: cruza os recebimentos da Stone (planilha de recebimentos) com o
 * Controle de Créditos exportado do Omni. Regras puras, só conferência: nada aqui grava,
 * apaga ou entra em receita, despesa ou saldo.
 *
 * Como o cruzamento funciona (testado com Pinheirinho, set–dez/2026):
 * - O Omni guarda o final do cartão (4 últimos dígitos do Stone ID).
 * - A parcela do Omni não serve de chave: a escola divide diferente da maquininha
 *   (Omni 1/8 × Stone 1/1) e uma cobrança da Stone costuma pagar vários títulos juntos.
 * - Regra: mesmo final + data da venda com até 3 dias de diferença + soma dos títulos
 *   do mesmo repasse igual ao líquido da Stone, aceitando até R$ 5.
 */

export const DATE_WINDOW_DAYS = 3;
export const VALUE_TOLERANCE = 5;
export const OLD_PENDING_DAYS = 30;

export interface StoneCard {
  id: string;
  card_key: string;
  stone_id: string | null;
  final: string | null;
  terminal: string | null;
  bandeira: string | null;
  forma: string | null;
  parcela: string | null;
  data_venda: string | null;
  data_pagamento: string | null;
  liquido: number;
  bruto: number | null;
  situacao: string | null;
  imported_at: string;
  in_deposit: boolean;
}

export type OmniStatus = 'pago' | 'repasse_pendente' | 'liquidacao_pendente' | 'outro';

export interface OmniTitle {
  key: string;
  pagador: string;
  cpf: string | null;
  descricao: string;
  parcela: string | null;
  bandeira: string | null;
  final: string | null;
  data_pagamento: string | null; // "Pagamento" no Omni = data da venda no cartão
  data_liquidacao: string | null; // "Liquidação" no Omni = repasse previsto
  bruto: number | null;
  liquido: number;
  status: OmniStatus;
  status_txt: string;
  quitado_por: string | null;
  imported_at: string;
}

export type CardStatus = 'baixado_omni' | 'falta_baixar' | 'aguardando' | 'baixado_antes' | 'conferir' | 'sem_dono';

export const CARD_STATUS_LABEL: Record<CardStatus, string> = {
  baixado_omni: 'Baixado no Omni',
  falta_baixar: 'Falta baixar no Omni',
  aguardando: 'Aguardando repasse',
  baixado_antes: 'Baixado no Omni, ainda não caiu',
  conferir: 'Conferir: achou o cartão, valor não fecha',
  sem_dono: 'Sem dono no Omni',
};

export interface CardMatch {
  card: StoneCard;
  status: CardStatus;
  titles: OmniTitle[];
  candidates: OmniTitle[];
  diferenca: number | null;
  dias: number | null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const onlyDigits = (s: unknown) => String(s ?? '').replace(/\D/g, '');

export function lastFour(s: unknown): string | null {
  const d = onlyDigits(s);
  return d.length >= 4 ? d.slice(-4) : null;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${a.slice(0, 10)}T00:00:00Z`) - Date.parse(`${b.slice(0, 10)}T00:00:00Z`)) / 864e5);
}

/** Stone conta como recebido quando a planilha diz Pago (ou a data de pagamento já passou e não foi cancelado). */
export function stonePaid(c: Pick<StoneCard, 'situacao' | 'data_pagamento'>, today: string): boolean {
  const s = norm(c.situacao);
  if (s.includes('cancel') || s.includes('estorn')) return false;
  if (s === 'pago' || s.startsWith('pago')) return true;
  return !!c.data_pagamento && c.data_pagamento <= today && s !== 'aberto' && s !== 'agendado' && s !== '';
}

export function omniStatus(txt: unknown): OmniStatus {
  const s = norm(txt);
  if (s.startsWith('pago') || s.startsWith('baixado') || s.includes('liquidado')) return 'pago';
  if (s.includes('repasse')) return 'repasse_pendente';
  if (s.includes('liquidacao')) return 'liquidacao_pendente';
  return 'outro';
}

const pick = (raw: Record<string, unknown>, ...names: string[]) => {
  const keys = Object.keys(raw);
  for (const n of names) {
    const k = keys.find(x => norm(x) === norm(n));
    if (k !== undefined) {
      const v = raw[k];
      const s = String(v ?? '').trim();
      if (s && s !== '—' && s !== '-') return v;
    }
  }
  return null;
};
const txt = (v: unknown) => (v == null ? null : String(v).trim() || null);
const num = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/R\$|\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const isoDate = (v: unknown): string | null => {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
};

/** É uma linha do Controle de Créditos do Omni? (tem Pagador e Cartão). */
export function isOmniCreditRaw(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return false;
  const ks = Object.keys(raw as object).map(norm);
  return ks.includes('pagador') && ks.includes('cartao');
}

/** Linha gravada (card_sheet_rows, origem Omni) → título do Omni. Linhas de outro formato ficam de fora. */
export function omniTitleFromRow(row: { raw: unknown; imported_at: string; data_venda?: string | null; data_pagamento?: string | null; liquido?: number | string | null; bruto?: number | string | null; parcela?: string | null; bandeira?: string | null }): OmniTitle | null {
  if (!isOmniCreditRaw(row.raw)) return null;
  const raw = row.raw;
  const liquido = num(pick(raw, 'Líquido', 'Liquido')) ?? num(row.liquido);
  if (liquido == null) return null;
  const pagador = txt(pick(raw, 'Pagador')) ?? '';
  const descricao = txt(pick(raw, 'Descrição', 'Descricao')) ?? '';
  const parcela = txt(pick(raw, 'Parcela')) ?? row.parcela ?? null;
  const data_pagamento = isoDate(pick(raw, 'Pagamento')) ?? row.data_venda ?? null;
  const data_liquidacao = isoDate(pick(raw, 'Liquidação', 'Liquidacao')) ?? row.data_pagamento ?? null;
  const bruto = num(pick(raw, 'Bruto')) ?? num(row.bruto);
  const final = lastFour(pick(raw, 'Cartão', 'Cartao'));
  const status_txt = txt(pick(raw, 'Status')) ?? '';
  const cpf = txt(pick(raw, 'CPF do pagador', 'CPF'));
  return {
    key: [norm(pagador), norm(descricao), parcela ?? '', data_pagamento ?? '', r2(bruto ?? liquido), final ?? ''].join('|'),
    pagador, cpf, descricao, parcela, bandeira: txt(pick(raw, 'Bandeira')) ?? row.bandeira ?? null, final,
    data_pagamento, data_liquidacao, bruto, liquido: r2(liquido), status: omniStatus(status_txt), status_txt,
    quitado_por: txt(pick(raw, 'Quitado por')), imported_at: row.imported_at,
  };
}

/** Mesmo título em mais de um envio do Omni: vale o envio mais recente (o status pode ter mudado). */
export function dedupeOmni(titles: (OmniTitle | null)[]): OmniTitle[] {
  // dois títulos idênticos no mesmo envio são dois títulos: numera dentro do envio
  const seen = new Map<string, number>();
  const m = new Map<string, OmniTitle>();
  for (const t0 of titles) {
    if (!t0) continue;
    const n = (seen.get(`${t0.imported_at}|${t0.key}`) ?? 0) + 1; seen.set(`${t0.imported_at}|${t0.key}`, n);
    const t = { ...t0, key: `${t0.key}#${n}` };
    const o = m.get(t.key);
    if (!o || t.imported_at > o.imported_at) m.set(t.key, t);
  }
  return [...m.values()];
}

/** Situação do título no envio do Omni, para a chave de gravação mudar quando o status mudar (o envio novo não é descartado como repetido). */
export function omniRowKeySuffix(raw: unknown): string {
  if (!isOmniCreditRaw(raw)) return '';
  return `|${norm(pick(raw, 'Status'))}|${norm(pick(raw, 'Pagador'))}|${lastFour(pick(raw, 'Cartão', 'Cartao')) ?? ''}`;
}

/** Mesmo cartão/parcela em mais de uma planilha da Stone: vale a planilha mais recente. */
export function dedupeStone(cards: StoneCard[]): StoneCard[] {
  const m = new Map<string, StoneCard>();
  for (const c of cards) {
    const o = m.get(c.card_key);
    if (!o || c.imported_at > o.imported_at) m.set(c.card_key, { ...c, in_deposit: c.in_deposit || !!o?.in_deposit });
    else if (c.in_deposit && !o.in_deposit) m.set(c.card_key, { ...o, in_deposit: true });
  }
  return [...m.values()];
}

const sum = (ts: OmniTitle[]) => r2(ts.reduce((s, t) => s + t.liquido, 0));

/**
 * Liga cada recebimento da Stone aos títulos do Omni.
 * 1º passo: grupos de títulos (mesmo final, mesma data de venda e mesmo repasse) cuja soma fecha com o líquido.
 * 2º passo: um título sozinho que fecha. Cada título do Omni é usado uma vez só.
 * O que tem o cartão por perto mas não fecha vira "conferir"; o resto é "sem dono".
 */
export function matchCards(stone: StoneCard[], omni: OmniTitle[], today: string): { matches: CardMatch[]; orphans: OmniTitle[] } {
  const byFinal = new Map<string, OmniTitle[]>();
  for (const t of omni) if (t.final) (byFinal.get(t.final) ?? byFinal.set(t.final, []).get(t.final)!).push(t);
  const used = new Set<string>();
  const near = (c: StoneCard) => (c.final && c.data_venda ? (byFinal.get(c.final) ?? []).filter(t => t.data_pagamento && Math.abs(daysBetween(t.data_pagamento, c.data_venda!)) <= DATE_WINDOW_DAYS) : []);
  const parc = (p: string | null) => { const m = String(p ?? '').match(/(\d+)\s*\/\s*(\d+)/); return m ? { n: +m[1], q: +m[2] } : null; };
  /** Quanto menor, melhor. Usa a data do repasse quando o Omni tem; senão, a posição da parcela. */
  const score = (c: StoneCard, ts: OmniTitle[]): number | null => {
    const dv = Math.abs(daysBetween(ts[0].data_pagamento!, c.data_venda!));
    let pos = 0;
    if (c.data_pagamento && ts[0].data_liquidacao) {
      const dl = Math.abs(daysBetween(ts[0].data_liquidacao, c.data_pagamento));
      if (dl > 20) return null; // repasse previsto do Omni longe do vencimento desta parcela na Stone
      pos = dl / 2;
    } else {
      const ps = parc(c.parcela); const po = parc(ts[0].parcela);
      if (ps && po && ps.q === po.q && ps.n !== po.n) return null; // mesmo parcelamento, parcela diferente
      if (ps && po && ps.q !== po.q && c.data_venda && c.data_pagamento && ts[0].data_pagamento) {
        // parcelamentos diferentes: compara o mês esperado do repasse
        const esperado = po.n * 30; const real = daysBetween(c.data_pagamento, c.data_venda);
        if (Math.abs(real - esperado) > 20) return null;
        pos = Math.abs(real - esperado) / 2;
      }
    }
    return Math.abs(sum(ts) - c.liquido) * 10 + dv + pos;
  };

  const result = new Map<string, OmniTitle[]>();

  for (const pass of ['grupo', 'titulo'] as const) {
    // todas as ligações possíveis, da melhor para a pior; cada título e cada recebimento entram uma vez só
    const pairs: { c: StoneCard; ts: OmniTitle[]; s: number }[] = [];
    for (const c of stone) {
      if (result.has(c.card_key)) continue;
      const cand = near(c).filter(t => !used.has(t.key));
      if (!cand.length) continue;
      const options: OmniTitle[][] = [];
      if (pass === 'grupo') {
        const groups = new Map<string, OmniTitle[]>();
        for (const t of cand) {
          const k = `${t.data_pagamento}|${t.data_liquidacao ?? ''}|${t.parcela ?? ''}`;
          (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
        }
        for (const g of groups.values()) if (g.length > 1 && Math.abs(sum(g) - c.liquido) <= VALUE_TOLERANCE) options.push(g);
        // títulos do mesmo dia de venda e mesmo repasse com parcelas de nomes diferentes (curso + material)
        const byDay = new Map<string, OmniTitle[]>();
        for (const t of cand) { const k = `${t.data_pagamento}|${t.data_liquidacao ?? ''}`; (byDay.get(k) ?? byDay.set(k, []).get(k)!).push(t); }
        for (const g of byDay.values()) if (g.length > 1 && Math.abs(sum(g) - c.liquido) <= VALUE_TOLERANCE) options.push(g);
      } else {
        for (const t of cand) if (Math.abs(t.liquido - c.liquido) <= VALUE_TOLERANCE) options.push([t]);
      }
      for (const ts of options) { const s = score(c, ts); if (s !== null) pairs.push({ c, ts, s }); }
    }
    pairs.sort((a, b) => a.s - b.s || a.c.card_key.localeCompare(b.c.card_key));
    for (const p of pairs) {
      if (result.has(p.c.card_key) || p.ts.some(t => used.has(t.key))) continue;
      result.set(p.c.card_key, p.ts);
      p.ts.forEach(t => used.add(t.key));
    }
  }

  const matches: CardMatch[] = stone.map(c => {
    const titles = result.get(c.card_key) ?? [];
    const paid = stonePaid(c, today);
    const dias = c.data_pagamento && c.data_pagamento <= today ? daysBetween(today, c.data_pagamento) : null;
    let status: CardStatus;
    let candidates: OmniTitle[] = [];
    if (titles.length) {
      const allPaid = titles.every(t => t.status === 'pago');
      status = allPaid ? (paid ? 'baixado_omni' : 'baixado_antes') : paid ? 'falta_baixar' : 'aguardando';
    } else {
      candidates = near(c).filter(t => !used.has(t.key));
      status = candidates.length ? 'conferir' : 'sem_dono';
    }
    return { card: c, status, titles, candidates, diferenca: titles.length ? r2(c.liquido - sum(titles)) : null, dias };
  });

  const orphans = omni.filter(t => !used.has(t.key) && t.status !== 'pago' && t.final && t.data_liquidacao && t.data_liquidacao <= today);
  return { matches, orphans };
}

/** Linhas da lista pra escola: só entradas que ninguém achou no Omni (data, valor, forma, nome ou "não encontrado"). */
export function schoolListRows(matches: CardMatch[], today: string) {
  return matches
    .filter(m => (m.status === 'sem_dono' || m.status === 'conferir') && stonePaid(m.card, today))
    .sort((a, b) => (a.card.data_pagamento ?? '').localeCompare(b.card.data_pagamento ?? ''))
    .map(m => ({
      Data: m.card.data_pagamento ? m.card.data_pagamento.split('-').reverse().join('/') : '',
      Valor: m.card.liquido,
      Forma: ['Cartão', m.card.forma, m.card.bandeira].filter(Boolean).join(' '),
      Nome: 'não encontrado',
      'Stone ID': m.card.stone_id ?? '',
      Final: m.card.final ?? '',
    }));
}
