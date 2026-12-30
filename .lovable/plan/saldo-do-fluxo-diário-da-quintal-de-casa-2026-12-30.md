# Saldo do Fluxo Diário da Quintal de Casa

## O que aconteceu
As duas telas leem fontes diferentes na Quintal:

- A conferência do Fluxo Bancário soma os extratos das cinco contas. Em 30/11 dá R$ 13.534,71 (os "13 mil").
- O Fluxo Diário ainda lê as planilhas antigas, porque o Fluxo Bancário da Quintal está "Em conferência" e nunca foi ativado.

Nas planilhas, o realizado está incompleto:

| Mês | Entradas realizadas | Saídas realizadas |
|---|---|---|
| Outubro (só até 27/10) | R$ 296.468,93 | R$ 310.012,58 |
| Novembro | nenhuma | R$ 219.087,23 |
| Dezembro | nenhuma | nenhuma |

Novembro tem só o relatório de saídas que você enviou em 16/12; os recebimentos do mês nunca entraram como realizado. No extrato, novembro teve R$ 344.911,19 de entradas. Sem elas, o saldo do Fluxo Diário despenca e fica negativo. Não é lançamento duplicado nem erro de soma.

Não reproduzi o valor exato de -96 mil na tela; a conferência depois da ativação (passo 3) fecha essa conta.

## Como arrumar
Ativar o Fluxo Bancário da Quintal a partir de novembro, como já estava combinado. O Fluxo Diário e o Dashboard passam a usar o extrato como realizado de novembro em diante.

1. Conferir a prévia da ativação antes de gravar: saldo de abertura em 31/10 de R$ 36.554,70 (Asaas Expedições 11.393,28; C6 22.806,78; Inter Ecoturismo 266,19; Inter Expedições 2.088,45; Asaas Ecoturismo 0,00) e totais de novembro e dezembro.
2. Mudar o mês de início de setembro para novembro/2026 e ativar com esse saldo de abertura. Hoje o início está em setembro, mas os extratos só começam em outubro.
3. Conferir no Fluxo Diário: fim de novembro igual a R$ 13.534,71, saldo de 30/12 igual a R$ 127.122,98 e cada dia igual ao anterior mais as colunas.
4. Conferir as telas próprias da Quintal (Indicadores, Relatório Realizado, filtro por CNPJ, Detalhamento por centro de custo) antes e depois, para confirmar que nada delas mudou sem querer.

## Caixa x competência
- Resultado por fluxo de caixa (Fluxo Diário e Dashboard): passa a vir do Fluxo Bancário, de novembro em diante.
- Fechamento por competência (Relatório Realizado da Quintal): continua preenchido pela equipe, em cadastro separado. A ativação não lê, não grava e não substitui nada dele.
- Situação hoje do fechamento por competência: preenchido até outubro (agosto 280, setembro 268, outubro 501 lançamentos). Novembro e dezembro estão vazios e seguem aguardando o preenchimento de vocês.

## O que muda e o que não muda
- Muda: realizado de novembro e dezembro no Fluxo Diário e no Dashboard passa a vir do extrato, com a classificação já feita no Fluxo Bancário (não há lançamento "A classificar").
- Não muda: outubro e meses anteriores, as previsões (contas a pagar, cartão, contas a receber), o fechamento por competência, o detalhamento por centro de custo e os extratos. Nada é apagado; as planilhas ficam guardadas.
- Dá para voltar: pausar o Fluxo Bancário devolve as telas para as planilhas.

## Pontos de atenção
- Há 5 pendências de conciliação em novembro e 101 em dezembro. Não impedem a ativação, mas continuam aparecendo para a equipe.
- As previsões de novembro que ficaram nas planilhas deixam de contar, porque o extrato cobre o mês inteiro.
- Se o passo 4 mostrar mudança nas telas por CNPJ, paro e aviso antes de seguir.

## Detalhes técnicos
- `school_data_sources` da Quintal: `status=em_conferencia`, `dashboard_source=planilha`, `daily_flow_source=planilha`, `start_month=2026-09`, `opening_balance` vazio.
- Ativação pela mesma via da tela (`useBankPilot`): `status=ativo`, fontes `fluxo_caixa`, `start_month=2026-11`, `opening_balance=36554.70`; a âncora entra por `useCashflowAnchor` e o overlay por `applyCashflowOverlay`. Nenhuma alteração de código de cálculo.
- Competência fica em `realized_entries` (lida por `RelatorioRealizado.quintal.tsx`); o overlay do extrato só atua em `financial_entries` via `withCashflowSource`, então as duas visões não se misturam.
- Alternativa descartada: enviar as planilhas de recebimentos de novembro e dezembro. Mantém duas fontes e repete o problema todo mês.
