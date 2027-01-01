# Padronizar cores e apresentação das pendências

## O que foi confirmado
- Nas imagens, os valores pendentes dos lotes de cartão estão vermelhos e as movimentações comuns têm apresentação diferente.
- O valor pendente do lote usa explicitamente a cor de erro, enquanto os cartões dentro dele usam verde.
- As movimentações comuns usam texto menor e espaçamento diferente dos lotes; a descrição fica sem identificação visual de entrada ou saída.

## Alteração proposta
1. Usar **verde para entradas**, incluindo o valor pendente do lote, os cartões dentro dele e os depósitos sem detalhamento. A palavra “Pendente” continuará visível, mas não tornará o recebimento vermelho.
2. Usar **vermelho para saídas**, mantendo o sinal negativo e uma identificação textual “Saída”. Mostrar “Entrada” nas entradas, para não depender apenas da cor.
3. Padronizar movimentações comuns e lotes: tamanho de letra, espaçamento, alinhamento dos valores à direita e destaque dos valores. Manter descrição e conta legíveis, com informações secundárias discretas.
4. Separar estado da pendência de direção do dinheiro: avisos de falta de detalhamento, justificativa ou atraso continuam em seus próprios indicadores, sem mudar a cor do valor recebido.
5. Aplicar a apresentação nas telas que compartilham a lista de lotes e movimentações, sem alterar outras telas financeiras.

## Preservação
- Não alterar classificação financeira, valores, saldo, contagem de pendências, conciliação, datas ou ligação dos cartões.
- Manter a flecha dos lotes e todos os avisos de disponibilidade de detalhamento.
- Totais que misturam entradas e saídas continuam neutros; não representar esse total como receita ou despesa.

## Detalhes técnicos
- Ajustar a apresentação em `CardLotRow` e `BacklogItems`, usando os tokens semânticos existentes.
- A direção já informada pela movimentação será usada apenas para apresentação; não criar classificação financeira pelo sinal do valor.
- Não mudar cores globais que afetem outras telas.

## Conferência antes de concluir
- Abrir Pendências e verificar um lote fechado e expandido, uma entrada comum, uma saída comum e um depósito sem detalhamento.
- Confirmar que o lote verde continua pendente e expansível, e que saídas têm valor vermelho e sinal negativo.
- Conferir computador e tela estreita, incluindo alinhamento e leitura das informações.
- Verificar as outras telas que usam a mesma apresentação e a compilação após a alteração.
