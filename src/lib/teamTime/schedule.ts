/** Horário corrigido pela super_admin: recalcula extras/atrasos a partir das batidas (regras puras). */
import type { TeamDaily } from '@/hooks/useTeamTime';

const RE = /^\d{1,2}:\d{2}$/;
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
/** Tolerância diária (CLT art. 58 §1º): até 10 min não geram extra nem atraso. */
export const TOLERANCIA_MIN = 10;

export function pairsMinutes(times: string[]): number | null {
  const t = times.filter(x => RE.test(x));
  if (t.length < 2 || t.length % 2) return null;
  let s = 0;
  for (let i = 0; i < t.length; i += 2) s += toMin(t[i + 1]) - toMin(t[i]);
  return s;
}

export function parseSchedule(s?: string | null): string[] | null {
  const t = (s ?? '').trim().split(/\s+/).filter(x => RE.test(x));
  return pairsMinutes(t) ? t : null;
}

export function applyScheduleOverride(d: TeamDaily, override?: string | null): TeamDaily {
  const sched = parseSchedule(override);
  if (!sched) return folgaTrabalhada(d);
  const base = { ...d, horario_previsto: sched.join(' ') };
  const marc = d.marcacoes ?? [];
  if (!marc.length) return base; // sem batida: falta/feriado/atestado seguem as regras atuais
  const semFaltas = (d.ocorrencia ?? '').replace(/Faltas\s+\d+:\d{2}(\s*\([^)]*\))?/i, '').trim() || null;
  const worked = pairsMinutes(marc);
  if (worked == null) return { ...base, horas_extras: null, ocorrencia: semFaltas };
  const diff = worked - pairsMinutes(sched)!;
  if (diff > TOLERANCIA_MIN) return { ...base, horas_extras: hhmm(diff), ocorrencia: semFaltas, situacao: d.situacao === 'incompleta' ? d.situacao : 'hora_extra' };
  if (diff < -TOLERANCIA_MIN) return { ...base, horas_extras: null, ocorrencia: `Faltas ${hhmm(-diff)} (horário corrigido)` };
  return { ...base, horas_extras: null, ocorrencia: semFaltas, situacao: d.situacao === 'incompleta' ? d.situacao : 'regular' };
}

/** Dia sem horário previsto (sábado/folga) com batidas em pares: todo o tempo trabalhado é extra. */
export function folgaTrabalhada(d: TeamDaily): TeamDaily {
  if (parseSchedule(d.horario_previsto)) return d;
  const worked = pairsMinutes(d.marcacoes ?? []);
  if (!worked || worked <= 0) return d;
  const ocorr = (d.ocorrencia ?? '').replace(/Marca[çc][õo]es Incorretas/i, '').trim() || null;
  return { ...d, horas_trabalhadas: hhmm(worked), horas_extras: hhmm(worked), ocorrencia: ocorr, situacao: 'hora_extra' };
}

/** Batidas desconsideradas pela super_admin: removidas antes do cálculo, que é refeito pelo horário vigente. */
export function applyIgnoredPunches(d: TeamDaily, ignored?: string[] | null, override?: string | null, corrected?: string[] | null): TeamDaily {
  if (corrected?.length) return applyCorrectedPunches(d, corrected, override);
  if (!ignored?.length) return applyScheduleOverride(d, override);
  const marc = (d.marcacoes ?? []).filter(t => !ignored.includes(t));
  const ocorr = (d.ocorrencia ?? '').replace(/Marca[çc][õo]es Incorretas/i, '').trim() || null;
  const base: TeamDaily = { ...d, marcacoes: marc, ocorrencia: ocorr, primeira_marcacao: marc[0] ?? null, ultima_marcacao: marc[marc.length - 1] ?? null,
    situacao: pairsMinutes(marc) != null && d.situacao === 'incompleta' ? 'regular' : d.situacao } as TeamDaily;
  return applyScheduleOverride(base, override || d.horario_previsto);
}

export function parsePunches(s?: string | null): string[] | null {
  const raw = (s ?? '').trim().split(/[\s,;·]+/).filter(Boolean);
  if (!raw.length || raw.some(x => !RE.test(x) || toMin(x) >= 24 * 60 || Number(x.split(':')[1]) > 59)) return null;
  const t = raw.map(x => hhmm(toMin(x)));
  for (let i = 1; i < t.length; i++) if (toMin(t[i]) <= toMin(t[i - 1])) return null;
  return t;
}

/** Batidas corrigidas na plataforma (super_admin): substituem as do PontoFopag e o dia é recalculado pelo horário vigente. */
export function applyCorrectedPunches(d: TeamDaily, corrected: string[], override?: string | null): TeamDaily {
  const marc = [...corrected];
  const worked = pairsMinutes(marc);
  const ocorr = (d.ocorrencia ?? '').replace(/Marca[çc][õo]es Incorretas/i, '').trim() || null;
  const base: TeamDaily = { ...d, marcacoes: marc, batidas_originais: d.marcacoes ?? [], corrigido: true, ocorrencia: ocorr,
    primeira_marcacao: marc[0] ?? null, ultima_marcacao: marc[marc.length - 1] ?? null,
    horas_trabalhadas: worked != null ? hhmm(worked) : null,
    situacao: worked == null ? 'incompleta' : (['incompleta', 'sem_marcacao', 'falta', 'inconsistencia'].includes(d.situacao) ? 'regular' : d.situacao) } as TeamDaily;
  return applyScheduleOverride(base, override || d.horario_previsto);
}

/** Correção já refletida no PontoFopag (mesmas batidas). */
export function sameAsOriginal(d: TeamDaily): boolean {
  return !!d.corrigido && (d.batidas_originais ?? []).join(' ') === (d.marcacoes ?? []).join(' ');
}

/** Sugere as batidas do dia a partir do horário escrito na justificativa (ex.: "13h36", "16:12"); null se não fechar em pares crescentes. */
export function suggestPunchesFromReason(marcacoes: string[] | null | undefined, motivo: string | null | undefined): string[] | null {
  const found = [...(motivo ?? '').matchAll(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})\b/gi)]
    .map(m => ({ h: Number(m[1]), m: Number(m[2]) })).filter(x => x.h < 24 && x.m < 60).map(x => hhmm(x.h * 60 + x.m));
  if (!found.length) return null;
  const all = [...new Set([...(marcacoes ?? []).filter(t => RE.test(t)).map(t => hhmm(toMin(t))), ...found])].sort((a, b) => toMin(a) - toMin(b));
  return pairsMinutes(all) != null ? all : null;
}
