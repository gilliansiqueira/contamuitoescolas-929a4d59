import { describe, it, expect } from 'vitest';
import { previousMonth, effectiveAbsences, computeBenefits } from '@/lib/teamTime/benefits';

describe('benefícios: faltas do mês anterior', () => {
  it('benefícios de dezembro descontam faltas de novembro; janeiro usa dezembro do ano anterior', () => {
    expect(previousMonth('2026-12')).toBe('2026-11');
    expect(previousMonth('2027-01')).toBe('2026-12');
  });
  it('ajuste manual para 0 falta remove o desconto', () => {
    const a = effectiveAbsences({ faltas: 2, atestados: 0 }, { faltas: 0 });
    expect(a).toEqual({ faltas: 0, atestados: 0 });
    const base = { diasUteis: 19, vrDiario: 35, vtDiario: 12, recebeVt: true, vtCartao: false, liquido: null };
    expect(computeBenefits({ ...base, ausencias: a.faltas + a.atestados }).vr).toBe(665);
    expect(computeBenefits({ ...base, ausencias: 2 }).vr).toBe(595);
  });
});
