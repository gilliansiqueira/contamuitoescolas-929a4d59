import { describe, it, expect } from 'vitest';
import { applyIgnoredPunches, parsePunches } from '@/lib/teamTime/schedule';
import type { TeamDaily } from '@/hooks/useTeamTime';

const day = (marcacoes: string[]): TeamDaily => ({ employee_external_id: 'e1', dia: '2026-11-10', horario_previsto: '08:00 12:00 13:00 17:00', primeira_marcacao: marcacoes[0] ?? null, ultima_marcacao: marcacoes.at(-1) ?? null, marcacoes, horas_trabalhadas: '03:00', horas_extras: null, situacao: 'incompleta', ocorrencia: 'Marcações Incorretas', synced_at: '' });

describe('batidas corrigidas na plataforma', () => {
  it('batida incluída completa o dia e recalcula extras', () => {
    const r = applyIgnoredPunches(day(['08:00', '12:00', '13:00']), null, null, ['08:00', '12:00', '13:00', '18:00']);
    expect(r.horas_trabalhadas).toBe('09:00');
    expect(r.horas_extras).toBe('01:00');
    expect(r.corrigido).toBe(true);
    expect(r.batidas_originais).toEqual(['08:00', '12:00', '13:00']);
  });
  it('saída antecipada vira horas devidas', () => {
    const r = applyIgnoredPunches(day(['08:00', '12:00', '13:00', '17:00']), null, null, ['08:00', '12:00', '13:00', '16:00']);
    expect(r.horas_trabalhadas).toBe('07:00');
    expect(r.ocorrencia).toMatch(/Faltas 01:00/);
  });
  it('sem correção mantém as batidas do PontoFopag', () => {
    const r = applyIgnoredPunches(day(['08:00', '12:00', '13:00']), null, null, null);
    expect(r.marcacoes).toEqual(['08:00', '12:00', '13:00']);
    expect(r.corrigido).toBeUndefined();
  });
  it('recusa horários fora de ordem', () => {
    expect(parsePunches('08:00 07:00')).toBeNull();
    expect(parsePunches('8:00 12:00')).toEqual(['08:00', '12:00']);
  });
});
