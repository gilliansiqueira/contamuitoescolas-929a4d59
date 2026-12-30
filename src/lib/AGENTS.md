# src/lib

- Lucratividade automática: regra pura em `src/lib/profitability.ts` (operacional, total com operações, receita integral) sobre totais do `buildMonthMovement`; `useAutoProfitability` grava em `kpi_values` só para `kpi_definitions.auto_key`, de outubro/2026 até o mês anterior ao atual (mês em andamento só como prévia no Dashboard), nunca em mês fechado; receita integral manual em `monthly_integral_revenue` — para o indicador nunca divergir do Dashboard. Integral é auto-criado quando há receita integral; 1 por auto_key/empresa (índice único).
- Previsão gravada na planilha de fluxo (`origem='fluxo'` + `projetado`) só conta depois do corte do realizado (`includeEntryForMonth`) — para não somar em cima do extrato nem ser herdada como saldo inicial.
