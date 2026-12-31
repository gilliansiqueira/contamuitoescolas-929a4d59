# Cartões pendentes: ver um por um em Movimentações, em lote nas Pendências e na aba Cartões

## O que você vai ver

### 1. Movimentações — cartões um por um
- Novo botão **"Cartões a baixar (N)"** no topo de Movimentações. Ao clicar, a tabela troca para uma lista só de cartões, de todos os depósitos, sem precisar abrir depósito por depósito.
 Cada linha é um cartão, com: data do depósito e conta, data da venda, **Stone ID inteiro ou NSU/CV da Rede** (com botão de copiar), **Final do cartão** quando fornecido, bandeira, produto, parcela, valor líquido, situação e os botões **Baixei**, **Justificar** e **Reabrir**.
- Filtros rápidos: **Em aberto**, **Com erro / justificados** (mostra motivo, observação e quem marcou) e **Todos**; busca por Stone ID ou pelo final.
- Seleção de vários cartões para baixar ou justificar de uma vez, como já existe dentro do depósito.
- A lista dentro de cada depósito (botão "Cartões: X de Y baixados") continua igual, ganhando a coluna **Final**.

Sobre o final: na Stone, mostrar os quatro últimos dígitos do código com o rótulo **Final do Stone ID**, sem apresentá-los como número do cartão. Na Rede, a planilha de Bairro Alto traz o número mascarado do cartão: mostrar somente os quatro últimos dígitos em **Final do cartão**. Quando não houver essa informação, mostrar um traço, sem inventar.

### 2. Pendências (Central) — em lote, com flechinha
- Os cartões deixam de aparecer soltos e passam a aparecer como **um lote por depósito ligado à planilha**, por exemplo:

```text
> Lote de cartões Visa Crédito · 28/12 · Stone      Total R$ 2.000,00 · Baixado R$ 400,00 · Pendente R$ 1.600,00 (7 cartões)
```

- A flechinha abre o lote e mostra só os cartões que formam os R$ 1.600,00: venda, Stone ID, final, parcela, valor e, quando houver, motivo e observação.
- O valor que conta nas pendências da empresa é o **pendente do lote** (R$ 1.600,00), nunca o depósito inteiro. O número de pendências continua contando cartão por cartão, como hoje, para não mudar o fechamento do dia.
- A planilha exportada de pendências passa a trazer as colunas Stone ID e Final para as linhas de cartão.

### 3. Aba Cartões
- Os números do resumo ("Cartões a baixar") viram clicáveis e abrem a mesma lista em lotes, com a flechinha, mais um atalho "Abrir em Movimentações".

### 4. Sem refazer o controle
- Tudo que foi marcado (baixado ou justificado, com motivo e observação) fica gravado por cartão e continua valendo quando uma planilha nova é enviada — isso já é assim no servidor; o que faltava era uma tela para enxergar. Cartão justificado por erro continua na lista de pendentes, marcado com o motivo, até ser baixado.

## O que não muda
- Nenhum valor financeiro, saldo, conciliação já feita ou cálculo. É só conferência.
- Regras do fechamento do dia e da justificativa obrigatória.
- Depósitos anteriores a 18/12/2026 seguem do jeito antigo.

## Alcance por maquininha
- Incluir **Stone e Rede no mesmo trabalho**, conforme sua confirmação, nas três telas. São Carlos e Bairro Alto serão os exemplos de conferência.
- A vinculação atual usa apenas recebimentos Stone. Ampliar para a Rede, lendo o status de pagamento e os identificadores da planilha, sem misturar recebimentos de maquininhas diferentes.
- Na Rede, usar **NSU/CV**, estabelecimento, parcela e datas para identificar o recebimento e preservar as baixas nos reenvios. O número mascarado não deve ser exposto inteiro.
- Vincular os cartões ao depósito somente quando a correspondência for segura. Havendo ambiguidade ou falta de planilha, manter a pendência do depósito e explicar por que ele ainda não abriu em cartões.
- Se um grupo cobrir vários depósitos, mostrar um único lote para esse grupo, com as contas e depósitos envolvidos, sem repetir cartões nem o valor pendente.

## Conferência antes de entregar
- Testes das regras de agrupamento: lote de R$ 2.000,00 com R$ 400,00 baixados mostra pendente de R$ 1.600,00 e só os cartões em aberto; cartão justificado aparece com motivo; lote todo baixado some.
- Comparar os totais de São Carlos entre Movimentações, Pendências e aba Cartões (mesma quantidade e mesmo valor nas três).
- Repetir a conferência em Bairro Alto com a Rede; testar status “paga”, NSU/CV, final real do cartão, reenvio preservando baixas e separação Stone × Rede. Confirmar que um grupo com vários depósitos não duplica pendências.
- Abrir as três telas com uma conta de teste temporária, dar baixa em um cartão, conferir que o lote diminui e desfazer.

## Detalhes técnicos
- Ampliar a normalização de recebimentos e `_card_refresh_coverage` para a Rede, preservando o comportamento Stone, as checagens de acesso e a data inicial de 18/12/2026. Incluir adquirente nas chaves de agrupamento e validar a identidade estável usada pelas baixas antes de atualizar a cobertura existente.
- Ler o status da Rede de `raw.status` e o final de `raw['número do cartão']`; os exemplos consultados têm `situacao` vazio, embora `raw.status` seja “paga”. Nunca reutilizar a regra do final do Stone ID como final real da Rede.
- Banco (aditivo, sem alterar funções em uso pelo site publicado):
  - nova `card_pending_cards(_school, _until)` SECURITY DEFINER, mesma checagem de equipe das funções de cartão: devolve por cartão `card_row_id, group_id, deposit_id, deposit_date, account_name, nsu, data_venda, bandeira, forma, parcela, liquido, status, reason_id, note, settled_by_email, settled_at` e, por lote, `lot_total`, `lot_settled`, `lot_open`, `lot_cards`;
  - nova `get_management_reconciliation_backlog_v2(_day)` com o mesmo filtro de carteira/`can_see_school`/`recon_ignorar_pendencias` da atual, acrescentando `kind, card_row_id, group_id, nsu, lot_total, lot_settled`; a função atual fica intacta.
  - `recon_pending_items` e `close_recon_day` não mudam.
- Regras puras em `src/lib/cardLots.ts` (`groupCardLots`, `cardFinal`), com testes em `src/test/cardLots.test.ts`.
- Telas: `CardPendingList.tsx` (lista um por um, reutilizando a tabela de `CardDepositCards.tsx`, que passa a ser exportada com a coluna Final); `CardLotRow.tsx` (lote com flechinha) usado em `ReconciliationBacklog.tsx` e `CardSheetsPanel.tsx`; botão/visão em `BankTransactionsTable.tsx`; `useCardCoverage.ts` com `usePendingCards`; `useManagementPortfolio.ts` passa a chamar a v2; `exportPendencias.ts` com Stone ID e Final.
- Regra registrada no AGENTS.md do Fluxo Bancário.
