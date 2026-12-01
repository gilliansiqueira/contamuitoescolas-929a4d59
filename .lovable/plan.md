# Agência One — Fluxo Diário de dezembro tratando dias futuros como realizados

## O que foi confirmado
- O extrato do Bradesco enviado em 27/11 e 01/12 traz lançamentos com data futura: liquidação de cobrança de R$ 6.760,00 em 02/12 e dois "Gastos cartão de crédito" (R$ 957,11 + R$ 1.936,62) em 10/12.
- A plataforma usa a data mais distante do extrato (10/12) como fim do realizado. Por isso aparece "Realizado até 10/12" e "saldo conferido em 10/12", mesmo estando em 01/12.
- Com isso, as previsões de 01/12 a 10/12 somem do Saldo Projetado, entre elas a saída de R$ 54.586,61 de 04/12 e R$ 7.644,39 de 10/12 (as entradas de R$ 2.638,90 e R$ 27.965,20 também saem).
- Resultado: o Saldo Projetado fecha em R$ 119.563,58 (positivo). O correto é perto de R$ 84 mil, ou seja, o mês fecha cerca de R$ 5,7 mil negativo, como vocês esperam.

## Correção
1. O fim do realizado passa a ser no máximo hoje (01/12). Lançamentos do extrato com data futura não empurram mais esse limite.
2. Lançamentos futuros do extrato viram previsão do seu dia:
   - saídas futuras (cartão de 10/12) substituem só as contas a pagar previstas do mesmo período, sem duplicar, como já é a regra;
   - a entrada de R$ 6.760,00 de 02/12 aparece como entrada prevista, não realizada.
3. O "saldo bancário conferido" usa só saldos com data até hoje.
4. A regra é única no motor central e vale para o Fluxo Diário, Dashboard e fechamento previsto de todas as empresas. Nenhum lançamento é apagado.

## Conferência
- Abrir o Fluxo Diário de dezembro da Agência One: linha "Realizado até 01/12", saída de R$ 54.586,61 em 04/12 contando no projetado, fechamento perto de R$ 84 mil.
- Conferir outra empresa com extrato só até hoje para garantir que nada muda.

## Detalhes técnicos
- Corte do realizado: `min(maxBankDate, hoje)` no `bankCashflowEngine`/`projectionEngine`; linhas `data > hoje` entram pelo caminho de débitos futuros existente (substituição de contas a pagar por intervalo); créditos futuros como projetados.
- Âncora do saldo conferido filtrada por `data <= hoje`.
- Teste novo: extrato com débito em hoje+9 não estende o corte e não remove previsão anterior a ele.
