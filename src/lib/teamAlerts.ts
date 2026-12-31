/** Regras dos avisos da equipe (sem nenhum cálculo financeiro). */
export const OLD_PENDENCY_DAYS = 5;
export const MANAGER_LATE_LIMIT = 3;
export const INACTIVE_HOUR = 14;

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to.slice(0, 10) + 'T00:00:00Z') - Date.parse(from.slice(0, 10) + 'T00:00:00Z')) / 86400000);
}

/** Pendências de conciliação com mais de 5 dias, agrupadas por empresa. */
export function oldPendencies(backlog: { school_id: string; data: string }[], today: string, minDays = OLD_PENDENCY_DAYS) {
  const m = new Map<string, { count: number; oldestDays: number }>();
  for (const b of backlog) {
    const d = daysBetween(b.data, today);
    if (!(d > minDays)) continue;
    const cur = m.get(b.school_id) ?? { count: 0, oldestDays: 0 };
    cur.count += 1; cur.oldestDays = Math.max(cur.oldestDays, d);
    m.set(b.school_id, cur);
  }
  return m;
}

/** Situação do relatório: atrasado, perto do prazo (≤2 dias) ou nada. */
export function reportAlert(dueDate: string | null, today: string, delivered: boolean): { kind: 'late' | 'soon'; days: number } | null {
  if (!dueDate || delivered) return null;
  const d = daysBetween(today, dueDate);
  if (d < 0) return { kind: 'late', days: -d };
  if (d <= 2) return { kind: 'soon', days: d };
  return null;
}

export function isOverdueRequest(r: { prazo: string | null; status: string }, today: string) {
  return !!r.prazo && r.status !== 'resolvido' && r.prazo < today;
}

/** Alerta para gestora: sem atividade até 14h ou 3+ empresas atrasadas. */
export function managerAlerts(person: string, lateSchools: number, lastActivityDay: string | null, today: string, hourSP: number) {
  const out: string[] = [];
  if (hourSP >= INACTIVE_HOUR && lastActivityDay !== today) out.push(`${person} está sem atividade hoje até as ${INACTIVE_HOUR}h`);
  if (lateSchools >= MANAGER_LATE_LIMIT) out.push(`${person} acumula ${lateSchools} empresas atrasadas`);
  return out;
}

export function hourSaoPaulo(now = new Date()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }).format(now)) % 24;
}

export function activityDaySP(ts: string | null) {
  if (!ts) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(ts));
}

export interface ScoreInput {
  school_id: string; responsible_user_id: string | null; report_delivered: boolean; last_activity_at: string | null;
}
export interface ScoreRow {
  userId: string; schools: number; onTime: number; late: number; oldPend: number; delivered: number; doneToday: number; lastActivityDay: string | null;
}

/** Placar por responsável de carteira. */
export function buildScoreboard(
  rows: ScoreInput[],
  daily: Map<string, { recon_pending: number; reconciled_today: number; imports_today: number }>,
  old: Map<string, { count: number }>,
  reportLate: boolean,
): ScoreRow[] {
  const m = new Map<string, ScoreRow>();
  for (const r of rows) {
    if (!r.responsible_user_id) continue;
    const s = m.get(r.responsible_user_id) ?? { userId: r.responsible_user_id, schools: 0, onTime: 0, late: 0, oldPend: 0, delivered: 0, doneToday: 0, lastActivityDay: null };
    const d = daily.get(r.school_id);
    const o = old.get(r.school_id)?.count ?? 0;
    const isLate = (d?.recon_pending ?? 0) > 0 || o > 0 || (reportLate && !r.report_delivered);
    s.schools += 1; if (isLate) s.late += 1; else s.onTime += 1;
    s.oldPend += o; if (r.report_delivered) s.delivered += 1;
    s.doneToday += (d?.reconciled_today ?? 0) + (d?.imports_today ?? 0);
    const day = activityDaySP(r.last_activity_at);
    if (day && (!s.lastActivityDay || day > s.lastActivityDay)) s.lastActivityDay = day;
    m.set(r.responsible_user_id, s);
  }
  return [...m.values()];
}

/** Tarefa com horário (ex.: "09:00:00") que já passou e não foi marcada. */
export function isTimedTaskOverdue(t: { due_time: string | null; status: string }, minutesSP: number) {
  if (!t.due_time || t.status !== 'open') return false;
  const [h, m] = t.due_time.split(':').map(Number);
  return minutesSP >= h * 60 + (m || 0);
}

export function minutesSaoPaulo(now = new Date()) {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(now).split(':').map(Number);
  return (h % 24) * 60 + m;
}

/** Avisos de dinheiro (saldo e contas a pagar) de UMA pessoa: recebe só os dados da carteira dela. */
export interface MoneyAlertInput {
  payToday: { schoolId: string; schoolName: string; valor: number }[];
  scheduleToday: { schoolId: string; schoolName: string; valor: number }[];
  notPaid: { schoolId: string; schoolName: string; valor: number }[];
  cashRisks: { schoolId: string; schoolName: string; firstNegativeDate: string; minBalance: number }[];
  staleStatements: { schoolId: string; schoolName: string }[];
}
export type MoneyAlert = { key: string; tone: 'late' | 'warn'; schoolId: string; text: string };

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

