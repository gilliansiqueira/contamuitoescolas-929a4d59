# Quintal de Casa: atualizar passeios de outubro e novembro pela planilha

## O que a planilha trouxe

A planilha "Contabilidade Mensal e Resultado de Passeios" tem os passeios lançados até novembro/2026. Na plataforma, o detalhamento por passeio vai só até setembro.

| Mês | Planilha | Plataforma hoje |
| --- | --- | --- |
| Janeiro a agosto | iguais | receitas e despesas batem com a planilha |
| Setembro | receita R$ 454.507,43, despesas + impostos R$ 331.067,44 | receita igual, despesas R$ 331.027,82 (diferença de R$ 39,62 nos impostos) |
| Outubro | 20 linhas, 11 passeios realizados, receita R$ 495.322,37, despesas R$ 401.298,28, impostos R$ 25.771,55, 147 pagantes | vazio |
| Novembro | 29 linhas, 18 passeios realizados, receita R$ 1.011.234,37, despesas R$ 665.459,41, impostos R$ 59.001,98, 226 pagantes | vazio |

Resposta à pergunta das saídas: a planilha confirma o que vi na plataforma. Outubro tem despesas administrativas (R$ 62.825,41) e novembro está zerado. Então faltam as saídas só de novembro.

## O que vou atualizar

1. Outubro e novembro, passeio por passeio: receita, pagantes e cada despesa (deslocamento, hospedagem, alimentação, taxas, seguro, equipamentos, marketing, guias QdC, guias locais, entradas, outros e impostos), no mesmo formato dos meses anteriores e separando Ecoturismo e Expedições como a planilha separa.
2. Setembro: acertar os impostos dos passeios para os valores atuais da planilha (a alíquota mudou depois da última carga).
3. Passeios cancelados e linhas sem valor ficam de fora, como nos meses anteriores.
4. Cada passeio entra no mesmo grupo já usado para ele (Caiaques, Montanhas, Peru, Guatemala, Patagonia, Deserto do Atacama, Equador, Passeios Locais, Outros Passeios). Os dois grupos exclusivos da Guatemala entram em Guatemala.
5. Conferência no fim: total de receita, despesas, impostos e pagantes de cada mês na plataforma contra a planilha, linha por linha onde houver diferença.

## O que não vou alterar

- Janeiro a agosto e os anos anteriores: já estão iguais à planilha.
- Aba de lançamentos antigos (Backup Financeiro): termina em dezembro/2025, não tem nada novo.
- Despesas administrativas de novembro: dependem do relatório de saídas que você vai mandar.
- Bônus dos sócios, alíquotas e resultado acumulado: são resumos calculados da planilha, não entram nesta carga.
- Extratos, conciliações, Fluxo Diário e Dashboard: nada muda.

## Pontos da planilha que vou gravar como estão e que vale a Quintal conferir

- Expedição Guatemala de 07/11: R$ 96.630,84 em "Guias QdC" e zero em "Guias Locais". Nas outras edições esse valor fica em Guias Locais; parece coluna trocada.
- Sem imposto calculado: Expedição Patagônia de 10/10, Expedição Peru de 17/10 e Caiaque Águas Cristalinas de 31/10.
- Três projetos com data 01/10 (Montanhas para Iniciantes 04 e 05, Pico Paraná Expresso 03) só com R$ 5,20 de seguro cada, e a planilha soma em novembro. Vou gravar pela data (outubro), o que dá R$ 15,60 de diferença entre os meses em relação à planilha.

## Detalhes técnicos

- Destino: `expense_detail_trips` (um registro por passeio realizado, `source_row_key` no padrão `2026-10-plan-NN`) e `expense_detail_items` (descrição `Categoria – Atividade`, `tipo` receita/despesa, `entity_id` de QdC Ecoturismo ou QdC Expedições).
- Rateio das despesas entre os dois CNPJs pela proporção da receita do próprio passeio, como em agosto e setembro; impostos pelos valores das colunas "Impostos Ecoturismo" e "Impostos Expedições".
- Rastreabilidade: um `upload_records` para a carga, com `origem_upload_id`, `source_file` e `imported_at` em todos os itens novos; a planilha fica guardada junto.
- Substituição por período: antes de gravar, confirmar que outubro e novembro estão vazios nas duas tabelas; em setembro, só os itens "Impostos" são substituídos, com o estado anterior guardado.
- Primeiro passo: reler os itens de agosto e setembro para copiar exatamente categorias, nomes e arredondamento, e conferir que as telas de indicadores por passeio leem essas duas tabelas.
- Nenhuma mudança de código nem de estrutura; só dados da Quintal de Casa.
