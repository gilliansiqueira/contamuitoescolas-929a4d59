# Ativar o Fluxo Bancário em Praia da Costa e Manaus Centro

## Situação atual (conferida agora)
- Praia da Costa e Manaus Centro estão "em conferência": o Fluxo Diário e o Dashboard ainda usam a planilha.
- Nas duas, o mês de início é setembro/2026 e os extratos estão sincronizados até 09/12.
- Ainda não existe saldo inicial gravado em nenhuma das duas. As empresas já ativas, como Manaus Laranjeiras, têm esse saldo.

## O que será feito
1. **Repetir as conferências que a tela de ativação faz, para cada empresa:**
   - O saldo inicial é o saldo dos bancos em 31/08, somando as contas ativas.
   - As movimentações precisam bater com o extrato.
   - O saldo inicial não pode ter diferença.
   - O saldo final precisa bater, ou ter só uma diferença pequena.
   - Nenhum lançamento pode ficar em "A classificar".
2. **Se tudo passar, ativar:**
   - Fluxo Diário e Dashboard passam a usar o Fluxo Bancário.
   - O saldo inicial é gravado.
   - Fica registrado no histórico de alterações quem ativou.
3. **Se alguma conferência falhar, não ativar aquela empresa.** Vou mostrar exatamente quais lançamentos ou diferenças impedem a ativação. Em Manaus Centro isso pode acontecer pela diferença já conhecida de R$ 3.521,48 no Bradesco.
4. **Mostrar, antes e depois, o saldo de hoje e a Receita e a Despesa de novembro de cada empresa.**

## O que não muda
- Nenhum lançamento é alterado ou apagado.
- Os lançamentos manuais continuam valendo.
- É possível voltar para a planilha a qualquer momento, pelo botão "Pausar" na tela do Fluxo Bancário.
- Os 134 lançamentos do Bradesco de Manaus Centro continuam pendentes de conciliação, mas isso não impede a ativação.

## Detalhes técnicos
- A conferência segue a regra do `ok` do ActivationPreview: `movOk && iniDiff===0 && (fimOk||fimSmall) && aClass.length===0`.
- O saldo inicial (`bankIni`) usa `accountBalances` das contas ativas no dia anterior a `start_month`.
- O update grava em `school_data_sources`: `status='ativo'`, `dashboard_source='fluxo_caixa'`, `daily_flow_source='fluxo_caixa'` e `opening_balance=bankIni`.
- Também é inserida uma linha em `audit_log` com `action='fonte_fluxo_caixa'`, igual ao que `useSetDataSourceStatus` faz.
- Sem migração e sem mudança de código.
