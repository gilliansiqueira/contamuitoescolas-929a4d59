# Subcategorias no Centro de Custo da Ather

## Objetivo
Hoje cada obra mostra dezenas de categorias soltas (Materiais, Mão de Obra Terceiros, Equipamentos Locação, Combustíveis…). A cliente vai ver primeiro poucas subcategorias com o total de cada uma, e só abre o detalhe se quiser.

## Como vai ficar para a cliente
```text
OBRA X                                   R$ 250.000
  ▸ Mão de obra                          R$ 120.000
  ▸ Materiais                            R$  90.000
  ▸ Despesas de viagens                  R$  15.000
  ▸ Equipamentos e veículos              R$  12.000
  ▸ Administrativo e impostos            R$   8.000
  ▸ Não classificado                     R$   5.000
       (clicando abre categoria → fornecedor → lançamentos)
```

## Agrupamento proposto (com base nas categorias que existem hoje na Ather)
- Mão de obra: Mão de Obra Terceiros, Salário e Adiantamentos, Vale-Alimentação e Transporte, FGTS, Rescisões, Pró-labore, Exames Médicos, Uniformes, Cursos e Treinamentos, Sindicatos (CREA/Sinduscon), Seguro de Vida, Sistema Ponto
- Materiais: Materiais, Materiais e EPIs, Escritório - Materiais e Produtos
- Despesas de viagens: Despesas com Viagens, Estadia/Aluguel Imóvel, Estacionamento, Combustíveis
- Equipamentos e veículos: Equipamentos Locação, Aluguel de Veículos, Manutenção de Veículos/Equipamentos, Aquisição de Máquinas, Seguros de Veículos, IPVA/Licenciamento, Logística/Frete, Consórcio
- Administrativo e impostos: Honorários, Assessorias, Tabelionatos, Documentos e Certidões, Aluguel/Luz/Internet, Computadores e Softwares, Tarifas e Juros, ISS/PIS/COFINS/IRRF/CSRF, Parcelamentos, Confraternização, Marketing, Outras Despesas
- Não classificado: lançamentos sem categoria (hoje 384 linhas, cerca de R$ 1,6 milhão) — continuam visíveis para a equipe completar
- Aporte e Transferências entre contas não entram como despesa da obra (são operações).

Categorias novas que surgirem caem em "Não classificado" até a equipe definir a subcategoria.

## Onde aparece
- Tela de Centro de Custo (Detalhamento de Despesas) da Ather
- PDF de fechamento enviado à cliente
- Equipe pode trocar a subcategoria de uma categoria em uma lista simples nas configurações da empresa

## Detalhes técnicos
- Nova tabela `expense_subcategory_map` (school_id, categoria normalizada, subcategoria, ordem) com GRANTs, RLS (equipe edita; cliente da empresa lê) e política RESTRICTIVE `can_see_school`.
- Semear o mapa da Ather na migração com a lista acima; normalização tira sufixos como "(R$ ...)" e "; FORNECEDOR R$ ..." da categoria extraída por `splitFornecedorCategoria`.
- Função pura `subcategoriaDe(categoria, mapa)` em `src/lib/costCenterAnalytics.ts` + teste; `DetalhamentoDespesas.tsx` e `fechamentoPdf.ts` agrupam obra → subcategoria → categoria → fornecedor, recolhido por padrão.
- Só agrupamento visual: nenhum valor, total ou lançamento muda (SSOT preservada). Recurso ligado por empresa; outras empresas seguem iguais.
