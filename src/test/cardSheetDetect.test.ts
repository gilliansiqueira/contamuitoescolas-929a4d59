import { describe, it, expect } from 'vitest';
import { detectAcquirer, detectSheetKind, merchantCodes, coversToday } from '@/lib/cardSheetParse';
import { cardSheetAlerts } from '@/lib/teamAlerts';
import { isCardDepositText } from '@/lib/cardDeposit';

const STONE_REC = ['DOCUMENTO', 'STONECODE', 'CATEGORIA', 'DATA DA VENDA', 'DATA DE VENCIMENTO', 'BANDEIRA', 'PRODUTO', 'STONE ID', 'VALOR BRUTO', 'VALOR LÍQUIDO', 'ÚLTIMO STATUS'];
const STONE_VENDA = ['DOCUMENTO', 'STONECODE', 'DATA DA VENDA', 'BANDEIRA', 'PRODUTO', 'STONE ID', 'N° DE SÉRIE', 'MEIO DE CAPTURA', 'VALOR BRUTO', 'VALOR LÍQUIDO'];
const REDE_REC = ['data do recebimento', 'estabelecimento', 'NSU/CV', 'resumo de vendas/número do lote', 'bandeira', 'valor líquido da parcela', 'status'];
const REDE_VENDA = ['data da venda', 'status da venda', 'NSU/CV', 'resumo de vendas/número do lote', 'número do estabelecimento', 'valor líquido'];

describe('planilha de cartões: maquininha reconhecida pelo arquivo', () => {
  it('reconhece Stone, Rede, PagSeguro, Sicredi e Omni sem escolha manual', () => {
    expect(detectAcquirer(STONE_REC)).toBe('Stone');
    expect(detectAcquirer(REDE_REC)).toBe('Rede');
    expect(detectAcquirer(['CNPJ', 'Razão Social', 'Código de recebimento', 'Data do pagamento', 'Valor Líquido'])).toBe('PagSeguro');
    expect(detectAcquirer(['Código do pedido', 'Número do terminal', 'Comprovante da venda', 'Data de pagamento'])).toBe('Sicredi');
    expect(detectAcquirer(['Pagador', 'Pagamento', 'Liquidação', 'Bruto'])).toBe('Omni');
  });
  it('formato desconhecido não é adivinhado', () => {
    expect(detectAcquirer(['Data', 'Valor', 'Bandeira'])).toBeNull();
  });
  it('distingue recebimentos de vendas para recusar o arquivo no quadro errado', () => {
    expect(detectSheetKind('Stone', STONE_REC)).toBe('recebimento');
    expect(detectSheetKind('Stone', STONE_VENDA)).toBe('venda');
    expect(detectSheetKind('Rede', REDE_REC)).toBe('recebimento');
    expect(detectSheetKind('Rede', REDE_VENDA)).toBe('venda');
    expect(detectSheetKind('Cielo', ['Data', 'Valor'])).toBeNull();
  });
});

describe('planilha de cartões: empresa conferida pelo código da maquininha', () => {
  it('Stone usa o Stonecode, mesmo quando o Excel entrega número', () => {
    const rows = [['17.211.744/0001-58', 156093892], ['17.211.744/0001-58', '159233429'], ['17.211.744/0001-58', '156093892']];
    expect(merchantCodes('Stone', ['DOCUMENTO', 'STONECODE'], rows)).toEqual([{ tipo: 'stonecode', valor: '156093892' }, { tipo: 'stonecode', valor: '159233429' }]);
  });
  it('Rede usa o estabelecimento sem zeros à esquerda', () => {
    expect(merchantCodes('Rede', REDE_REC, [['30/12/2026', '0105500704']])).toEqual([{ tipo: 'estabelecimento', valor: '105500704' }]);
    expect(merchantCodes('Rede', REDE_VENDA, [['30/12/2026', 'aprovada', '1', '2', 105500704]])).toEqual([{ tipo: 'estabelecimento', valor: '105500704' }]);
  });
  it('maquininha sem código no arquivo não inventa identificação', () => {
    expect(merchantCodes('Omni', ['Pagador', 'Bruto'], [['Ana', '10']])).toEqual([]);
    expect(merchantCodes('Stone', ['STONECODE'], [['12']])).toEqual([]);
  });
});

describe('planilha de cartões obrigatória todo dia', () => {
  it('planilha antiga não conta como a de hoje; a dos últimos 4 dias conta', () => {
    expect(coversToday('2026-12-31', '2026-12-31')).toBe(true);
    expect(coversToday('2026-12-27', '2026-12-31')).toBe(true);
    expect(coversToday('2026-12-26', '2026-12-31')).toBe(false);
  });
  it('avisa só a empresa com a tarefa da planilha em aberto', () => {
    const nomes = new Map([['a', 'São Carlos'], ['b', 'Bairro Alto']]);
    const out = cardSheetAlerts([
      { school_id: 'a', task_key: 'planilha_cartoes', status: 'open' },
      { school_id: 'b', task_key: 'planilha_cartoes', status: 'completed' },
      { school_id: 'b', task_key: 'saldo_franqueados_09', status: 'open' },
    ], nomes);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ key: 'cards-a', tone: 'late', schoolId: 'a' });
    expect(out[0].text).toContain('São Carlos');
    expect(out[0].text).toContain('obrigatória todos os dias');
  });
  it('reconhece depósito de cartão em qualquer banco, não só na Stone', () => {
    expect(isCardDepositText('CR CMP VISA')).toBe(true);
    expect(isCardDepositText('Recebimento vendas')).toBe(true);
    expect(isCardDepositText('REDECARD S.A.')).toBe(true);
    expect(isCardDepositText('PIX RECEBIDO JOAO DA SILVA')).toBe(false);
  });
});
