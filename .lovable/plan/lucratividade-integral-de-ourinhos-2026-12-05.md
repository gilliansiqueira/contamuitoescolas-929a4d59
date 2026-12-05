# Lucratividade integral de Ourinhos

## O que muda
- Passar a receita integral de R$ 49.662,55 de Ourinhos de dezembro/2026 para novembro/2026. Dezembro fica vazio até ser preenchido.
- Recalcular a "Lucratividade com receita integral" de novembro. Ela passa a aparecer no Dashboard e nos Indicadores; outubro continua com −45,84%.

## Detalhes técnicos
- `monthly_integral_revenue`: alterar `month` de 2026-12 para 2026-11 na linha de Ourinhos. Antes, confirmar que não existe outra linha em 2026-11.
- Abrir o Dashboard de Ourinhos para que `useAutoProfitability` grave `kpi_values` (`lucro_integral`, 2026-11). Depois, conferir o valor salvo com uma consulta.
- Não há mudanças no código nem nas regras de cálculo.
