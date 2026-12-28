# Agência One: diferença de caixa no Bradesco

## O que encontrei

Comparando o saldo do extrato enviado hoje (28/12, 10h06) com a soma dos lançamentos gravados:

| | Valor |
|---|---:|
| Saldo informado pelo extrato | R$ 75.244,48 |
| Saldo somado pelos lançamentos | R$ 79.963,21 |
| Diferença | R$ 4.718,73 |

Até o extrato de 22/12 a diferença era de apenas R$ 3,18. Ela apareceu com o envio de hoje e tem três partes:

1. **Lançamento duplicado: R$ 1.572,86 em 18/12.**
   - Gravado em 21/12 pelo extrato em PDF, com a descrição "1353111" (só o número do documento).
   - Gravado de novo hoje pelo extrato OFX, como "PIX RECEBIDO REM: ROSIANE GASPARIN GONC 18/12".
   - Como o PDF não trouxe o nome, a plataforma não reconheceu que era o mesmo recebimento. Os dois estão pendentes de conciliação.
2. **Recebimento com data de amanhã: R$ 3.150,00 em 29/12** (PIX Instituto Médico de Gamma). Veio no extrato de hoje com data futura, então o saldo do banco ainda não o inclui. Não é erro de lançamento.
3. **Centavos de rendimento: R$ 4,13** a menos nos lançamentos (rendimentos "RENTAB.INVEST FACILCRED" de valores iguais no mesmo dia, em que alguns foram tratados como repetidos).

Conta: 1.572,86 + 3.150,00 − 4,13 = 4.718,73.

Não encontrei outro lançamento duplicado de novembro para cá. O par de R$ 0,20 em 02/12 são dois rendimentos distintos do mesmo extrato.

## O que vou fazer

1. **Remover o lançamento duplicado de 18/12** — excluir a linha vinda do PDF ("1353111") e manter a do OFX, que tem o nome do pagador. A exclusão fica registrada no histórico com o motivo "duplicado entre PDF e OFX".
2. **Evitar que se repita** — quando o extrato em PDF traz só o número do documento como descrição, e já existe (ou chega depois) um lançamento do OFX no mesmo dia, sentido e valor, tratar como o mesmo lançamento, um para um.
3. **Conferir depois** — refazer a comparação do saldo: deve restar só o recebimento de 29/12 (que se resolve sozinho amanhã) e os R$ 4,13 de rendimentos.

## O que não vou alterar

- O recebimento de R$ 3.150,00 de 29/12.
- Conciliações, classificações e previsões.
- Os rendimentos de centavos: fica para você decidir se vale ajustar (ver abaixo).

## Detalhes técnicos

- Exclusão do `bank_transactions.id = 6f40274b-9821-4ee5-a18b-65e30e3d811b` (import PDF `ff531cd5…`, `recon_status = pendente`), com registro em `audit_log` no mesmo formato de `delete_bank_tx`. Antes de excluir, conferir que não há divisões nem anotações ligadas a ele.
- `sameBankEntryText` em `src/lib/bankStatements/parsers.ts`: aceitar descrição só numérica (número do documento) como equivalente, mantendo o pareamento um para um por dia/sentido/valor; teste novo cobrindo o caso e o de dois pagamentos legítimos iguais no mesmo dia.
- Conferir que prévia e gravação (`commit_verified_bank_import`) dão o mesmo resultado para esse caso.

## Ideia opcional

- Investigar os R$ 4,13 de rendimentos "RENTAB.INVEST FACILCRED" descartados como repetidos e repor os que faltam.
