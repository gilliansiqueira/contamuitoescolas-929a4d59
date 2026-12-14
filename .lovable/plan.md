# Remover recebíveis duplicados da Stone de Pinheirinho

## O que foi encontrado
Na conta Stone de Pinheirinho, a planilha "Comprovante de Extrato (2).xlsx" (enviada em 09/12) repetiu 11 recebimentos de cartão que já tinham entrado pelos OFX de setembro a novembro. Total duplicado: R$ 10.894,15 (09/09 a 30/11). O OFX chama de "Recebimento vendas - Visa/Master/Elo | Crédito" e a planilha de "Recebível de Cartão — R.C. LEAL", por isso a plataforma não reconheceu como o mesmo lançamento (na época eles tinham entrado com o sentido invertido, que corrigimos depois).

| Data | Valor |
|---|---|
| 09/09 | 1.188,66 |
| 14/09 | 1.005,75 |
| 16/09 | 750,03 |
| 09/10 | 1.315,63 |
| 13/10 | 1.739,76 |
| 16/10 | 432,86 |
| 26/11 | 501,61 |
| 26/11 | 507,82 (os dois lados conciliados) |
| 27/11 | 836,98 |
| 30/11 | 456,04 |
| 30/11 | 2.159,01 |

## O que será feito
1. Guardar cópia dos 11 lançamentos da planilha (tabela de backup de duplicados).
2. Apagar os 11 lançamentos da planilha, mantendo os do OFX (originais). No caso de 26/11 (R$ 507,82), a conciliação fica no lançamento do OFX, que já está conciliado.
3. Conferir o saldo da Stone contra os saldos conferidos depois da remoção e contar as pendências que somem (10).

## Detalhes técnicos
- Pareamento um a um por conta + data + valor + sentido, só entre "Recebível de Cartão" (xlsx) e "Recebimento vendas" (OFX) — nunca só data/valor genérico.
- Inserir em bank_tx_dup_backup, depois delete_bank_tx/DELETE via run_sql (histórico de conciliação sobrevive por FK SET NULL).
- Atualizar contadores da importação xlsx (inseridas).
