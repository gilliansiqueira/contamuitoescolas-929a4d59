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

0. Extratos enviados pelo chat (se você mandar)
   - Ler cada arquivo com o mesmo leitor da tela de importação, comparar um a um com o que já está gravado e subir só o que for novo, sem repetir lançamentos, com o arquivo guardado e rastreável como qualquer importação.
   - Conferir o saldo de cada conta contra o saldo impresso no extrato e avisar qualquer diferença com data e valor.
   - Mande de preferência OFX (ou PDF/Excel do banco), dizendo de qual empresa e conta é cada um. O que mais ajuda: Manaus Centro, a conta que recebe os Pix do Asaas (Stone/Sicredi/Bradesco até 14/12); Praia da Costa, Itaú e demais contas até a data mais recente.

2. Manaus Centro
   - Com os extratos novos, os 3 Pix para a Santoro devem se ligar sozinhos à entrada na outra conta, como transferência.
   - Só se a entrada não aparecer em nenhuma conta: marcar o Pix como operação (mexe só no Caixa, nunca em Receita/Despesa).
   - Conferir como o estorno de R$ 452,52 de 13/12 está classificado e, se estiver como receita, marcá-lo como operação, para anular o Pix devolvido sem inflar a receita.
   - Repetir as conferências e ativar se passarem; se não, informar a diferença exata (inclusive a do Bradesco, que estava em aberto).

3. Conferir depois da ativação que o Dashboard e o Fluxo Diário das duas mostram os lançamentos do banco a partir de outubro.

## Detalhes técnicos

- Estado atual em `school_data_sources`: as duas com `status='em_conferencia'`, `dashboard_source`/`daily_flow_source='planilha'`, `start_month='2026-10'`, `opening_balance` vazio; `audit_log` sem `fonte_fluxo_caixa` para elas.
- Conferência: script com os motores oficiais (`projectEntries`, `applyCashflowOverlay`, `buildMonthMovement`, `computeSaldoInicial`, `accountBalances`), mesma regra do `ActivationPreview` (`movOk && iniDiff===0 && (fimOk||fimSmall) && aClass.length===0`). Nenhuma regra nova.
- Ativação: `status='ativo'`, fontes `'fluxo_caixa'`, `opening_balance=bankIni`, mais linha em `audit_log` (`action='fonte_fluxo_caixa'`), igual ao `useSetDataSourceStatus`.
- Pix da Santoro: `movement_kind='operacao'` nas 3 linhas de `bank_transactions` (caminho já previsto: gera `tipo_nome='Operação'`), sem alterar valor, data ou sentido.
- Importação pelo chat: `parseOFX`/leitores de `src/lib/bankStatements`, `computeDedupHashes`, `sameBankEntryText`, upload ao bucket `bank-statements` e gravação via `commit_verified_bank_import`; depois `autoTransferPairs` para formar os pares.
- Sem mudança de código nem de estrutura do banco.
