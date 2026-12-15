# Manaus Centro — fechar o Sicredi e ativar

## O que os dois extratos mostraram

**Outubro** ("Internet_Banking_Sicredi.pdf"): igual à plataforma — 34 entradas (R$ 25.819,13), 97 saídas (R$ 28.058,43), saldo de R$ 16.519,94 em 31/10. Nada para importar.

**Novembro** ("Internet_Banking_Sicredi-2.pdf"): 112 lançamentos, lidos e validados linha a linha com os saldos impressos; termina em R$ 9.964,80. Todos os dias batem com a plataforma, menos 30/11: lá existem só os 4 primeiros lançamentos do dia e faltam os 14 seguintes. É exatamente a diferença de R$ 5.225,81.

Lançamentos de 30/11 que faltam na plataforma:

| Sentido | Descrição | Valor |
|---|---|---|
| Entrada | Pix — Maria de Lourdes da... | 296,00 |
| Saída | Pix — Kathiucia Tharles Brit... | 1.176,00 |
| Saída | Pix — Lohanna Nunes da Silva | 150,00 |
| Saída | Pix — Marcus Anibal Oliveira | 390,00 |
| Saída | Pix — Isaac Ginoris Oramas | 213,04 |
| Saída | Pix — Leticia Karollyne da C... | 150,00 |
| Saída | Pix — Neuziane Mendonca da G... | 270,17 |
| Saída | Pix — Raissa Tavares de Souz... | 347,26 |
| Saída | Pix — Conta Muito Serviço... | 1.750,00 |
| Saída | Boleto — Ambar Energia | 2.525,34 |
| Entrada | Pix — Santoro Ensino de Idiomas | 150,00 |
| Entrada | Pix — Leandro Silva do Ama... | 150,00 |
| Entrada | Pix — Rayanne Pereira Lima | 150,00 |
| Entrada | Pix — Evandro Victor de So... | 1.000,00 |

Total: 5 entradas (R$ 1.746,00) e 9 saídas (R$ 6.971,81).

## Passos

1. Importar somente esses 14 lançamentos de 30/11 no Sicredi, guardando o PDF de novembro como arquivo de origem. Os outros 98 de novembro já existem e não são tocados, então nada duplica e nenhuma conciliação da equipe é reaberta.
2. Conferir o Sicredi: R$ 9.964,80 em 30/11 e R$ 4.481,77 no fim do extrato de dezembro.
3. Verificar se a entrada de R$ 150,00 da própria Santoro tem a saída correspondente em outra conta da escola; se tiver, ligar as duas como transferência. Os demais entram como pendentes para a equipe conciliar normalmente.
4. Tratar o Pix de R$ 4.407,75 que saiu do Asaas em 30/10 e entrou no Bradesco em 03/11, que hoje trava o botão de ativar.
5. Repetir as conferências da tela de ativação e, se passarem, ativar Manaus Centro para o Dashboard e o Fluxo Diário usarem o Fluxo Bancário desde outubro.
6. Abrir as telas depois de ativar para confirmar que os valores sincronizaram.

## Ainda em aberto

- Bradesco: diferença de R$ 11,55 anterior a 13/11. Para localizar, é preciso o extrato do Bradesco de outubro e novembro. Se essa diferença impedir a ativação, eu aviso antes de seguir.

## Detalhes técnicos

- Conta: `bank_accounts` 89a5230c-6c3c-4089-873a-2fc13ee4df9d (SICREDI), `saldo_inicial` 18.759,24 em 2026-09-30 — já correto.
- Importação: hashes com `computeDedupHashes`, arquivo no bucket `bank-statements`, gravação via `commit_verified_bank_import` (rastreável por upload), pareamento com `autoTransferPairs`.
- Ativação: `school_data_sources` com `status='ativo'`, `dashboard_source` e `daily_flow_source` = `fluxo_caixa`, `opening_balance` = saldo bancário inicial, e registro em `audit_log` (`fonte_fluxo_caixa`).
- Atualizar roadmap.md. Nenhuma regra de cálculo é alterada.
