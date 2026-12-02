# Manaus Centro – valores absurdos no Fluxo Bancário

## O que encontrei
Em 01/12 foi enviado o arquivo "Recebimentos stone manaus centro 01.12.csv" na conta **SICREDI**. Não é um extrato bancário: é o relatório de vendas da Stone. A leitura transformou os valores em números gigantes (ex.: R$ 999.000.000,00 em 14/11). São 35 lançamentos de 03/10 a 30/11, somando cerca de R$ 9,8 bilhões, nenhum conciliado. É isso que gera os valores absurdos e a diferença de saldo.

## O que vou fazer
1. Excluir esse arquivo e os 35 lançamentos dele (exclusão completa, sem deixar sobras), mais qualquer saldo gravado por ele.
2. Conferir de novo o saldo do SICREDI de Manaus Centro contra o último extrato verdadeiro e confirmar que a diferença sumiu.
3. Bloquear na importação: arquivos de vendas/recebimentos de maquininha (Stone etc.) e lançamentos com valor fora de qualquer proporção passam a ser recusados com aviso claro, em vez de gravados.
4. Teste para essa proteção.

## Detalhes técnicos
- Import `74e6baa7-76ec-492e-bce6-257ba7155eae` (bank_statement_imports) → delete em cascata de bank_transactions/bank_balances ligados.
- Guarda em `supabase/functions/bank-statement-import`: detectar cabeçalhos de relatório de vendas de adquirente e valores > limite plausível; bloquear antes de gravar.
