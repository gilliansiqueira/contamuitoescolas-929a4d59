# Melhorar o texto dos relatórios mensais

## Diagnóstico confirmado
- Em empresas com o Fluxo Bancário ativo, o gerador recebe as despesas com o rótulo técnico `fluxo_realizado`. Assim, o total pode ser apresentado pela IA como se fosse uma categoria.
- A Análise de Despesas usa outra fonte de categorias: `realized_entries` com os grupos e nomes do plano de contas. Em São Mateus/novembro, as maiores altas reais frente à média de agosto a outubro são Outras (+R$ 12.772,41), Assessorias (+R$ 5.250,00) e Distribuição de Lucro (+R$ 3.825,35).
- A instrução e o exemplo da IA pedem explicitamente um encerramento com próximos passos.

## Mudanças
1. **Usar as categorias reais da Análise de Despesas**
   - Alimentar o gerador com os mesmos lançamentos, grupos e categorias exibidos em Relatório Realizado › Análise de Despesas.
   - Compartilhar a regra de agrupamento entre a análise e o texto, evitando duas interpretações diferentes das categorias.
   - Informar à IA as 2 ou 3 categorias que mais aumentaram ou reduziram, com valores atuais, base de comparação e diferença, tanto contra a média dos três meses anteriores quanto contra o mesmo mês do ano anterior quando houver dados.
   - Nunca apresentar `fluxo_realizado` como categoria nem usar o total das despesas como explicação da variação. Se não houver categorias disponíveis, omitir essa explicação em vez de inventá-la.

2. **Retirar toda a seção de próximos passos**
   - Remover a recomendação final da instrução e do exemplo do relatório mensal.
   - Determinar que o texto termine após o comparativo comercial, sem cobranças, cortes, metas, recomendações ou outras orientações, mesmo quando exemplos antigos ainda contiverem esse trecho.
   - Manter inalterado o texto de Projeção, que tem finalidade e recomendações próprias.

3. **Conferir o resultado**
   - Adicionar testes com valores concretos para comprovar que as categorias e diferenças enviadas à IA vêm da Análise de Despesas e que o rótulo técnico não aparece.
   - Gerar o rascunho de São Mateus/novembro de 2026 e conferir se ele cita categorias reais e termina sem próximos passos; repetir em outra empresa com Fluxo Bancário ativo.
   - Verificar que receitas, despesas, resultado, KPIs e comparativo comercial permanecem iguais aos números atuais.

## Detalhes técnicos
- Ajustar `ReportChecklist.tsx` para carregar e repassar a composição da Análise de Despesas.
- Centralizar o agrupamento compartilhado e adaptar `reportNarrativeFacts.ts` para receber essas séries por categoria.
- Atualizar o prompt e o exemplo em `supabase/functions/draft-monthly-analysis/index.ts`, publicando a função.
- Ampliar `src/test/reportNarrativeFacts.test.ts` e executar os testes relacionados.
- Nenhum lançamento, classificação, conciliação ou cálculo financeiro será alterado. Textos já salvos não serão reescritos; a nova regra valerá ao gerar ou regenerar um rascunho em qualquer empresa.
