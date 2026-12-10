# Praia da Costa — recebimentos "repetidos" e conferência de saldo

## O que encontrei
**Os recebimentos repetidos não são duplicidade.** Os casos de 04/12 (R$ 1.475,21) e 03/12 (R$ 90,72) são o mesmo dinheiro passando por duas contas:
1. A venda no cartão entra na Stone ("Recebimento vendas – Mastercard").
2. No mesmo dia, a Stone repassa o valor para o Itaú (saída "WL Excelência – Transferência" na Stone e "PIX RECEBIDO INFLUX" no Itaú).

A partir de 24/11, esse repasse já está marcado como transferência entre contas, então a receita conta só uma vez. A Stone zera todo dia por causa disso.

**Problema real encontrado:** entre 03/11 e 23/11, 9 desses repasses Stone → Itaú (R$ 19.470,37) foram classificados como "Receita" no Itaú e "Despesa" na Stone, em vez de transferência. Isso infla a Receita e a Despesa de novembro com o mesmo valor. O Resultado não muda, mas o faturamento e as despesas do mês aparecem maiores do que são.

**Saldos (comparando o saldo de cada extrato com os lançamentos da plataforma):**
- Asaas: bate certinho todos os dias.
- Sicoob: bate. As diferenças diárias de R$ 2.000,00, R$ 1.774,61, R$ 146,68 e R$ 1.581,60 se anulam no dia seguinte, porque o PDF mostra o saldo um dia antes ou depois.
- Stone: bate. O saldo do arquivo é do momento em que foi baixado, antes do repasse do dia.
- Itaú: **não bate.** O saldo informado nos arquivos OFX do Itaú oscila sem acompanhar os lançamentos (por exemplo, 12/09 mostra R$ 7.644,88 a menos sem nenhum lançamento no dia). Ou o arquivo informa o saldo de outra data, ou faltam lançamentos de alguns dias.
- Nenhuma conta tem saldo conferido gravado, por isso o fluxo diário automático ainda não tem ponto de partida.

## O que vou fazer
1. Reclassificar os 9 repasses Stone → Itaú de 03/11 a 23/11 como transferência entre contas (saem da Receita e da Despesa e continuam só no Caixa), com cópia de como estavam antes.
2. Conferir o Itaú dia a dia: comparar os lançamentos de 13/11 a 09/12 com o saldo de cada extrato, descobrindo se falta algum dia ou se o saldo do OFX é de outra data. Listo exatamente onde está a diferença.
3. Gravar o saldo conferido inicial de cada conta (Asaas, Sicoob, Stone e, depois do item 2, Itaú) numa data em que tudo bata, para liberar o fluxo diário automático.
4. Mostrar para você o saldo final por conta, a diferença (se sobrar alguma) e o valor de Receita/Despesa de novembro antes e depois.

## Detalhes técnicos
- `bank_transactions` pareadas (`transfer_pair_id`) com `movement_kind='normal'` e `model_item_id` Receita/Despesa → `movement_kind='transferencia'`, `model_item_id=null`.
- Saldo âncora em `bank_account_balances` usando `saldo_final_informado` da importação cuja data fecha com os lançamentos.
