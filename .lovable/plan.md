# Fluxo Diário de Manaus Laranjeiras: saídas do dia 30/12 contadas duas vezes

## O que encontrei

A conta da tela não fecha porque existe um valor escondido no dia 30/12:

```text
Saldo em 29/12                      57.151,15
+ Entrada prevista                   6.363,79
- Saída prevista                    48.371,76
- Operações                          6.561,66
= deveria dar                        8.581,52
  a tela mostra                    -50.824,58
  diferença escondida              -59.406,10
```

Esses R$ 59.406,10 são 19 pagamentos agendados que vieram no extrato do Bradesco (arquivos de 18/12 e 22/12) já com data de 30/12: Influx Holding R$ 40.679,11, Capital de Giro R$ 6.561,66, Simples Nacional, transferências para funcionários etc.

São as mesmas contas que já estão na previsão (R$ 48.371,76 + R$ 6.561,66). Ou seja, o dia 30 desconta duas vezes: uma pela previsão e outra pelo agendamento do extrato, que não aparece em nenhuma coluna.

O mesmo acontece, em valor menor, nos dias 24, 28 e 29/12 (por exemplo, o VR de R$ 1.180,00 em 29/12 sai do saldo sem aparecer na linha).

## Por que acontece

A plataforma já tem a regra certa: pagamento agendado no extrato vale como previsão e substitui a previsão antiga do mesmo período. Ela funciona quando o extrato vem marcado como "lançamento futuro" (caso do Banco do Brasil). O arquivo do Bradesco traz os agendamentos como lançamentos comuns, só com data futura, e por isso a plataforma os tratou como já pagos.

Outras empresas com extrato nessa mesma situação hoje: Manaus Centro (3 lançamentos), Floripa Santa Mônica (2) e Palmital (1).

## O que vou fazer

1. Todo lançamento do extrato com data depois de hoje passa a ser tratado como previsão, mesmo sem a marca de "futuro". Quando o dia chega, ele vira realizado sozinho.
2. Com isso, no Fluxo Diário:
   - os agendamentos do banco aparecem na coluna Saída Prevista (clicáveis, como as outras);
   - a previsão antiga do mesmo período sai, sem duplicar;
   - o saldo de cada dia volta a bater com as colunas da linha.
3. O Dashboard e o fechamento do mês passam a usar exatamente a mesma leitura, para os dois mostrarem o mesmo saldo.
4. Conferir na tela Manaus Laranjeiras (dias 24 a 31/12), Manaus Centro, Floripa Santa Mônica e Palmital, e as duas empresas de Cuiabá que já funcionavam, para garantir que nada mudou nelas.

Resultado esperado em Manaus Laranjeiras: o fechamento previsto de dezembro deixa de ser −R$ 39.828,51 e fica positivo, por volta de R$ 19 mil. O valor exato eu confirmo na tela depois da correção.

Nenhum lançamento, extrato ou conciliação será apagado ou alterado; muda só a leitura.

## Detalhes técnicos

- Causa confirmada por consulta: 36 linhas de `bank_transactions` de Manaus Laranjeiras com `data > hoje` e `is_forecast = false`; soma do dia 30/12 = R$ 59.406,09.
- Efeito: `computeFluxoCutoff` leva o corte mensal até 30/12, então `isReplacedByBankForecast` não retira as previsões nativas (`dataProjetada <= cutoff`), enquanto `buildDailyRows` soma essas linhas como realizado depois do corte (ocultas porque `showReal` é falso).
- Correção em um único ponto: `withCashflowSource` (`src/hooks/useFinancialData.ts`) passa `is_forecast` verdadeiro também quando `row.data > hoje`; `applyCashflowOverlay` já converte isso em `tipoRegistro: 'projetado'`. Nenhum cálculo novo; motores da SSOT inalterados.
- Aplicar a mesma regra onde a conferência usa `forecastTxIds` (`CashflowConference` / `ActivationPreview`).
- Subir `DATA_FETCH_VERSION` para descartar o cache.
- Testes: caso do dia 30/12 em `src/test` (overlay + `buildDailyRows`), verificando que o saldo do dia é igual a saldo anterior + colunas da linha e que a previsão nativa não soma junto com o agendamento.
- Registrar a regra no AGENTS.md do Fluxo Bancário.

## Ideia opcional (fora desta etapa)

Marcar os agendamentos já na importação do Bradesco, para aparecerem como "futuro" também na tela do Fluxo Bancário e não entrarem como pendência de conciliação antes da data.
