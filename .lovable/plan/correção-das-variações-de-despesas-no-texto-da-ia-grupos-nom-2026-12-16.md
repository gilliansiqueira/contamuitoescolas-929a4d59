# Correção das variações de despesas no texto da IA (grupos, nomes equivalentes e consistência)

## O que causou o problema em Pinheirinho

1. **Mudança de nome da categoria entre um ano e outro**: até setembro/2026 (incluindo novembro/2025, com R$ 24.354,61) os salários de professores foram lançados como "Salario Professores". A partir de outubro/2026 passaram a entrar como "Salário Instrutores" (em novembro/2026 foram R$ 19.994,68 em "Salário Instrutores" e R$ 3.018,94 ainda em "Salario Professores"). Como o gerador comparava cada nome isoladamente, mostrou +R$ 19.994,68 de aumento e -R$ 21.335,67 de queda para a mesma despesa — quando somadas as duas, o gasto caiu R$ 1.340,99 (de R$ 24.354,61 para R$ 23.013,62).
2. **Diferença de maiúsculas/minúsculas**: categorias com o mesmo nome escrito de forma diferente também eram separadas (por exemplo, "Aluguel conect" em novembro/2025 com R$ 5.755,38 e "Aluguel Conect" em novembro/2026 com R$ 5.891,43).
3. **Comparação sem olhar o grupo**: o gerador não avaliava se o grupo de despesa realmente subiu ou caiu. Em Pinheirinho, o grupo **PESSOAL** como um todo caiu R$ 2.720,68 frente a novembro/2025 (de R$ 83.988,80 para R$ 81.268,12), mas categorias internas que apenas trocaram de nome apareceram como principais causas de alta.
4. **Diferença de base em Pinheirinho**: o total das despesas na Análise de Despesas de Pinheirinho em novembro/2026 soma R$ 168.677,21 (contra R$ 238.975,84 em novembro/2025 — queda de 29%, inclusive sem lançamentos de Pró-Labore em novembro/2026), enquanto o total do Dashboard cresceu 37% sobre R$ 155.109,88. Sem esse aviso nos fatos enviados à IA, o texto tenta atribuir a alta do Dashboard a categorias da Análise de Despesas que na verdade caíram no total.

## O que vamos mudar (para todas as empresas)

1. **Unificar nomes equivalentes na comparação de despesas**
   - Ignorar diferenças de maiúsculas, minúsculas, acentos e espaços extras ao juntar os meses da mesma categoria (ex.: "Aluguel conect" e "Aluguel Conect" passam a ser uma só).
   - Unificar sinônimos conhecidos de categorias que costumam mudar de nome entre anos (como "Salário Professores" e "Salário Instrutores"; "Luz" e "Energia Elétrica") na hora de calcular o que subiu ou caiu no relatório, sem alterar nenhum lançamento gravado no histórico.
2. **Explicar as variações a partir dos grupos da Análise de Despesas**
   - Calcular primeiro quais **grupos** (Pessoal, Franqueadora, Impostos, Despesas Gerais etc.) realmente aumentaram ou diminuíram frente ao mesmo mês do ano anterior e à média dos últimos 3 meses.
   - Dentro de cada grupo que subiu (ou caiu), listar apenas as categorias que contribuíram na mesma direção. Assim, trocas de nome ou remanejamentos dentro de um grupo que caiu ou ficou estável não aparecem mais como "aumento de despesa".
3. **Sinalizar divergência entre o total do Dashboard e a Análise de Despesas**
   - Quando a Análise de Despesas apontar variação em direção oposta à do total geral do relatório (como em novembro/2026 de Pinheirinho), informar isso explicitamente nos fatos enviados à IA para que o texto não force uma explicação falsa e cite apenas os grupos que de fato cresceram na Análise de Despesas, sem contradizer o total do mês.
4. **Reforçar a instrução do redator de texto**
   - Ajustar a orientação do gerador de relatório mensal para explicar a variação das despesas pelos grupos que realmente subiram ou caíram e nunca apresentar a mesma despesa como alta e queda ao mesmo tempo.
5. **Verificação**
   - Criar testes automatizados reproduzindo exatamente o caso de Pinheirinho ("Salario Professores" + "Salário Instrutores", "Aluguel conect" + "Aluguel Conect" e grupo PESSOAL em queda).
   - Gerar o rascunho de novembro/2026 de Pinheirinho na prévia e conferir o texto resultante (sem gravar nem alterar nenhum dado financeiro).

## O que NÃO será alterado

- Nenhum lançamento financeiro, saldo, classificação ou dado histórico de Pinheirinho ou de outras empresas será modificado.
- Os cálculos do Dashboard, Fluxo Diário, KPIs e Análise de Despesas permanecem intactos.
- O texto de Projeção não é alterado.

## Detalhes técnicos

- `src/lib/expenseAnalysis.ts`: normalizar a chave de agrupamento de `buildExpenseCategorySeries` com `normalizeExpenseName` (preservando o nome de exibição mais recente) e adicionar mapeamento de categorias sinônimas (`canonicalExpenseCategory`) para consolidar variações equivalentes sem alterar os registros originais.
- `src/lib/reportNarrativeFacts.ts`: agrupar as variações de despesa por `group` antes de listar categorias filhas (`expenseGroupChanges`), filtrando categorias na mesma direção do grupo e acrescentando aviso nos fatos quando o sentido da variação total da Análise de Despesas divergir do total oficial (SSOT) do mês.
- `supabase/functions/draft-monthly-analysis/index.ts`: atualizar o prompt de `relatorio` para priorizar a explicação por grupo da Análise de Despesas e respeitar o aviso de divergência de base quando presente; publicar a função após o ajuste.
- `src/test/reportNarrativeFacts.test.ts`: cobrir unificação de "Salario Professores"/"Salário Instrutores", normalização de maiúsculas/minúsculas, agrupamento por grupo em `buildReportFacts` e caso de direção divergente.