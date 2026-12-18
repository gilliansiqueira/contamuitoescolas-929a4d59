# Dourados: planilha de recebimentos enviada, mas depósitos de cartão sem abrir

## O que encontrei

A planilha foi gravada corretamente: "Recebimentos Stone Dourados.xlsx", enviada hoje às 09:54, com 332 linhas (01/12 a 18/12).

O problema está na ligação entre a planilha e o extrato:

- Os 7 depósitos de cartão de hoje (18/12) na conta Stone somam R$ 16.757,05.
- A planilha tem 30 linhas com pagamento em 18/12 que somam exatamente o mesmo valor, bandeira por bandeira (Elo 331,19; Amex 375,62; Visa 1.181,35; Mastercard 1.831,58; Visa 6.163,21; Mastercard 6.526,64; Débito 347,46).
- Só que, na planilha baixada de manhã, a Stone marca essas linhas como **"Agendado"** e não como "Pago". A plataforma só aceita linhas "Pago", então ignorou todas e mostrou "Falta a planilha de recebimentos".

Isso vai acontecer com qualquer empresa que baixar a planilha no mesmo dia do depósito, que é justamente a rotina.

## O que vou mudar

1. Linhas "Agendado" passam a valer quando a data de pagamento já chegou (hoje ou antes). Linhas agendadas para dias futuros continuam fora.
2. A ligação continua exigindo que a soma dos cartões feche com o depósito do extrato, então uma linha agendada que não foi paga não abre nenhum depósito por engano.
3. Linhas "Aberto" continuam fora (não mexo nelas).
4. O aviso na tela fica mais claro: quando a planilha foi enviada mas as linhas do dia não puderam ser usadas, a tela diz o motivo em vez de "Falta a planilha".
5. Refazer a ligação de todas as empresas depois da mudança.

## Conferência

- Dourados em 18/12: os 7 depósitos devem aparecer ligados a 29 cartões a baixar (30 linhas, uma é cancelamento de R$ 3,61 já descontado).
- A contagem de pendências até 17/12 não pode mudar em nenhuma empresa; a mudança aborta se mudar.
- Abrir o Fluxo Bancário de Dourados na prévia e ver o selo "Cartões: 0 de 29 baixados" e a lista de cartões.
- Nenhum valor financeiro é alterado; é só conferência.

## Detalhes técnicos

- Nova função `card_row_paid(situacao text, data_pagamento date)`: verdadeiro para 'Pago'/vazio, ou 'Agendado' com `data_pagamento <= (now() at time zone 'America/Sao_Paulo')::date`.
- Usar essa função em `_card_refresh_coverage`, `card_coverage_summary`, `card_group_cards` e conferir `recon_pending_items` (hoje repetem `coalesce(situacao,'Pago') = 'Pago'`).
- Migração com conferência que aborta se a contagem até 17/12 mudar; ao final, `_card_refresh_coverage` para cada empresa com planilha Stone.
- `CardDepositCards.tsx` / `cardDeposit.ts`: texto do estado sem ligação quando há linhas do dia em outra situação; teste em `src/test/cardDeposit.test.ts`.
- Registrar a regra em `src/components/fluxo-bancario/AGENTS.md`.