function groupSum(items: { schoolId: string; schoolName: string; valor: number }[]) {
  const m = new Map<string, { name: string; n: number; total: number }>();
  for (const i of items) {
    const g = m.get(i.schoolId) ?? { name: i.schoolName, n: 0, total: 0 };
    g.n += 1; g.total += i.valor; m.set(i.schoolId, g);
  }
  return m;
}

export function moneyAlerts(d: MoneyAlertInput): MoneyAlert[] {
  const out: MoneyAlert[] = [];
  for (const r of d.cashRisks) out.push({ key: `cash-${r.schoolId}`, tone: 'late', schoolId: r.schoolId, text: `${r.schoolName}: saldo previsto negativo em ${dm(r.firstNegativeDate)} (menor saldo ${brl(r.minBalance)})` });
  for (const s of d.staleStatements) out.push({ key: `stmt-${s.schoolId}`, tone: 'warn', schoolId: s.schoolId, text: `${s.schoolName}: extrato do último dia útil ainda não chegou — saldo desatualizado` });
  for (const [id, g] of groupSum(d.notPaid)) out.push({ key: `notpaid-${id}`, tone: 'late', schoolId: id, text: `${g.name}: ${g.n} conta(s) vencida(s) sem saída no extrato (${brl(g.total)})` });
  for (const [id, g] of groupSum(d.payToday)) out.push({ key: `pay-${id}`, tone: 'warn', schoolId: id, text: `${g.name}: ${g.n} conta(s) vencem hoje (${brl(g.total)})` });
  for (const [id, g] of groupSum(d.scheduleToday)) out.push({ key: `sched-${id}`, tone: 'warn', schoolId: id, text: `${g.name}: ${g.n} conta(s) para agendar hoje (${brl(g.total)})` });
  return out;
}

/** Avisos da integração bancária via API: falha na última leitura e certificado vencendo em até 30 dias. */
export function bankApiAlerts(
  conns: { id: string; school_id: string; enabled: boolean; last_error: string | null; cert_expires_at: string | null }[],
  schoolName: Map<string, string>, today: string,
): MoneyAlert[] {
  const out: MoneyAlert[] = [];
  const t0 = new Date(`${today}T12:00:00Z`).getTime();
  for (const c of conns) {
    if (!c.enabled) continue;
    const nome = schoolName.get(c.school_id) ?? 'Empresa';
    if (c.last_error) out.push({ key: `bankapi-err-${c.id}`, tone: 'late', schoolId: c.school_id, text: `${nome}: leitura automática do Banco Inter falhou — conferir a integração` });
    if (c.cert_expires_at) {
      const dias = Math.floor((new Date(c.cert_expires_at).getTime() - t0) / 864e5);
      if (dias <= 30) out.push({ key: `bankapi-cert-${c.id}`, tone: dias < 0 ? 'late' : 'warn', schoolId: c.school_id, text: dias < 0 ? `${nome}: certificado do Banco Inter vencido — pedir novo ao cliente` : `${nome}: certificado do Banco Inter vence em ${dias} dia(s)` });
    }
  }
  return out;
}

/** Envio ao Tiny/Olist ligado mas sem autorização: avisa para autorizar de novo (senão o envio para em silêncio). */
export function erpAlerts(
  conns: { id: string; school_id: string; enabled: boolean; authorized: boolean; last_error: string | null }[],
  schoolName: Map<string, string>,
): MoneyAlert[] {
  return conns.filter(c => c.enabled && (!c.authorized || !!c.last_error)).map(c => ({
    key: `erp-${c.id}`, tone: 'late' as const, schoolId: c.school_id,
    text: `${schoolName.get(c.school_id) ?? 'Empresa'}: ${!c.authorized ? 'Tiny desconectado — autorizar de novo na integração Olist' : 'envio ao Tiny falhou — conferir a integração Olist'}`,
  }));
}

/** Só as empresas da carteira da pessoa entram nos avisos — evita bagunça entre carteiras. */
export function onlyMine<T extends { schoolId?: string }>(alerts: T[], mySchoolIds: Iterable<string>): T[] {
  const set = new Set(mySchoolIds);
  return alerts.filter(a => !a.schoolId || set.has(a.schoolId));
}

/** Tarefas da aba Tarefas abertas para a pessoa com prazo até hoje (ex.: lembrete semanal da obra). */
export function myTaskAlerts(
  tasks: { id: string; title: string; assignee_id: string; status: string; due_date: string | null; school_id: string | null }[],
  uid: string | undefined, today: string,
): MoneyAlert[] {
  return tasks.filter(t => uid && t.assignee_id === uid && t.status !== 'concluida' && !!t.due_date && t.due_date <= today)
    .map(t => ({ key: `task-${t.id}`, tone: (t.due_date! < today ? 'late' : 'warn') as 'late' | 'warn', schoolId: t.school_id ?? undefined, text: `Tarefa: ${t.title}` }));
}

/** Planilha de cartões do dia ainda não enviada (tarefa automática `planilha_cartoes` em aberto). Obrigatória todo dia útil. */
export function cardSheetAlerts(
  tasks: { school_id: string; task_key?: string | null; status: string }[], schoolName: Map<string, string>,
): MoneyAlert[] {
  return tasks.filter(t => t.task_key === 'planilha_cartoes' && t.status === 'open').map(t => ({
    key: `cards-${t.school_id}`, tone: 'late' as const, schoolId: t.school_id,
    text: `${schoolName.get(t.school_id) ?? 'Empresa'}: falta enviar a planilha de cartões de hoje — obrigatória todos os dias, como o extrato`,
  }));
}
