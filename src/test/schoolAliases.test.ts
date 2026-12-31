import { describe, expect, it } from 'vitest';
import { normalizeSchoolAlias, cardCompanyNames, foreignAliasMessage, ambiguousAliasWarning } from '@/lib/schoolAliases';
import { headerIdentity } from '@/lib/bankStatements/identity';

describe('apelidos da empresa nos arquivos', () => {
  it('normaliza acentos, pontuação e espaços sem usar semelhança aproximada', () => {
    expect(normalizeSchoolAlias('AMEC - Serviços e Livros Educacionais Ltda.')).toBe('AMEC SERVICOS E LIVROS EDUCACIONAIS LTDA');
    expect(normalizeSchoolAlias('  amec   serviços  ')).toBe('AMEC SERVICOS');
    expect(normalizeSchoolAlias('AMEC')).not.toBe(normalizeSchoolAlias('AMEC Serviços'));
  });

  it('lê nome da empresa só em colunas explícitas da planilha', () => {
    const header = ['Razão Social', 'Pagador', 'Nome'];
    const rows = [['AMEC - Serviços e Livros Educacionais Ltda', 'Aluno Exemplo', 'Nome do cliente']];
    expect(cardCompanyNames(header, rows)).toEqual(['AMEC - Serviços e Livros Educacionais Ltda']);
    expect(cardCompanyNames(['Pagador', 'Nome'], rows)).toEqual([]);
  });

  it('reconhece o titular em campo explícito e no cabeçalho do BB', () => {
    expect(headerIdentity('Titular: AMEC\nBanco: 001\nConta: 12345-6\nData Descricao Valor').holderName).toBe('AMEC');
    const bb = [
      'Extrato de Conta Corrente',
      'Cliente',
      'Nome Posição Data de emissão',
      'AMEC - SERVICOS E LIVROS EDUCACIONAIS LTDA Setembro/2026 29/09/2026',
      'Data Origem Histórico Documento Lote Valor R$',
      '21/09/2026 1265-3 Pix - Recebido 7.500,00 C',
    ].join('\n');
    expect(headerIdentity(bb).holderName).toBe('AMEC - SERVICOS E LIVROS EDUCACIONAIS LTDA');
  });

  it('nome único de outra empresa bloqueia; nome ambíguo só gera aviso', () => {
    const other = [{ alias: 'AMEC', status: 'other' as const, other_school: 'Bairro Alto' }];
    expect(foreignAliasMessage(other, 'planilha')).toContain('Bairro Alto');
    expect(foreignAliasMessage(other, 'planilha')).toContain('Nada foi importado');
    expect(foreignAliasMessage([{ alias: 'AMEC', status: 'own', other_school: null }], 'planilha')).toBeNull();
    expect(ambiguousAliasWarning([{ alias: 'AMEC', status: 'ambiguous', other_school: null }])).toContain('mais de uma empresa');
  });
});
