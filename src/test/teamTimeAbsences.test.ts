import { describe, it, expect } from 'vitest';
import { hoursFromDays } from '@/lib/teamTime/payroll';
import { applyIgnoredPunches } from '@/lib/teamTime/schedule';

const day = (dia: string, o: Partial<{ faltaDia: boolean; atestado: boolean; extraMin: number }> = {}) =>
  ({ dia, faltaDia: false, faltaMin: 0, extraMin: 0, justificada: false, ...o });

describe('faltas com e sem atestado', () => {
  it('falta sem atestado conta o dia e 1 DSR por semana', () => {
    const r = hoursFromDays([day('2026-11-03', { faltaDia: true }), day('2026-11-05', { faltaDia: true }), day('2026-11-11', { faltaDia: true })]);
    expect(r.faltas).toBe(3);
    expect(r.dsr).toBe(2);
  });
  it('falta com atestado não desconta dia nem DSR', () => {
    const r = hoursFromDays([day('2026-11-03', { faltaDia: true, atestado: true })]);
    expect(r.faltas).toBeNull();
    expect(r.dsr).toBeNull();
  });
});

describe('sábado trabalhado', () => {
  it('Thauane 07/11: 08:51–14:46 com batida ignorada vira 5h55 de extra 50%', () => {
    const d = applyIgnoredPunches({ employee_external_id: 'x', dia: '2026-11-07', horario_previsto: null, primeira_marcacao: '08:51', ultima_marcacao: '14:46',
      marcacoes: ['08:51', '08:56', '14:46'], horas_trabalhadas: null, horas_extras: '00:05', situacao: 'incompleta', ocorrencia: 'Marcações Incorretas', synced_at: '' }, ['08:56'], null);
    expect(d.horas_extras).toBe('05:55');
    expect(hoursFromDays([day('2026-11-07', { extraMin: 355 })]).he50).toBe(355);
  });
});
