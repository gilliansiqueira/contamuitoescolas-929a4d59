# São Chico: saldos das contas mudam ao atualizar a página

## O que encontrei

Os lançamentos gravados de São Chico estão corretos. Somando saldo inicial e movimentos, as quatro contas fecham exatamente com o saldo impresso no último extrato enviado (15/12):

| Conta | Saldo correto em 15/12 |
|---|---|
| Inter | R$ 17.825,54 |
| Asaas | R$ 15.434,80 |
| Itaú | R$ 10.554,63 |
| Stone | R$ 0,00 |

O problema está na tela, não nos dados. Para decidir a data do saldo conferido, a tela verifica se cada extrato trouxe lançamentos do próprio dia em que foi baixado. Essa verificação busca todos os extratos da empresa de uma vez, e em São Chico ela devolve 1.324 linhas. O banco de dados entrega no máximo 1.000 por consulta, sem ordem fixa, então a cada atualização um pedaço diferente fica de fora.

Quando a linha que fica de fora é do extrato de 15/12 do Itaú ou do Inter (cada um só tem 1 lançamento nesse dia), a tela entende que o saldo impresso é do fim do dia 14/12 e soma os lançamentos de 15/12 outra vez:

| Conta | Valor certo | Valor errado que aparece às vezes |
|---|---|---|
| Itaú | R$ 10.554,63 | R$ 20.554,63 |
| Inter | R$ 17.825,54 | R$ 18.211,30 |

O Asaas não oscila porque tem 6 lançamentos no dia.

Outras empresas passam do mesmo limite e podem ter a mesma oscilação: Farmácia Magistral (3.457 linhas), Fazenda Rio Grande (1.171), Pinhais (1.055) e Uberlândia Santa Mônica (1.017). Lauro de Freitas, Boa Vista e Uberlândia Centro estão perto de chegar lá.

## O que vou fazer

1. Corrigir a verificação para que nunca dependa do limite de linhas: conferir só os extratos que podem valer como saldo oficial de cada conta (os mais recentes), perguntando exatamente "este extrato tem lançamento no dia em que termina?", com leitura completa.
2. Manter a regra atual sem mudança: extrato baixado no próprio dia e sem lançamento daquele dia continua valendo como saldo do dia anterior; extrato com lançamento do dia vale para o próprio dia.
3. Criar um teste automático com mais de 1.000 lançamentos para garantir que o saldo conferido sai sempre igual.
4. Conferir na tela, com uma conta temporária de teste, atualizando a página várias vezes em São Chico e na Farmácia Magistral, que os saldos ficam fixos e iguais aos extratos. A conta temporária é removida ao final.

Nenhum lançamento, conciliação ou saldo gravado será alterado. A correção afeta o saldo por conta do Fluxo Bancário, o saldo conferido do Dashboard e do Fluxo Diário, a Central e o Relatório mensal, que usam a mesma leitura.

## Detalhes técnicos

- Arquivo: `src/hooks/useBankPilot.ts`, função `fetchBankAccounts`. A consulta `bank_transactions.select('import_id, data').in('import_id', …).in('data', …)` não tem ordenação nem paginação e é cortada em 1.000 linhas.
- Mudança: extrair a escolha da âncora para uma função pura (em `src/lib/bankStatements/`), reduzir os candidatos aos extratos das datas finais mais recentes de cada conta e buscar a existência de lançamento por par (extrato, dia) com paginação por `id` (`fetchAllRows`).
- Teste novo em `src/test/`, ao lado dos testes bancários existentes.
- Sem migração e sem alteração nos motores de cálculo (`ledgerEngine`, `projectionEngine`, `bankCashflowEngine`).
- Registrar a regra em `src/components/fluxo-bancario/AGENTS.md`.

## Depois de aprovado

A correção vale no endereço oficial depois de publicar.
