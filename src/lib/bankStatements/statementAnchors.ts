import type { BankAccount, BalanceAnchor } from './bankCashflowEngine';

/** Extrato com saldo impresso, como vem de `bank_statement_imports`. */
export interface AnchorImport {
  id: string; account_id: string; periodo_fim: string | null; created_at: string;
  saldo_final_informado: number | string | null;
  saldo_aplicado_informado?: number | string | null;
  saldo_retido_informado?: number | string | null;
}

/** Dia (horário de Brasília) em que o extrato foi enviado. */
const spDay = (ts: string) => new Date(new Date(ts).getTime() - 3 * 3600_000).toISOString().slice(0, 10);
export const prevDay = (d: string) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); };
const txKey = (importId: string, data: string) => `${importId}|${data}`;

/**
 * Dia em que o saldo impresso no extrato vale. Arquivo com lançamentos agendados (ex.: Bradesco com fatura
 * do mês seguinte) termina numa data futura, mas o saldo é o do dia em que foi baixado — nunca depois do envio.
 */
export function statementBalanceDay(periodoFim: string, createdAt: string): string {
  const sent = spDay(createdAt);
  return periodoFim > sent ? sent : periodoFim;
}
const balDay = (i: AnchorImport) => statementBalanceDay(i.periodo_fim!, i.created_at);

/**
 * Extratos que ainda podem decidir o saldo oficial de cada conta e que foram baixados no próprio
 * dia em que terminam: só para eles é preciso saber se trouxeram lançamento desse dia.
 * Como só o extrato mais recente vale e um extrato "do dia aberto" recua no máximo um dia,
 * bastam os extratos que terminam no último dia da conta ou na véspera — a lista fica pequena
 * mesmo em empresas com centenas de extratos (antes a consulta passava de 1.000 linhas e era cortada).
 */
export function openDayCandidates(imps: AnchorImport[]): AnchorImport[] {
  const lastByAccount = new Map<string, string>();
  for (const i of imps) {
    if (!i.periodo_fim) continue;
    const cur = lastByAccount.get(i.account_id);
    if (!cur || balDay(i) > cur) lastByAccount.set(i.account_id, balDay(i));
  }
  return imps.filter(i => {
    if (!i.periodo_fim || spDay(i.created_at) !== balDay(i)) return false;
    return balDay(i) >= prevDay(lastByAccount.get(i.account_id)!);
  });
}

/**
 * Saldo oficial (âncora) de cada conta: o do extrato mais recente.
 * `txOnEndDay` traz "extrato|dia" para cada candidato de `openDayCandidates` que tem lançamento
 * no dia em que termina. Sem lançamento do dia, o saldo impresso é do fim do dia anterior.
 * `imps` deve vir em ordem de envio (o último enviado vence na mesma data).
 */
export function withLatestAnchors(
  accounts: BankAccount[], imps: AnchorImport[], investAccounts: Set<string>, txOnEndDay: Set<string>,
): BankAccount[] {
  const shifted = new Set(openDayCandidates(imps).filter(i => !txOnEndDay.has(txKey(i.id, balDay(i)))).map(i => i.id));
  return accounts.map(a => {
    const byDate = new Map<string, BalanceAnchor>();
    for (const i of imps) {
      if (i.account_id !== a.id || !i.periodo_fim) continue;
      const retido = Number(i.saldo_retido_informado ?? 0);
      const conta = Number(i.saldo_final_informado);
      // Conta com aplicação automática e arquivo sem o aplicado: vale o saldo em conta impresso; o aplicado segue calculado.
      const aplicadoCalc = (!!a.has_auto_invest || investAccounts.has(a.id)) && i.saldo_aplicado_informado == null;
      // Total com aplicação informado (ex.: Bradesco soma CDB no saldo do arquivo) vale também sem aplicação automática.
      const total = i.saldo_aplicado_informado != null ? Number(i.saldo_aplicado_informado) : conta;
      const dataAnchor = shifted.has(i.id) ? prevDay(balDay(i)) : balDay(i);
      // Cheques retidos pelo banco: já estão nos lançamentos, então somam ao saldo disponível.
      byDate.set(dataAnchor, { id: i.id, data: dataAnchor, saldo_conta: Math.round((conta + retido) * 100) / 100, saldo_aplicado: aplicadoCalc ? 0 : Math.round((total - conta) * 100) / 100, retido, aplicado_calc: aplicadoCalc });
    }
    // Só o extrato mais recente vale como saldo oficial. Saldos de extratos anteriores costumam ser
    // "fotos" do meio do dia (o banco ainda lança depois), e usá-los criava diferenças falsas.
    const latest = [...byDate.values()].sort((x, y) => y.data.localeCompare(x.data))[0];
    return { ...a, anchors: latest ? [latest] : [] };
  });
}

export const anchorTxKey = txKey;

const cents = (v: number) => Math.round(Number(v) * 100);
/**
 * Saldo do banco que já conta lançamentos com data depois do fim do extrato (Caixa baixada no sábado com débito
 * datado de segunda; Clínica Aniella, 19/12). Só vale quando fecha em centavos: aí o saldo do fim do período é o
 * calculado, e a comparação deixa de acusar diferença falsa. Sem fechamento exato (ex.: agendados do Bradesco, que
 * não estão no saldo) devolve null e o saldo informado continua valendo no dia do envio.
 */
export function balanceBeforeLaterRows(
  calcAtEnd: number, informed: number, later: { data: string; tipo: string; valor: number }[],
): { day: string; saldoNoFim: number } | null {
  if (cents(calcAtEnd) === cents(informed) || !later.length) return null;
  const byDay = new Map<string, number>();
  for (const r of later) byDay.set(r.data, (byDay.get(r.data) ?? 0) + (r.tipo === 'entrada' ? 1 : -1) * cents(r.valor));
  let acc = cents(calcAtEnd);
  for (const day of [...byDay.keys()].sort()) {
    acc += byDay.get(day)!;
    if (acc === cents(informed)) return { day, saldoNoFim: cents(calcAtEnd) / 100 };
  }
  return null;
}
