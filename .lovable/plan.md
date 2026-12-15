# Manaus Centro — fechar o Sicredi e ativar

## O que o extrato enviado mostrou

O arquivo "Internet_Banking_Sicredi.pdf" cobre só outubro (01/10 a 31/10/2026).

| Conferência de outubro | Extrato | Plataforma |
|---|---|---|
| Saldo em 30/09 | R$ 18.759,24 | R$ 18.759,24 |
| Entradas | 34 — R$ 25.819,13 | 34 — R$ 25.819,13 |
| Saídas | 97 — R$ 28.058,43 | 97 — R$ 28.058,43 |
| Saldo em 31/10 | R$ 16.519,94 | R$ 16.519,94 |

Outubro está completo e igual ao banco. Não há nada novo para importar desse arquivo, e por isso ele não resolve a diferença.

## Onde está a diferença

A diferença de R$ 5.225,81 do Sicredi continua, e agora está isolada em novembro:

- Outubro: confere (este extrato).
- Dezembro: confere (extrato enviado antes, 41 lançamentos já na plataforma).
- Novembro: a plataforma tem 32 entradas (R$ 24.332,56) e 66 saídas (R$ 25.661,89) e termina o mês em R$ 15.190,61. Pelo extrato de dezembro, o banco terminou novembro em R$ 9.964,80.

## Passos

1. Receber o extrato do Sicredi de novembro (01/11 a 30/11/2026), tirado do mesmo jeito que este de outubro.
2. Ler o arquivo e validar linha a linha com os saldos impressos.
3. Comparar um a um com o que já existe na plataforma e importar somente o que falta, sem duplicar e sem reabrir o que a equipe já conciliou.
4. Conferir que o Sicredi fecha em R$ 9.964,80 em 30/11 e em R$ 4.481,77 no fim do extrato de dezembro.
5. Tratar o Pix de R$ 4.407,75 que saiu do Asaas em 30/10 e entrou no Bradesco em 03/11, que hoje trava o botão de ativar.
6. Repetir as conferências da tela de ativação e, se passarem, ativar Manaus Centro para o Dashboard e o Fluxo Diário usarem o Fluxo Bancário desde outubro.
7. Abrir as telas depois de ativar para confirmar que os valores sincronizaram.

## Ainda em aberto

- Bradesco: diferença de R$ 11,55 anterior a 13/11. Para localizar, é preciso o extrato do Bradesco de outubro e novembro.

## Detalhes técnicos

- Conta: `bank_accounts` 89a5230c-6c3c-4089-873a-2fc13ee4df9d (SICREDI), `saldo_inicial` 18.759,24 em 2026-09-30 — já correto.
- Importação: hashes com `computeDedupHashes`, arquivo no bucket `bank-statements`, gravação via `commit_verified_bank_import`, pareamento com `autoTransferPairs`.
- Ativação: `school_data_sources` com `status='ativo'`, `dashboard_source` e `daily_flow_source` = `fluxo_caixa`, `opening_balance` = saldo bancário inicial, e registro em `audit_log` (`fonte_fluxo_caixa`).
- Nenhuma regra de cálculo é alterada.
