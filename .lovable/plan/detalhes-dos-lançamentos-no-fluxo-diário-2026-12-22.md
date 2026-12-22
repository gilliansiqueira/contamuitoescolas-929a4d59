# Detalhes dos lançamentos no Fluxo Diário

## Objetivo
Permitir que os clientes consultem o que estava previsto para receber e pagar em cada dia e o que realmente foi recebido e pago, sem alterar nenhum lançamento.

Não incluir a ASID manualmente: esse pedido foi cancelado.

## Situação conferida
O Fluxo Diário já apresenta as quatro colunas. No computador, somente o valor de saída prevista abre uma janela; essa janela é voltada às contas a pagar. Entradas previstas e entradas/saídas realizadas não possuem abertura de detalhes pelos respectivos valores. No celular, os quatro valores também estão exibidos sem essa consulta individual.

## Alteração
1. Tornar clicáveis os valores de **Entrada Prevista**, **Saída Prevista**, **Entrada Realizada** e **Saída Realizada**, em cada dia com valor, no computador e no celular.
2. Abrir uma janela com título indicando o tipo de movimento e a data, a lista dos lançamentos, descrição, categoria disponível e valor, além do total correspondente. Usar descrição do extrato quando não houver nome identificado, sem inventar cliente ou fornecedor.
3. Mostrar uma orientação curta: “Clique nos valores para ver os lançamentos do dia”, com indicação visual de que os valores podem ser abertos.
4. Para clientes, disponibilizar somente leitura, sem seleção para baixa, edição, conciliação ou ações de pagamento. Manter as ações existentes da equipe em “Ver contas” e “Conferir contas em aberto”.
5. Respeitar a empresa e o período selecionados. Não permitir que a consulta mostre dados de outras empresas.

## Fidelidade aos valores
As listas devem usar os mesmos lançamentos e critérios que compõem cada coluna, incluindo a data projetada ajustada. Não confundir as previsões exibidas no dia com a previsão restante usada no fechamento.

Operações e ignorados permanecem fora das quatro listas quando assim são tratados na tabela. Nos meses representados apenas por histórico mensal, apresentar os valores históricos como resumo mensal, explicitamente identificado, sem inventar pagamentos ou datas individuais.

## Detalhes técnicos
- Ajustar `src/components/DailyFlowTable.tsx` para abrir os detalhes por data e coluna, mantendo os controles de baixa da equipe separados.
- Criar uma janela de consulta independente da janela operacional `PayableDayDialog`.
- Utilizar as listas `adjustedProjectedEntries`, `realizedEntries` e os dados históricos usados por `buildDailyRows`, com classificação pelas regras financeiras compartilhadas. Não criar cálculos financeiros paralelos nem mudar o motor mensal.
- Reutilizar os dados já acessíveis ao usuário, sem ampliar permissões nem criar tabelas. Verificar a leitura com uma conta cliente durante a implementação; se alguma fonte não estiver disponível, identificar a restrição antes de propor mudança de acesso.

## Verificação
- Testar a seleção dos lançamentos por dia, coluna e classificação, incluindo operações/ignorados e período estrito.
- Conferir as quatro aberturas com uma conta cliente no computador e no celular, e conferir que o total detalhado corresponde à célula clicada.
- Confirmar que clientes não veem ações de alteração e que os controles de contas antecipadas continuam disponíveis à equipe.
- Validar o caso de histórico mensal e as verificações de compilação.

## Fora do escopo
Nenhuma inclusão manual da ASID, alteração de extrato, baixa automática, mudança de valores, cálculo ou substituição de projeções.
