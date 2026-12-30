# Saldo inicial de dezembro na Quintal de Casa

## O que encontrei

Você entendeu certo. O saldo inicial de dezembro está herdando previsão da planilha junto com o realizado do banco.

Em novembro, a Quintal ainda tem 270 recebimentos **previstos** vindos das planilhas antigas (R$ 172.545,40). Quando ativamos o Fluxo Bancário, o realizado da planilha saiu e entrou o extrato, mas essas previsões ficaram. Como novembro já tem o extrato completo, elas somam em cima do que realmente entrou no banco.

Conferência no CNPJ QdC Ecoturismo, que bate com o que você viu:

```text
Saldo real das contas em 30/11          R$  6.963,51
+ previsões da planilha em novembro     R$ 13.730,37
+ parte das previsões sem CNPJ          R$     69,09
= saldo inicial de dezembro na tela     R$ 20.762,97
```

O mesmo acontece nas outras seleções:

| Seleção | Deveria abrir dezembro com | Previsão somada a mais |
|---|---|---|
| QdC Ecoturismo | R$ 6.963,51 | R$ 13.799,46 |
| QdC Expedições | R$ 6.571,20 | R$ 158.745,94 |
| As duas juntas | R$ 13.534,71 | R$ 172.545,40 |

Dezembro tem o mesmo efeito dentro do mês: 207 previsões da planilha até 30/12 (R$ 119.322,88) somam junto com o que já entrou no extrato.

Só a Quintal de Casa tem previsões desse tipo; nenhuma outra empresa é afetada.

## O que vou fazer

1. Ajustar a regra oficial do saldo: previsão da planilha só conta **depois** do último dia com extrato. Até esse dia vale somente o realizado — exatamente como já funciona para contas a pagar, cartões e cheques previstos.
2. Manter como está: previsões de dias futuros, previsões do dia de hoje ainda não realizadas e pagamentos agendados no extrato.
3. Criar um teste da regra com os números de novembro (mês encerrado com extrato + previsões da planilha → saldo final igual ao do banco) e um para mês em andamento.
4. Conferir que o saldo inicial de dezembro passa a R$ 6.963,51 (Ecoturismo), R$ 6.571,20 (Expedições) e R$ 13.534,71 (as duas juntas), no Fluxo Diário e no Dashboard.

Nada é apagado: as previsões continuam gravadas e aparecem na coluna "Entrada Prevista" para comparar com o realizado. O fechamento por competência não é tocado.

## Efeitos que você vai notar

- O saldo inicial e o saldo final de dezembro caem pelos valores da tabela acima.
- Outubro da Quintal também muda no Dashboard: hoje ele soma 223 previsões da planilha (R$ 195.962,35) junto com o realizado. Isso não altera os saldos de novembro em diante, que partem do saldo do banco em 31/10 (R$ 36.554,70).
- Precisa publicar para valer no site oficial.

## Detalhes técnicos

- Causa: em `includeEntryForMonth` (`src/lib/periodMovement.ts`), mês com fonte `fluxo` aceita toda linha `origem === 'fluxo'`, inclusive `tipoRegistro === 'projetado'`. `applyCashflowOverlay` remove só o realizado da planilha a partir do início; as previsões da planilha (`origem='fluxo'`, `tipo_registro='projetado'`) permanecem.
- Correção: para `origem === 'fluxo'` com `tipoRegistro === 'projetado'`, incluir só quando não há corte no mês, a data é posterior ao corte (`computeFluxoCutoff`) ou é hoje. Agendados do extrato (data futura) continuam entrando por serem posteriores ao corte.
- `buildDailyRows` já ignora previsto até o corte no saldo projetado; `Dashboard` e `CashFlow` usam `includeEntryForMonth`, então acompanham sem código próprio.
- Testes em `src/test/periodMovement.test.ts`; rodar a suíte inteira. Subir a versão do cache do financeiro e registrar a regra no AGENTS.md.
