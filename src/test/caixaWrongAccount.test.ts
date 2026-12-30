// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { sameBankEntryText } from '@/lib/bankStatements/parsers';
import { balanceBeforeLaterRows } from '@/lib/bankStatements/statementAnchors';
import { likelyOtherAccount } from '@/lib/bankStatements/wrongAccount';

// Clínica Aniella, dezembro/2026: arquivo "CEF São Lucas.ofx" enviado na conta CEF Aniella.
const saoLucasFile = [
  { data: '2026-12-04', tipo: 'entrada', valor: 3500, descricao: 'DEPOSITO DINH LOTERICO' },
  { data: '2026-12-09', tipo: 'entrada', valor: 1877, descricao: 'RECEBIMENTO TED' },
  { data: '2026-12-09', tipo: 'saida', valor: 3620, descricao: 'PIX ENVIADO' },
  { data: '2026-12-11', tipo: 'entrada', valor: 7888.77, descricao: 'RECEBIMENTO TED' },
  { data: '2026-12-11', tipo: 'saida', valor: 6200, descricao: 'PIX ENVIADO' },
  { data: '2026-12-21', tipo: 'saida', valor: 4911.84, descricao: 'DEBITO PRESTA SIEMP' },
];
const saoLucas = { accountId: 'sl', nome: 'CEF São Lucas', rows: saoLucasFile.map(r => ({ ...r })) };

describe('extrato enviado na conta errada', () => {
  it('avisa quando todas as linhas já existem em outra conta da empresa', () => {
    expect(likelyOtherAccount(saoLucasFile, 0, [{ accountId: 'st', nome: 'Stone', rows: [] }, saoLucas])).toEqual({ accountId: 'sl', nome: 'CEF São Lucas' });
  });
  it('não avisa quando o arquivo já está todo na conta escolhida (reenvio normal)', () => {
    expect(likelyOtherAccount(saoLucasFile, saoLucasFile.length, [saoLucas])).toBeNull();
  });
  it('não avisa quando falta uma linha na outra conta', () => {
    expect(likelyOtherAccount(saoLucasFile, 0, [{ ...saoLucas, rows: saoLucasFile.slice(1) }])).toBeNull();
  });
  it('não avisa com poucas linhas nem com sentido contrário (transferência entre as contas)', () => {
    expect(likelyOtherAccount(saoLucasFile.slice(0, 2), 0, [saoLucas])).toBeNull();
    const espelho = saoLucasFile.map(r => ({ ...r, tipo: r.tipo === 'entrada' ? 'saida' : 'entrada' }));
    expect(likelyOtherAccount(espelho, 0, [saoLucas])).toBeNull();
  });
  it('cada linha gravada cobre só uma linha do arquivo', () => {
    const dobro = [...saoLucasFile, { ...saoLucasFile[0] }];
    expect(likelyOtherAccount(dobro, 0, [saoLucas])).toBeNull();
  });
});

describe('saldo do banco que já conta lançamento com data posterior', () => {
  it('CEF São Lucas: R$ 1.819,10 já desconta o débito de 21/12; em 19/12 valem R$ 6.730,94', () => {
    expect(balanceBeforeLaterRows(6730.94, 1819.10, [{ data: '2026-12-21', tipo: 'saida', valor: 4911.84 }])).toEqual({ day: '2026-12-21', saldoNoFim: 6730.94 });
  });
  it('Agência One: faturas agendadas não estão no saldo do banco — continua valendo o dia do envio', () => {
    expect(balanceBeforeLaterRows(85215.35, 85220.04, [
      { data: '2027-01-11', tipo: 'saida', valor: 1879.94 }, { data: '2027-01-11', tipo: 'saida', valor: 2767.19 },
    ])).toBeNull();
  });
  it('sem diferença ou sem linhas posteriores não muda nada', () => {
    expect(balanceBeforeLaterRows(100, 100, [{ data: '2026-12-21', tipo: 'saida', valor: 10 }])).toBeNull();
    expect(balanceBeforeLaterRows(100, 90, [])).toBeNull();
  });
});

describe('Caixa: PIX recebido sem nome que muda de texto', () => {
  it('reconhece o mesmo recebimento de 03/12 (R$ 2.367,00) gravado com outro texto', () => {
    expect(sameBankEntryText('CRED PIX QR COD DIN', 'RECEBIMENTO PIX')).toBe(true);
    expect(sameBankEntryText('RECEBIMENTO PIX', 'CRED PIX CHAVE')).toBe(true);
  });
  it('dois recebimentos iguais no mesmo dia continuam entrando (um para um)', () => {
    const pool = ['CRED PIX QR COD DIN'];
    const novos = ['RECEBIMENTO PIX', 'RECEBIMENTO PIX'].filter(t => { const i = pool.findIndex(o => sameBankEntryText(o, t)); if (i < 0) return true; pool.splice(i, 1); return false; });
    expect(novos).toEqual(['RECEBIMENTO PIX']);
  });
  it('não confunde recebimento com envio nem com depósito', () => {
    expect(sameBankEntryText('CRED PIX QR COD DIN', 'PIX ENVIADO')).toBe(false);
    expect(sameBankEntryText('CRED PIX CHAVE', 'DEPOSITO DINH LOTERICO')).toBe(false);
  });
});
