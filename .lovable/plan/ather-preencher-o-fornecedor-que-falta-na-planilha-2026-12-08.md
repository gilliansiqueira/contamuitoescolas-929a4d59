# Ather: preencher o fornecedor que falta na planilha

## O que encontrei
Na planilha, 4 lançamentos aparecem só como "Despesas", sem fornecedor. Todos estão na aba "Sem centro de custos" e somam R$ 3.115,71. Comparei com o relatório do Conta Azul que você enviou antes (pagamentos sem centro de custo do mesmo dia):

| Data | Valor | O que o Conta Azul mostra |
|---|---|---|
| 08/07 | 801,76 | Fecha exato: Iequipo (474,76 + 159,00, Equipamentos Locação) + CBF Ferramentas (168,00, Materiais) |
| 17/07 | 1.336,24 | Fecha exato: Locacamba (976,24) + DM Transportes de Resíduos (360,00), ambos Equipamentos Locação |
| 13/07 | 968,46 | Único pagamento do dia: RELE, R$ 897,53 (Materiais). Diferença de R$ 70,93, então fica como "provável" |
| 05/08 | 9,25 | Nenhum pagamento compatível. Fica como "não encontrado" |

As outras 346 linhas já trazem o fornecedor.

## O que vou fazer
1. Gerar a planilha de novo com colunas separadas para **Fornecedor** e **Categoria atual**. Hoje a coluna de categoria mostra só "despesa/receita" e o fornecedor está misturado na descrição.
2. Nas linhas de 08/07 e 17/07, abrir uma linha por pagamento do Conta Azul, com fornecedor e categoria.
3. Na linha de 13/07, preencher "RELE (provável — diferença R$ 70,93)". Na de 05/08, preencher "Não encontrado no Conta Azul".
4. Conferir se a quantidade e os totais de cada aba continuam iguais aos da plataforma.

Nada muda na plataforma; é só a planilha.

## Ideias opcionais
- Depois, separar também na plataforma os lançamentos de 08/07 e 17/07 por fornecedor, como fizemos com os "Geral". O total não muda.
