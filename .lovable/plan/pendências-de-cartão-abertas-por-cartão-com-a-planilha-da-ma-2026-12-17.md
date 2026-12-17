# Pendências de cartão abertas por cartão, com a planilha da maquininha

## Objetivo

Hoje cada depósito de cartão do extrato fica pendente pelo valor total. O plano faz a planilha de recebimentos da maquininha abrir esse depósito em cartões: a pendência passa a ser só o que ainda não foi baixado, cartão por cartão, e o dia não fecha enquanto isso não for feito.

## O que os dados mostram hoje (desde outubro/2026)

- 777 depósitos de cartão pendentes, que correspondem a cerca de 2.645 cartões.
- 28 empresas já sobem a planilha de recebimentos da Stone; ela traz cartão por cartão, com dia do pagamento, código da maquininha, situação (Pago, Aberto, Agendado) e tipo (Venda, Cancelamento, Chargeback, Cobrança etc.).
- O extrato traz o depósito agrupado: por bandeira na conta Stone e por crédito/débito quando a Stone paga direto no banco.
- Em 366 de 610 dias a soma dos cartões pagos fecha em centavos com os depósitos do dia. Os outros 244 ainda não têm causa confirmada.
- 16 das 45 planilhas da Stone foram gravadas com colunas trocadas; o conteúdo original de cada linha está guardado.

## Como vai funcionar para a equipe

1. A equipe sobe o extrato e a planilha de recebimentos, como já faz na aba Cartões.
2. A plataforma liga os depósitos de cartão de cada dia aos cartões pagos da planilha (mesmo dia e mesma maquininha). Quando a soma fecha, o depósito fica "coberto pela planilha".
3. Depósito coberto deixa de contar como pendência. No lugar dele contam os cartões ainda não baixados, com quantidade e valor: "Faltam 4 de 11 cartões — R$ 1.230,00".
4. Em cada depósito a equipe abre a lista de cartões e marca cada um como baixado (com opção de selecionar vários) ou justifica com um motivo da lista já existente.
5. Quando todos os cartões do depósito estão baixados ou justificados, o depósito fica conciliado sozinho, com registro de quem baixou e quando.
6. Depósito de cartão sem planilha, ou cuja soma não fecha, continua pendente pelo valor total, com aviso "Falta a planilha de recebimentos" ou com a diferença e as linhas que a causam.

## Como vai aparecer na tela

Fluxo Bancário › Movimentações — o depósito continua sendo uma linha só, com o valor do extrato, e ganha um selo e uma lista que abre embaixo:

```text
Data   Descrição                          Valor       Situação
01/12  Stone Pagamento Crédito            5.249,28    Cartões: 7 de 11 baixados  [v]
         Venda 28/11  Mastercard  Crédito 2/6   484,57   [x] baixado por Tamires 02/12
         Venda 30/11  Visa        Débito  1/1   330,48   [ ] Baixei   Justificar
         Venda 30/11  Elo         Crédito 1/3   512,00   [ ] Baixei   Justificar
         ...                                             [Marcar selecionados]
01/12  Recebimento vendas - Visa          857,09      Falta a planilha de recebimentos
02/12  Recebimento vendas - Mastercard    535,68      Não fecha com a planilha: -12,40  [ver linhas]
03/12  PIX recebido - Maria               300,00      Pendente (como hoje)
```

- Com planilha e tudo baixado: a linha aparece como conciliada, com "11 de 11 cartões".
- Os cartões nunca viram linhas soltas na tabela nem somam nos totais de entradas; ficam sempre dentro do depósito.
- O filtro "Pendentes" mostra os depósitos com cartão em aberto, sem planilha ou com diferença.

Resumo de pendências da empresa (topo do Fluxo Bancário e fechamento do dia):

```text
Pendências até 03/12
  Lançamentos do extrato ........ 6      R$ 4.120,00
  Cartões a baixar .............. 9      R$ 3.310,55   (em 3 depósitos)
  Depósitos sem planilha ........ 2      R$ 1.392,77
Fechar o dia: bloqueado — faltam 9 cartões e 2 planilhas
```

Central (carteira e pendências anteriores): o número de pendências de cada empresa passa a ser lançamentos do extrato + cartões em aberto + depósitos sem planilha, com o detalhe ao passar o mouse; na lista de pendências anteriores cada cartão aparece com data, bandeira, valor e o depósito a que pertence.

