# Ather: planilha de lançamentos sem centro de custo (desde fevereiro/2026)

## O que vai na planilha
Um arquivo Excel com duas abas, só para conferência. Nada é alterado na plataforma.

- **Aba "Sem centro de custos"**: 7 despesas (R$ 4.068,88), de julho a outubro.
- **Aba "ATHER ENGENHARIA"**: 343 despesas (R$ 707.520,95), de setembro a outubro.
- **Aba "Resumo"**: quantidade e total de cada aba, para conferir.

Colunas de cada aba: Data, Fornecedor/Descrição, Valor (no formato 1.500,50), Categoria atual, Centro de custo atual e duas colunas em branco, "Centro de custo correto" e "Categoria correta". Assim você pode preencher e me devolver a planilha para eu aplicar as correções, como fizemos na anterior.

## Detalhes técnicos
- Fonte: `expense_detail_items` ligada a `expense_detail_groups` da Ather (school a7786ff0-…), com `data >= 2026-02-01` e grupo em ('Sem centro de custos', 'ATHER ENGENHARIA'), ordenada por data.
- Consulta somente leitura; o arquivo é gerado com openpyxl em /mnt/documents/ather_sem_centro_de_custo.xlsx.
- Antes de entregar, confiro se a quantidade e os totais da planilha batem com a consulta.
