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

import { suggestPunchesFromReason as sug } from '@/lib/teamTime/schedule';
describe('sugestão pelas justificativas da Gisley', () => {
  it.each([
    [['08:58', '12:36', '18:57'], 'esqueci de bater a volta do almoço 13h36', ['08:58', '12:36', '13:36', '18:57']],
    [['09:04', '14:35', '18:59'], 'esqueci de bater a volta do almoço 15h35', ['09:04', '14:35', '15:35', '18:59']],
    [['09:05', '13:19', '14:20'], 'esqueci de bater a saída 18h55', ['09:05', '13:19', '14:20', '18:55']],
    [['09:05', '15:12', '19:14'], 'esqueci de bater volta do almoço 16:12', ['09:05', '15:12', '16:12', '19:14']],
    [['08:58', '12:14', '13:17'], 'esqueci de bater a saída 18h45', ['08:58', '12:14', '13:17', '18:45']],
    [['13:16', '14:16', '19:03'], 'esqueci de bater a entrada 9h05', ['09:05', '13:16', '14:16', '19:03']],
  ])('%s + "%s"', (m, motivo, esperado) => expect(sug(m, motivo)).toEqual(esperado));
  it('motivo sem horário não sugere', () => expect(sug(['08:00', '12:00', '13:00'], 'atestado médico')).toBeNull());
});
