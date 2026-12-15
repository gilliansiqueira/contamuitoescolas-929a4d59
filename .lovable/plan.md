# Ativar o Fluxo Bancário em Praia da Costa e Manaus Centro

## O que encontrei

- Nenhuma das duas está ativada. As duas continuam "Em conferência", usando a planilha no Dashboard e no Fluxo Diário, e não há nenhum registro de ativação no histórico delas.
- O botão "Aprovar e ativar" aparecer na tela não significa que está ligado: ele é o botão para ligar. Quando a empresa está ativa, no lugar dele aparece "Pausar e voltar para a planilha".
- Por isso os valores não sincronizaram: enquanto a situação não for "Ativo", os lançamentos do banco não vão para o Dashboard nem para o Fluxo Diário.
- Praia da Costa: não há mais nada em "A classificar" desde outubro. Falta só repetir as conferências de saldo e movimento da tela de ativação.
- Manaus Centro: 3 Pix enviados do Asaas para a Santoro Ensino de Idiomas seguem em "A classificar" e travam o botão:
  - 09/12 R$ 452,52
  - 13/12 R$ 1.035,09
  - 13/12 R$ 452,52 (este tem um "Estorno de transação via Pix" de R$ 452,52 no mesmo dia, na mesma conta)
  - Nenhum deles tem a entrada correspondente em outra conta de Manaus Centro.

## O que vou fazer

1. Praia da Costa
   - Repetir as mesmas conferências da tela (saldo inicial de 30/09, movimento de outubro, saldo final de outubro, nada a classificar).
   - Se passarem, ativar: Dashboard e Fluxo Diário passam a usar o Fluxo Bancário a partir de outubro, com o saldo inicial do banco, e o registro fica no histórico.
   - Se alguma não passar, não ativo e informo o valor e a conta exata da diferença.

2. Manaus Centro
   - Marcar os 3 Pix para a Santoro como operação (mexem só no Caixa, nunca em Receita/Despesa). Se depois o extrato da conta de destino chegar, eles podem ser ligados como transferência normalmente.
   - Conferir como o estorno de R$ 452,52 de 13/12 está classificado e, se estiver como receita, marcá-lo também como operação, para anular o Pix devolvido sem inflar a receita.
   - Repetir as conferências e ativar se passarem; se não, informar a diferença exata (inclusive a do Bradesco, que estava em aberto).

3. Conferir depois da ativação que o Dashboard e o Fluxo Diário das duas mostram os lançamentos do banco a partir de outubro.

## Detalhes técnicos

- Estado atual em `school_data_sources`: as duas com `status='em_conferencia'`, `dashboard_source`/`daily_flow_source='planilha'`, `start_month='2026-10'`, `opening_balance` vazio; `audit_log` sem `fonte_fluxo_caixa` para elas.
- Conferência: script com os motores oficiais (`projectEntries`, `applyCashflowOverlay`, `buildMonthMovement`, `computeSaldoInicial`, `accountBalances`), mesma regra do `ActivationPreview` (`movOk && iniDiff===0 && (fimOk||fimSmall) && aClass.length===0`). Nenhuma regra nova.
- Ativação: `status='ativo'`, fontes `'fluxo_caixa'`, `opening_balance=bankIni`, mais linha em `audit_log` (`action='fonte_fluxo_caixa'`), igual ao `useSetDataSourceStatus`.
- Pix da Santoro: `movement_kind='operacao'` nas 3 linhas de `bank_transactions` (caminho já previsto: gera `tipo_nome='Operação'`), sem alterar valor, data ou sentido.
- Sem mudança de código nem de estrutura do banco.