Aba Cartões: cada planilha enviada mostra quantos cartões ligou a depósitos, quantos já foram baixados e quais dias ficaram sem depósito correspondente.

## Garantias pedidas

- Sem duplicar: um depósito conta ou pelo total (sem planilha) ou pelos cartões em aberto (com planilha), nunca pelos dois. Cada cartão só pode pertencer a um depósito e cada depósito a uma cobertura.
- Obrigatório: o fechamento do dia fica travado enquanto existir depósito de cartão sem planilha ou cartão sem baixa nem justificativa, mostrando exatamente o que falta.
- Nada se perde: reenviar ou substituir a planilha preserva as baixas já marcadas; excluir a planilha devolve o depósito para pendente pelo total.
- Mesma conta em todo lugar: tabela de movimentações, fechamento do dia, Central (bolinha, pendências anteriores, carteira) usam uma única regra de contagem.
- Sem alterar números financeiros: receitas, saldos, Dashboard e Fluxo Diário continuam vindo só do extrato; os cartões servem apenas para conferência e baixa. A opção de não contar pendências (Contorno) continua valendo.

## Etapas

1. Investigar os 244 dias que não fecham e classificar as causas (antecipação, ajustes, virada de dia, planilha parcial), para definir a regra de ligação com base nos casos reais.
2. Corrigir as 16 planilhas gravadas com colunas trocadas, relendo o conteúdo original, e passar a bloquear na conferência planilhas em que líquido, bruto e taxa não fazem sentido entre si.
3. Criar a regra de ligação depósito × cartões e a contagem única de pendências.
4. Tela: lista de cartões dentro do depósito, baixa cartão por cartão, justificativa, e avisos de planilha faltando ou diferença.
5. Travar o fechamento do dia e atualizar os números da Central.
6. Aplicar aos depósitos já pendentes desde 01/10/2026 e conferir empresa por empresa que o total não some nem duplique.
7. Estender às outras maquininhas com planilha (Rede, PagSeguro, Getnet, Sicredi, Asaas) depois de conferir o formato de cada uma; até lá seguem como hoje.

## Detalhes técnicos

- Regra pura e testada em `src/lib/cardDepositMatch.ts`: agrupa por empresa, dia e código da maquininha; soma só linhas "Pago" (vendas positivas, cancelamentos/chargebacks/cobranças negativos); tolerância de centavos; só linhas "Venda" exigem baixa, as demais aparecem como ajuste. Testes com casos reais (ex.: 01/12, depósito de R$ 5.249,28 = 11 cartões; 632,93 + 1.618,72 + 476,22 = 7 cartões).
- Tabelas novas, com acesso só da equipe (is_admin + acesso à empresa) e política RESTRICTIVE `can_see_school`:
  - `card_deposit_coverage`: um registro por depósito do extrato (único por `bank_transaction_id`), com grupo, total da planilha, total do banco e diferença.
  - `card_row_settlements`: estado da baixa por cartão, com chave estável (empresa, adquirente, `row_key`), autor, data, motivo e observação — separado de `card_sheet_rows` para sobreviver a reimportações.
- Função única `recon_pending_items(_school, _ate)` devolve depósitos pendentes não cobertos mais cartões em aberto; `close_recon_day`, `get_management_daily_status`, `get_management_portfolio` e `get_management_reconciliation_backlog` passam a usá-la. Antes de alterar, conferir as demais funções que leem pendências (`ensure_daily_tasks`, `_refresh_report_progress`, `run_weekly_mgmt_reminders`).
- A cobertura é recalculada no servidor ao gravar extrato ou planilha e ao excluir qualquer um dos dois; o depósito recebe `recon_status='conciliado'` com `recon_source='planilha_cartao'` somente quando todos os cartões estão resolvidos, e volta a pendente se a cobertura deixar de existir. Mês fechado não é alterado.
- Identificação do depósito de cartão por descrição ("Recebimento vendas", "Recebível de Cartão", "Stone Pagamento Crédito/Débito"), sem usar sinal ou valor para classificar.
- `cardSheetParse.ts`: validação bruto − taxa ≈ líquido na conferência; correção das 16 planilhas por atualização de dados a partir de `raw`, com cópia do estado anterior.
- Registro das regras em `src/components/fluxo-bancario/AGENTS.md`.

## Ideias opcionais

- Aviso na Central quando uma empresa tem depósito de cartão há mais de 2 dias sem planilha.
- Baixa automática do cartão quando o relatório do Sponte/Omni já mostrar o recebimento.
