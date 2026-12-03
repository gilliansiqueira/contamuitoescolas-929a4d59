# Ather: trocar "Geral" pelo fornecedor nos centros de custo

## O que encontrei
- **Exemplo do print (outubro, R$ 1.500 / R$ 600 / R$ 32.400):** os fornecedores já estão gravados (ex.: "BELLO MARMORES E GRANITOS · Mão de Obra Terceiros"). A tela mostra "Geral" porque, na visão por subcategorias, a linha procura um nome separado por " - " e esses textos usam " · ". É erro de exibição, não falta de dado. Afeta setembro e outubro inteiros (970 lançamentos) e as 462 linhas de fev–ago já corrigidas antes.
- **Despesas realmente sem fornecedor:** 384 lançamentos de fevereiro a agosto (≈ R$ 1,62 milhão) continuam só com "Despesas".
- **Planilha do Conta Azul:** 3.301 contas pagas de 02/02 a 30/11, todas com fornecedor, categoria e centro(s) de custo com valor por centro (39 divididas entre 2+ centros) — serve para completar essas 384.

## O que vou fazer
1. **Corrigir a exibição:** na linha do lançamento, mostrar o fornecedor (e a categoria) quando o texto vier no formato "Fornecedor · Categoria". Vale para tela e PDF. Nada muda em valores.
2. **Completar as 384 linhas sem fornecedor** com a planilha, casando por: mesmo centro de custo + mesmo valor no centro + data de pagamento (tolerância de até 3 dias, preferindo a mais próxima). Pagamentos divididos usam o valor de cada centro.
   - Só troco o texto da descrição para "Fornecedor · Categoria"; data, valor, centro e totais ficam iguais.
   - Casos ambíguos (mais de uma conta possível) ou sem correspondência não são alterados e entram numa planilha de conferência para você.
3. **Conferir:** totais por centro e por mês antes e depois devem ser idênticos; abrir o Centro de Custo de outubro e confirmar que aparecem os nomes no lugar de "Geral".

## Detalhes técnicos
- Exibição: `DetalhamentoDespesas.tsx` linha ~410 usa `splitDescricao(...).tipo`; passar a usar `splitFornecedorCategoria` quando houver " · ".
- Dados: UPDATE em `expense_detail_items.descricao` só para `school_id` da Ather, `tipo<>'receita'`, `descricao not like '%·%'`, mapeando `expense_detail_groups.name` ↔ "Centro de Custo N" (normalizando espaços) e `valor` ↔ |"Valor no Centro de Custo N"|, data ↔ "Data do último pagamento".
- Sem mudança de estrutura no banco nem na SSOT.
