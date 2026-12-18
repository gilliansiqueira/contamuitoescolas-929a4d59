import { describe, it, expect } from 'vitest';
import { effectiveReplaceCutoff, todayInSaoPaulo, replaceChoiceNote } from '@/lib/projectionReplace';
describe('effectiveReplaceCutoff', () => {
  it('começa na sexta antecipada quando o arquivo grava antes de hoje (São Carlos 05/11)', () => {
    expect(effectiveReplaceCutoff('2026-11-01', '2026-11-05', ['2026-10-30', '2026-11-03', '2026-11-05'])).toBe('2026-10-30');
  });
  it('mantém hoje como piso quando o arquivo não tem datas anteriores', () => {
    expect(effectiveReplaceCutoff('2026-11-01', '2026-11-05', ['2026-11-05', '2026-11-10'])).toBe('2026-11-05');
  });
  it('ignora contas antigas muito antes do corte', () => {
    expect(effectiveReplaceCutoff('2026-11-05', '2026-11-05', ['2026-09-01', '2026-11-06'])).toBe('2026-11-05');
  });
  it('substituir tudo continua igual', () => {
    expect(effectiveReplaceCutoff('0000-01-01', '2026-11-05', ['2026-10-30'])).toBe('0000-01-01');
  });
});
describe('effectiveReplaceCutoff – arquivo cobrindo o mês (Manaus Laranjeiras)', () => {
  it('cartão enviado em 25/11 com vendas diárias desde 03/11 substitui desde 03/11', () => {
    const dates = ['2026-11-03','2026-11-05','2026-11-10','2026-11-14','2026-11-17','2026-11-21','2026-11-24','2026-12-02'];
    expect(effectiveReplaceCutoff('2026-11-25', '2026-11-25', dates)).toBe('2026-11-03');
  });
});

describe('todayInSaoPaulo', () => {
  it('às 23h de Brasília ainda é o mesmo dia (em UTC já seria o dia seguinte)', () => {
    expect(todayInSaoPaulo(new Date('2026-12-18T02:00:00Z'))).toBe('2026-12-17');
  });
  it('durante o dia é a mesma data', () => {
    expect(todayInSaoPaulo(new Date('2026-12-17T19:52:00Z'))).toBe('2026-12-17');
  });
});
describe('replaceChoiceNote', () => {
  it('registra a opção mesmo quando nada foi removido', () => {
    expect(replaceChoiceNote('2026-12-18', 0, '2026-12-18')).toBe(' — substituiu 0 projeção(ões) a partir de 2026-12-18');
    expect(replaceChoiceNote(null, 0)).toContain('somou ao existente');
    expect(replaceChoiceNote('0000-01-01', 12)).toContain('substituiu a projeção inteira (12');
  });
});
