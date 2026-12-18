# Deixar visível onde marcar "Já foi paga" no Fluxo Diário

## O que encontrei

- A versão publicada no endereço oficial já contém a janela "Contas previstas" e o botão "Já foi paga".
- Hoje a janela só abre clicando exatamente no texto da data (primeira coluna). O resto da linha, incluindo o valor em "Saída Prevista", não é clicável e não há nenhum botão aparente.
- Nos registros de cliques do site oficial das últimas duas horas não há nenhum clique no texto da data do Fluxo Diário, e não há erro registrado. O mais provável é que o clique tenha caído na linha ou no valor, que não fazem nada. Não consegui confirmar isso com a sua conta; a primeira etapa da entrega é repetir o clique na tela publicada.

## O que vai mudar na tela

1. Botão em cada dia
   - Nos dias que têm contas a pagar previstas, aparece o botão "Ver contas (N)" ao lado da data, com a quantidade de contas em aberto.
   - Dias com contas já marcadas mostram também "N pagas", para dar acesso ao "Desfazer".
   - O valor da coluna "Saída Prevista" passa a abrir a mesma janela.
   - A data continua clicável.

2. Aviso no topo do Fluxo Diário
   - Texto: "N contas previstas em aberto neste período (R$ X). Y parecem já ter saído no extrato."
   - Botão "Conferir contas em aberto" abre uma lista única de todas as contas previstas do período, agrupadas por dia, com seleção em lote e o mesmo "Já foi paga".
   - Serve para casos como Dourados, em que quase todas as contas do mês foram antecipadas: marca tudo de uma vez e deixa de fora só a fatura do dia 25.
   - O aviso some quando não há contas previstas em aberto.

3. Celular
   - O cartão de cada dia ganha o mesmo botão "Ver contas (N)", visível, em vez de depender do toque no cabeçalho.

4. Visão do cliente
   - Continua sem botões de marcar ou desfazer. O aviso do topo e o botão "Conferir contas em aberto" aparecem só para a equipe; o cliente segue podendo abrir o dia para consultar.

## O que não muda

- Nenhum cálculo: a retirada da previsão continua vindo da mesma marcação e da mesma regra já testada.
- A plataforma continua só sugerindo o pagamento do extrato; nada é baixado sem confirmação.
- Realizado, saldo conferido e extratos não são alterados.

## Conferência antes de entregar

- Abrir Dourados, clicar em "Ver contas" de um dia e em "Conferir contas em aberto", no computador e no celular, sem confirmar nenhuma baixa real.
- Marcar e desfazer uma conta de teste em empresa temporária, conferindo que o "Previsto de fechamento" muda e volta.
- Conferir que a visão do cliente não mostra os botões de marcar.
- Publicar e repetir a abertura da janela no endereço oficial.

## Detalhes técnicos

- `src/components/DailyFlowTable.tsx`: contagem de contas em aberto e pagas por dia a partir de `adjustedProjectedEntries` e `paidPayableEntries` (mesmo filtro `isPayable` da janela, extraído para `src/lib/payablePayments.ts` para não duplicar regra); botão "Ver contas (N)" na célula da data (desktop) e no cartão (mobile); valor de "Saída Prevista" como botão; aviso no topo com `isAdmin`.
- `src/components/PayableDayDialog.tsx`: aceitar um intervalo (`dateFrom`/`dateTo`) além de um dia, agrupando por `dataProjetada`, com "Selecionar todas" geral e por dia.
- Contagem "parecem já ter saído no extrato": `suggestPayablePayment` + `usePayablePaymentOuts`, já existentes; só leitura.
- `src/test/payablePayments.test.ts`: teste da contagem por dia/período (em aberto x pagas) usando o filtro extraído.
- Sem migração e sem mudança em `projectionEngine`, `ledgerEngine`, `classificationUtils` ou `tipoMeta`.
