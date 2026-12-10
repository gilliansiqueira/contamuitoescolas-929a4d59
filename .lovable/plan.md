# Pareamento automático de repasses entre contas da mesma empresa

## O que acontece hoje (conferido agora)
- Quando o dinheiro sai de uma conta da empresa e entra em outra no mesmo dia (por exemplo, Stone → Inter), a plataforma só junta os dois lados se um deles tiver um nome cadastrado como "transferência própria". Além disso, isso só acontece quando o extrato é importado pela tela.
- Desde novembro:
  - 30 pares desse tipo estão com os dois lados pendentes, somando 18 empresas. Exemplos: Wizard Leme (Pix House → Wizard) e FULL Ensino de Idiomas.
  - 123 lançamentos já foram reconhecidos como transferência, mas continuam pendentes de conciliação.
- Transferências pareadas já ficam fora de Receita, Despesa e Resultado. O problema real é a poluição das pendências e o risco de algum lado ser classificado errado.

## Por que transferência e não "Ignorar"
"Ignorar" tiraria o valor também do saldo de cada conta. Com isso, o saldo da Stone e o do Inter deixariam de bater com os extratos. Marcando como transferência entre contas:
- o valor sai de uma conta e entra na outra;
- o total do Caixa não muda;
- nada entra em Receita ou Despesa.

É o mesmo tratamento que já funciona hoje nos relatórios e no Fluxo Diário.

## O que será feito
1. **Juntar os dois lados automaticamente** quando todas estas condições forem verdadeiras:
   - mesma empresa, contas diferentes, mesmo dia, mesmo valor e sentidos opostos;
   - nenhum dos dois lados já tem par, nem é aplicação ou resgate;
   - existe uma única combinação possível para esse valor naquele dia. Se houver duas ou mais, nada é feito;
   - há prova no texto: o nome ou o CNPJ da própria empresa ou do titular da conta, um nome já cadastrado como transferência própria, ou o nome do outro banco.

   A prova no texto é necessária porque existem casos reais de valores iguais que não são repasse. Exemplo: "DEB PIX CH" × "Maria Altiva", que é pagamento de uma pessoa.
2. **Conciliar o par automaticamente**, registrado como conciliação automática no histórico. Assim ele não aparece nas pendências.
3. **Funcionar em qualquer forma de envio do extrato** (arquivo, integração ou API), e também quando o segundo lado chega dias depois em outro extrato.
4. **Aplicar uma vez no que já existe:**
   - conciliar os 123 lançamentos de transferência que já estão pareados;
   - parear os casos pendentes que passarem nas mesmas condições, guardando uma cópia do estado anterior;
   - mostrar a lista por empresa do que foi pareado e do que ficou de fora, com o motivo.
5. **Conferir que nada mudou nos números:** antes e depois, para algumas empresas afetadas, comparar Receita, Despesa, Resultado de novembro e dezembro e o saldo de cada conta. Os valores precisam ser idênticos.

## O que não muda
- Lançamentos que a equipe já conciliou ou classificou manualmente não são alterados.
- O botão de desfazer o par continua funcionando.
- Venda no cartão que entra na Stone continua sendo Receita normalmente. Só o repasse para outra conta vira transferência.

## Detalhes técnicos
- Será criada uma função SQL `bank_auto_pair_transfer(_tx uuid)`, chamada por um gatilho AFTER INSERT em `bank_transactions`. Ela procura a contraparte única pelas regras acima e grava `movement_kind='transferencia'`, `transfer_pair_id` e `recon_status='conciliado'` com `recon_source='auto_transfer'` nos dois lados.
- `sync_bank_cashflow_tx` já ignora lançamentos com par.
- A prova textual usa normalização igual à de `detectOwnTransfer`, com `bank_own_transfer_names`, `company_entities.cnpj`/titular da conta e o nome do banco da contraparte.
- Regras puras para testes, espelhando a regra do SQL: `findTransferCounterpart` em `bankCashflowEngine.ts`, com testes no vitest para: sem prova, ambíguo, contas iguais, aplicação e um caso válido.
- Backfill único por `run_sql`, com backup em `bank_tx_dup_backup` ou em tabela equivalente.
- A regra será registrada em `src/components/fluxo-bancario/AGENTS.md`.
