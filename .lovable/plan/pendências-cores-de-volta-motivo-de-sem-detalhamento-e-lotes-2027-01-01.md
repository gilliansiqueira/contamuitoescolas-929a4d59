# Pendências: cores de volta, motivo de "sem detalhamento" e lotes de cartão desde setembro

## O que encontrei

**Cores das entradas e saídas**
- Sumiram quando a lista de pendências passou a mostrar os lotes de cartão: a linha comum foi reescrita sem a cor. Antes, entrada era verde e saída vermelha (com o sinal de menos).

**Bairro Alto: 22/12 abre, 28/12 não**
- O detalhamento do dia 28/12 **está** na plataforma, mas a planilha da Rede foi enviada no próprio dia 28/12 e traz os 33 recebimentos desse dia com situação **"Aberto"** (ainda não pago). A regra atual só abre lote com recebimento "Pago" (ou "Agendado" com a data já vencida).
- Os valores fecham certinho: os 33 cartões somam R$ 12.986,91, igual aos três depósitos do dia (R$ 913,90 + R$ 5.356,28 + R$ 6.716,73).
- Dias 29/12 e 30/12: não há nenhuma linha de planilha para esses dias — aqui realmente falta enviar.
- Dias 18 a 24/12: planilha com situação "Pago", por isso abrem.
- Hoje a tela de Pendências não diz nada disso; o depósito aparece como uma linha comum.

**Todas as empresas desde setembro**
- O detalhamento por cartão só vale a partir de 18/12/2026 (data fixa).
- Depósitos de cartão ainda pendentes antes disso: setembro 85 (11 empresas), outubro 231 (24), novembro 610 (37), dezembro 1.267 (53).
- Dessas empresas com pendência, têm planilha Stone ou Rede no mês: 7 em setembro, 15 em outubro, 24 em novembro, 25 em dezembro. As demais não têm planilha nenhuma no mês.

## O que vou fazer

### 1. Cores
- Entrada em verde e saída em vermelho com sinal de menos, como era.
- Valor do lote de cartões e de cada cartão dentro dele em verde (são entradas); o "Pendente R$ …" do lote continua em destaque.

### 2. Motivo quando o depósito de cartão não está detalhado
Todo depósito de cartão pendente sem lote passa a mostrar, na própria linha da tela de Pendências, um selo com o motivo:
- **Planilha não enviada** — não há planilha de recebimentos para esse dia.
- **Planilha como "Aberto" e valor não confere** — a planilha ainda marca "Aberto" e a soma não bate com o extrato; informa a data do envio e pede a planilha atualizada.
- **Maquininha sem detalhamento** — a planilha é de maquininha que não é Stone nem Rede.
- **Valores não fecham** — há planilha paga no dia, mas a soma não bate com o depósito (mostra a diferença).
- No topo de cada empresa, um resumo: "X lotes detalhados · Y depósitos de cartão sem detalhamento", com filtro para ver só os sem detalhamento.
- O mesmo motivo entra como coluna nos dois arquivos Excel das pendências.

### 3. Planilha "Aberto" que já entrou no extrato
- Quando a planilha traz o recebimento como "Aberto", mas o depósito já está no extrato **no mesmo dia e com o valor batendo** (mesma tolerância de centavos usada hoje), o lote abre com o detalhamento normalmente — é só atraso no status da planilha.
- O lote mostra um aviso discreto: "Planilha ainda marca Aberto; confirmado pelo extrato".
- Sem depósito correspondente no extrato, ou com valor diferente, "Aberto" continua sem abrir lote e aparece o selo do item 2.
- Recebimento "Pago" tem prioridade: o "Aberto" só é usado para o que sobrou sem ligação.
- Com isso, o dia 28/12 de Bairro Alto abre em lotes (33 cartões, R$ 12.986,91).

### 4. Lotes de cartão desde 01/09/2026, em todas as empresas
- A ligação depósito × planilha passa a valer desde 01/09/2026, para toda empresa com planilha Stone ou Rede no período.
- **Antes de 18/12:** só abre em lote o depósito que **ainda está pendente**. Depósito já conciliado continua resolvido e não reaparece — o trabalho já feito não volta como pendência.
- **Antes de 18/12:** conciliar o depósito inteiro do jeito antigo continua valendo e tira o lote da lista; baixar cartão por cartão também passa a ser possível.
- **A partir de 18/12:** nada muda (cartão sem baixa segue pendente mesmo com depósito conciliado; fechamento do dia travado).
- O fechamento de dias anteriores a 18/12 não ganha trava nova.
- Contagem: cada depósito antigo já era uma pendência; ao virar lote continua sendo uma, então os totais não saltam.
- Empresas sem planilha seguem com o depósito inteiro pendente, agora com o selo "Planilha não enviada".
- Depois de aplicar, recalculo a ligação de todas as empresas e confiro que a quantidade e o valor de pendências por empresa não mudaram (só a forma de mostrar).

### 5. Conferência
- Bairro Alto: 22/12 em lote; 28/12 em lote pelo extrato; 29 e 30/12 com "Planilha não enviada".
- Uma empresa com pendência de setembro com planilha e outra sem.
- Cores conferidas na tela da Central e no Fluxo Bancário.

## Não muda
- Nenhum valor financeiro, saldo, conciliação já feita ou cálculo. É só conferência e apresentação.
- Situação "Aberto" sozinha não é tratada como pagamento: só vale quando o extrato confirma a entrada com o mesmo valor.

## Detalhes técnicos
- `CardLotRow.tsx` (`BacklogItems`, `CardLotRow`): restaurar `text-success`/`text-destructive`; selo de motivo nas linhas `sem detalhamento`.
- Migração: `card_recon_start()` → `2026-09-01`; nova `card_settle_required_from()` = `2026-12-18` usada por `close_recon_day`, `_card_sync_deposit_status` e pela regra "cartão pendente mesmo com depósito conciliado" em `recon_pending_items`.
- `_card_refresh_coverage`: para datas anteriores a 18/12 entram só depósitos com `recon_status='pendente'`; conferir tempo de execução nas empresas maiores e nos gatilhos de extrato.
- `_card_refresh_coverage`: segunda passada, depois das chaves atuais, incluindo linhas `situacao='Aberto'` com `data_pagamento <= hoje` ainda sem grupo, com as mesmas chaves e tolerância; cobertura grava `nivel` com sufixo `_aberto` para o aviso. `card_row_paid()` não muda.
- `recon_pending_items` e `get_management_reconciliation_backlog_v2`: novo campo `card_detail_status` (`sem_planilha`, `planilha_aberta`, `outra_maquininha`, `nao_fecha`) + data do envio e diferença; retirar a condição `has_sheet` do selo para valer em todas as empresas.
- `CARD_RECON_START` em `cardDeposit.ts`, textos de `CardSheetsPanel.tsx`, `useCardCoverage.ts` (`_from`), `exportPendencias.ts`.
- Função pura em `cardLots.ts` para o texto do motivo, com testes; teste de que lotes antigos não alteram `countPendingUnits`.
- Atualizar memória `funcionalidades/cartoes-baixa-por-planilha.md` e `src/components/fluxo-bancario/AGENTS.md`.
