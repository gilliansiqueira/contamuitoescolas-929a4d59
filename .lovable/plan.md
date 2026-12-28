# São Carlos — lançamentos duplicados no Banco do Brasil

## O que encontrei

Sim, há duplicados. Eles vieram do arquivo enviado hoje (28/12, 17:08), a planilha "Extrato conta corrente - 122026.xlsx", que cobre de 01/12 a 28/12.

- A planilha tinha 84 linhas. A plataforma reconheceu 48 como já existentes e gravou 36.
- Das 36 gravadas, **14 são repetidas**: já estavam na conta pelos extratos OFX enviados entre 02/12 e 18/12, no mesmo dia, sentido e valor.
- As outras 22 (de 18/12 a 28/12) são novas e não têm par em nenhum outro envio.

Lançamentos repetidos (a cópia da planilha está pendente; a original do OFX fica como está):

| Data | Sentido | Valor | Lançamento original (OFX) |
|---|---|---:|---|
| 01/12 | Saída | R$ 610,99 | Boleto Telebayte |
| 03/12 | Saída | R$ 19.000,00 | Pix Grow Idiomas |
| 04/12 | Saída | R$ 5.000,00 | Pix Grow Idiomas |
| 08/12 | Saída | R$ 219,90 | Boleto Deltapag |
| 08/12 | Saída | R$ 256,98 | Boleto Multipack |
| 09/12 | Saída | R$ 48.025,00 | Boleto Influx Holding |
| 10/12 | Saída | R$ 226,06 | Boleto Multipack |
| 10/12 | Saída | R$ 227,57 | Boleto Servtronica |
| 10/12 | Saída | R$ 2.401,25 | Boleto Influx Holding |
| 14/12 | Entrada | R$ 8.097,38 | TED Pagar.me |
| 15/12 | Saída | R$ 1.080,32 | Pix ICH Administração de Hotéis |
| 15/12 | Saída | R$ 1.885,13 | Pix 123 Milhas |
| 17/12 | Saída | R$ 537,28 | Boleto Associação Comercial |
| 17/12 | Saída | R$ 11.800,00 | Pix Grow Idiomas |

Efeito: R$ 91.270,48 de saídas e R$ 8.097,38 de entrada contados duas vezes — o saldo da conta fica R$ 83.173,10 abaixo do correto.

## Por que aconteceu

A planilha do Banco do Brasil traz só o tipo da operação ("Pix - Enviado", "Pagamento de Boleto", "TED-Crédito em Conta"), sem o nome de quem recebeu ou pagou. O OFX traz o nome. A regra que compara os textos não achou nada em comum e tratou como lançamentos diferentes.

## O que vou fazer

1. Conferir que as 14 cópias da planilha não têm conciliação, divisão, anotação ou outro vínculo (hoje estão todas pendentes e sem par de transferência).
2. Guardar cópia de segurança das 14 linhas e registrar no histórico, como fizemos na Agência One.
3. Excluir somente as 14 cópias vindas da planilha. Os lançamentos do OFX, já conciliados, não são tocados.
4. Refazer a soma da conta e comparar com o último saldo informado pelo banco (R$ 1.921,42 em 18/12), mostrando qualquer diferença que sobrar.
5. Ajustar a regra de importação: quando o arquivo novo traz só o tipo da operação, sem nome, e já existe um lançamento com mesmo dia, sentido e valor, ele é reconhecido como o mesmo — sempre um para um, para não descartar dois pagamentos iguais legítimos.
6. Testar a regra com este caso e com o caso de dois pagamentos iguais no mesmo dia.

## O que não muda

- As 22 linhas novas da planilha (18/12 a 28/12).
- Conciliações, classificações, previsões e cálculos.
- As outras contas de São Carlos.

## Detalhes técnicos

- Conta `3b10a7db-7afe-48a7-8942-f26e97abd609`, envio `56b73bfd-c832-4819-8807-6b5b5d3cf6b1`; cópias = linhas desse envio com data até 17/12.
- Backup em `bank_tx_dup_backup` + `audit_log`; exclusão por id.
- `sameBankEntryText` (`src/lib/bankStatements/parsers.ts`): `keyTokens` fica vazio para textos só com palavras genéricas, e `sameCounterpartyTokens` devolve falso. Novo caso: descrição sem nenhuma palavra-chave (só tipo de operação) equivale a qualquer texto, como já ocorre com descrição só numérica; quem chama já exige dia/sentido/valor iguais e consome a linha do pool.
- Teste novo ao lado de `bradescoMmaDedup.test.ts`; regra registrada no AGENTS.md do Fluxo Bancário.
