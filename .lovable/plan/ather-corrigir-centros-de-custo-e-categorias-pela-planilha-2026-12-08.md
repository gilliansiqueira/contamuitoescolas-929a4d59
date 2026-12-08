# Ather: corrigir centros de custo e categorias pela planilha

## O que encontrei
- Aba "Parece obra": 43 lançamentos, todos localizados na plataforma (mesma data, valor e fornecedor; nenhum ficou sem par).
- Aba "Verificar": 48 linhas sem obra preenchida — ficam como estão.

## O que será alterado
1. **Centro de custo (11 lançamentos, R$ 4.892,52)** → "PR - Paraná Previdência - Reforma 3S, Copa Refeitório":
   - 2 de julho hoje em "Sem centro de custos" (Futura Luz, Ferragem Lorenzet).
   - 9 hoje em "ATHER ENGENHARIA" (Casa das Botas ×3, Astro, Amazon, Fabrisul ×2, Impermix, Marco Antonio).
2. **Categoria (29 lançamentos que ficam em ATHER ENGENHARIA)**:
   - "Mão de Obra Terceiros" → "Mão de Obra Terceiros - Reforma".
   - "Materiais" → "Materiais - Reforma".
3. Os outros 3 já estão certos (Cartão Inter ×2 e Ferramentas Kennedy em Ather).
4. As novas categorias "- Reforma" entram nas subcategorias Mão de Obra e Materiais, para não caírem em "Não classificado".

## O que não muda
- Valores, totais da empresa, Dashboard, Resultado e Caixa: a mudança é só no detalhamento do Centro de Custo.
- Antes de gravar, guardo uma cópia dos 43 lançamentos para poder desfazer.

## Conferência depois
- Total da obra 3S sobe R$ 4.892,52 e ATHER ENGENHARIA / Sem centro de custos descem o mesmo valor; total geral igual.

## Detalhes técnicos
- Tabela `expense_detail_items` (school Ather): update de `group_id` para o grupo 3S e reescrita da parte após " · " em `descricao`; match por data+valor+prefixo do fornecedor (43/43 únicos).
- Inserir em `expense_subcategory_map` as duas categorias "- Reforma".
- Backup em tabela/CSV antes do update; verificação por soma por grupo antes/depois.
