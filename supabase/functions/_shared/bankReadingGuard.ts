/** Reading controls shared by file preview and server confirmation; never classify money. */
export const MAX_BANK_FILE_VALUE = 100_000_000;
const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/^"|"$/g, '');

export function bankReadingIssue(headers: unknown[][], rows: { valor?: unknown; data?: unknown }[] = []): string | undefined {
  const sales = headers.slice(0, 30).some(row => {
    const cells = row.map(norm);
    const has = (re: RegExp) => cells.some(c => re.test(c));
    return has(/^(data|dt).*venda/) && has(/valor.*(bruto|liquido)/) &&
      has(/stone\s*id|\bnsu\b|bandeira|mdr|antecipacao/) &&
      has(/parcela|produto|data.*(vencimento|pagamento)|mdr/);
  });
  if (sales) return 'Este arquivo é um relatório de vendas/recebimentos de cartão, não um extrato bancário. Envie-o na aba Cartões; para movimentar a conta, use o extrato do banco.';
  const bad = rows.findIndex(row => !Number.isFinite(Number(row.valor)) || Math.abs(Number(row.valor)) > MAX_BANK_FILE_VALUE);
  if (bad >= 0) {
    const row = rows[bad];
    return `Lançamento ${bad + 1}${row.data ? ` (${row.data})` : ''}: valor inválido ou acima de R$ 100.000.000,00. Confira a coluna e os separadores decimais do arquivo. Nada foi importado.`;
  }
  return undefined;
}

export function assertBankReading(headers: unknown[][], rows: { valor?: unknown; data?: unknown }[] = []): void {
  const issue = bankReadingIssue(headers, rows);
  if (issue) throw new Error(issue);
}