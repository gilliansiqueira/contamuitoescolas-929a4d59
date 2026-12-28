import { describe, it, expect } from 'vitest';
import { matchCards, omniTitleFromRow, dedupeOmni, dedupeStone, omniRowKeySuffix, schoolListRows, stonePaid, type StoneCard } from './cardOmniMatch';
import { detectHeader, parseCardSheet } from './cardSheetParse';

const stone = (p: Partial<StoneCard>): StoneCard => ({
  id: p.card_key ?? 'x', card_key: 'k', stone_id: '111122223333', final: '3333', terminal: '123', bandeira: 'Visa', forma: 'Crédito',
  parcela: '1/1', data_venda: '2026-11-06', data_pagamento: '2026-12-07', liquido: 100, bruto: 103, situacao: 'Pago',
  imported_at: '2026-12-10T10:00:00Z', in_deposit: false, ...p,
});
const omniRaw = (p: Record<string, unknown>) => ({
  Pagador: 'Ana', 'CPF do pagador': '—', Descrição: 'Parcela Regular (1/1)', Parcela: '1/1', Bandeira: 'Visa', Cartão: '•••• 3333',
  Pagamento: '07/11/2026', Liquidação: '07/12/2026', Bruto: 103, Taxa: 3, Líquido: 100, Status: 'Repasse pendente', 'Quitado por': '—', 'Quitado em': '—', ...p,
});
const omni = (rows: Record<string, unknown>[], imported_at = '2026-12-11T10:00:00Z') => dedupeOmni(rows.map(raw => omniTitleFromRow({ raw, imported_at })));
const TODAY = '2026-12-20';

describe('cruzamento Stone × Omni', () => {
  it('liga pelo final, data da venda até 3 dias e valor até R$ 5', () => {
    const { matches } = matchCards([stone({ card_key: 'a', liquido: 98 })], omni([omniRaw({})]), TODAY);
    expect(matches[0].status).toBe('falta_baixar');
    expect(matches[0].diferenca).toBe(-2);
  });
  it('soma curso + material numa cobrança só', () => {
    const t = omni([omniRaw({ Descrição: 'Parcela Regular (9/10)', Líquido: 220 }), omniRaw({ Descrição: 'Material (9/10)', Líquido: 60 })]);
    const { matches } = matchCards([stone({ card_key: 'a', liquido: 280 })], t, TODAY);
    expect(matches[0].titles).toHaveLength(2);
  });
  it('escolhe a parcela certa do mesmo cartão pela data do repasse', () => {
    const cards = [6, 9].map(n => stone({ card_key: `p${n}`, parcela: `${n}/10`, data_pagamento: `2026-${String(n + 3).padStart(2, '0')}-15`, situacao: 'Pago' }));
    const t = omni([omniRaw({ Parcela: '9/10', Liquidação: '15/12/2026', Status: 'Pago' })]);
    const { matches } = matchCards(cards, t, TODAY);
    expect(matches.find(m => m.card.card_key === 'p9')!.status).toBe('baixado_omni');
    expect(matches.find(m => m.card.card_key === 'p6')!.status).toBe('sem_dono');
  });
  it('sem data de repasse no Omni, usa a parcela quando o parcelamento é o mesmo', () => {
    const cards = [6, 9].map(n => stone({ card_key: `p${n}`, parcela: `${n}/10` }));
    const t = omni([omniRaw({ Parcela: '9/10', Liquidação: '—' })]);
    const { matches } = matchCards(cards, t, TODAY);
    expect(matches.find(m => m.card.card_key === 'p9')!.titles).toHaveLength(1);
    expect(matches.find(m => m.card.card_key === 'p6')!.titles).toHaveLength(0);
  });
  it('cartão por perto com valor que não fecha vira conferir; sem nada vira sem dono', () => {
    const { matches } = matchCards([stone({ card_key: 'a', liquido: 300 }), stone({ card_key: 'b', final: '9999', stone_id: '9999' })], omni([omniRaw({})]), TODAY);
    expect(matches.find(m => m.card.card_key === 'a')!.status).toBe('conferir');
    expect(matches.find(m => m.card.card_key === 'b')!.status).toBe('sem_dono');
  });
  it('cada título do Omni é usado uma vez só', () => {
    const { matches } = matchCards([stone({ card_key: 'a' }), stone({ card_key: 'b' })], omni([omniRaw({})]), TODAY);
    expect(matches.filter(m => m.titles.length).length).toBe(1);
  });
  it('lista pra escola só leva o que caiu na Stone e não tem dono', () => {
    const { matches } = matchCards([stone({ card_key: 'a', final: '9999', stone_id: '55559999' }), stone({ card_key: 'b', situacao: 'Aberto', data_pagamento: '2027-01-07', final: '8888' })], [], TODAY);
    const list = schoolListRows(matches, TODAY);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ Data: '07/12/2026', Valor: 100, Nome: 'não encontrado', 'Stone ID': '55559999', Final: '9999' });
  });
  it('Stone aberto ou cancelado não conta como recebido', () => {
    expect(stonePaid({ situacao: 'Aberto', data_pagamento: '2026-12-01' }, TODAY)).toBe(false);
    expect(stonePaid({ situacao: 'Cancelado', data_pagamento: '2026-12-01' }, TODAY)).toBe(false);
    expect(stonePaid({ situacao: 'Pago', data_pagamento: '2026-12-01' }, TODAY)).toBe(true);
  });
});

describe('sem duplicar', () => {
  it('mesmo título em dois envios do Omni aparece uma vez, com o status do envio mais novo', () => {
    const t = dedupeOmni([
      omniTitleFromRow({ raw: omniRaw({ Status: 'Repasse pendente' }), imported_at: '2026-12-01' }),
      omniTitleFromRow({ raw: omniRaw({ Status: 'Pago' }), imported_at: '2026-12-15' }),
    ]);
    expect(t).toHaveLength(1);
    expect(t[0].status).toBe('pago');
  });
  it('dois títulos idênticos no mesmo envio continuam sendo dois', () => {
    expect(omni([omniRaw({}), omniRaw({})])).toHaveLength(2);
  });
  it('mesmo cartão em duas planilhas da Stone aparece uma vez', () => {
    expect(dedupeStone([stone({ card_key: 'a', situacao: 'Aberto' }), stone({ card_key: 'a', situacao: 'Pago', imported_at: '2026-12-15' })])).toEqual([expect.objectContaining({ situacao: 'Pago' })]);
  });
  it('reenviar o mesmo Excel do Omni gera as mesmas chaves; mudar o status gera chave nova', () => {
    const header = Object.keys(omniRaw({}));
    const rows = [header, header.map(h => (omniRaw({}) as any)[h])];
    const det = detectHeader(rows);
    expect(det.map.data_venda).toBe(header.indexOf('Pagamento'));
    expect(det.map.data_pagamento).toBe(header.indexOf('Liquidação'));
    const keys = (rs: unknown[][]) => parseCardSheet(rs, det.headerRow, det.map, 'venda').rows.map(r => r.row_key + omniRowKeySuffix(r.raw));
    expect(keys(rows)).toEqual(keys(rows));
    const changed = [header, header.map(h => (omniRaw({ Status: 'Pago' }) as any)[h])];
    expect(keys(changed)[0]).not.toBe(keys(rows)[0]);
  });
  it('planilhas que não são do Omni não ganham sufixo na chave', () => {
    expect(omniRowKeySuffix({ 'Data da venda': '01/10/2026', 'Stone ID': 'A1' })).toBe('');
  });
});
