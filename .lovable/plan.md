# Itaú de Praia da Costa: correção do saldo conferido

## O que os extratos mostraram
- De 03/11 a 08/12, todos os lançamentos do Itaú na plataforma batem um a um com o OFX (mesma data e valor). Não falta nem sobra nenhum.
- Os saldos diários do PDF fecham exatamente com a soma dos lançamentos, inclusive entre 13/11 e 16/11 (20.122,54 → 22.244,93). A diferença de R$ 323,78 que apontei antes não existe: foi erro meu na conferência anterior.
- O único erro real está no saldo de partida que gravei em 08/12: R$ 29.027,52, quando o extrato mostra R$ 29.026,69 (R$ 0,83 a mais).
- Os 6 lançamentos de 09/12 e 10/12 (R$ 7.204,14 no total) ainda não estão na plataforma. O saldo de 09/12 no PDF é R$ 30.053,24.

## O que será feito
1. Corrigir o saldo conferido do Itaú em 08/12 para R$ 29.026,69.
2. Conferir de novo, dia a dia, o saldo da plataforma contra o PDF de 03/11 a 08/12 (deve dar diferença zero).
3. Não importar os dias 09 e 10/12 por conta própria: a equipe importa o OFX normalmente na tela do Fluxo Bancário, e a plataforma reaproveita o que já existe sem duplicar.

## Detalhes técnicos
- Atualizar `bank_account_balances` (conta Itaú de Praia da Costa, data 2026-12-08, origem manual): `saldo_conta` 29027.52 → 29026.69.
- Nenhuma mudança de código ou de lançamentos.
