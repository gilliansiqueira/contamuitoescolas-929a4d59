# Saldo do Bradesco: Agência One e Manaus Centro

## O que encontrei

Comparei o que está gravado com os próprios arquivos do Bradesco (OFX de 30/12 e PDF de 15/12).

### Agência One: não há lançamento errado

A diferença que aparece é de R$ 4.651,82 e vem de duas coisas:

- **R$ 4.647,13**: duas faturas de cartão agendadas para 11/01/2027 (R$ 1.879,94 e R$ 2.767,19) que vieram no extrato de hoje. Por causa delas a plataforma passou a tratar o saldo de hoje (R$ 85.220,04) como se fosse o saldo de 11/01 e descontou as faturas antes de comparar.
- **R$ 4,69**: valor que o Bradesco soma ao saldo do arquivo e que ainda não virou lançamento. Ele cresce um pouco a cada dia (era R$ 4,13 em 28/12), o que é típico de rendimento ainda não creditado. Corrijo o que disse antes: não são lançamentos que a plataforma descartou.

Somando só até hoje, a plataforma dá R$ 85.215,35 contra R$ 85.220,04 do banco.

### Manaus Centro: mesmo problema, mais seis lançamentos repetidos

A diferença na tela é de R$ 17.462,50:

| Parte | Valor | O que é |
|---|---|---|
| Lançamentos agendados (31/12, 05/01 e 11/01) | R$ 1.966,37 | Mesmo efeito de data da Agência One |
| Seis lançamentos repetidos | R$ 13.804,69 | Detalhe abaixo |
| Valor que o banco soma ao saldo | R$ 1.691,44 | Ver "Ponto para você confirmar" |

Os seis repetidos (o extrato de 30/12 traz cada um uma vez só):

| Data | Valor | O que aconteceu |
|---|---|---|
| 08/12 | saída R$ 8.500,00 (PIX Roberto Santoro) | O banco mudou a data para 09/12; ficou nos dois dias |
| 08/12 | saída R$ 2.500,00 (PIX Roberto Santoro) | Idem |
| 08/12 | entrada R$ 5.873,71 (PIX Santoro Ensino) | Idem |
| 10/12 | saída R$ 4.445,20 "Provisão gasto cartão" | O banco trocou o nome para "Gastos cartão de crédito" |
| 28/12 | saída R$ 2.116,06 (capital de giro) | Parcela agendada; valor final foi R$ 2.121,44 |
| 28/12 | saída R$ 2.117,14 (capital de giro) | Idem |

Com isso o saldo de Manaus Centro está R$ 13.804,69 abaixo do correto.

### Outras empresas com o mesmo efeito de data

O último extrato de mais seis contas também traz lançamentos agendados e está sendo comparado na data errada: Floripa Santa Mônica, Manaus Laranjeiras (Bradesco e Gravame), Palmital, SJP e Clínica Aniella (Caixa).

## O que vou fazer

1. **Manaus Centro: remover as seis cópias**, guardando cópia de segurança e registro de quem/quando, como nas limpezas anteriores.
   - Nos dois PIX de 08/12 as duas cópias já estão conciliadas iguais: sai a de 08/12.
   - Na entrada de R$ 5.873,71 a cópia de 08/12 está conciliada como transferência e a de 09/12 está pendente: passo a conciliação para a de 09/12 (data que o banco manteve) e removo a de 08/12.
   - Em 10/12 sai a "Provisão"; em 28/12 saem as duas parcelas provisórias. Todas pendentes, sem conciliação a perder.
2. **Corrigir a data do saldo do extrato**: quando o arquivo traz lançamentos agendados, o saldo informado passa a valer para o dia em que o extrato foi baixado, não para a data do último agendamento. Resolve Agência One, Manaus Centro e as outras seis contas.
3. **Evitar que volte a acontecer na importação**:
   - "Provisão gasto cartão" e "Gastos cartão de crédito" do Bradesco, no mesmo dia e valor, passam a ser o mesmo lançamento.
   - Lançamento que entrou como agendado e depois veio no extrato com outro valor (ex.: parcela de capital de giro): a plataforma troca o provisório pelo definitivo quando tem certeza (mesmo dia, mesma descrição, ainda pendente e ausente do extrato novo). Em caso de dúvida não troca nada, só avisa.
   - Aviso na conferência do extrato quando um lançamento gravado não aparece mais em um extrato novo que cobre aquele dia (caso da troca de 08/12 para 09/12), para a equipe decidir.
4. **Conferir** depois: Manaus Centro deve ficar com diferença de R$ 1.691,44 e Agência One com R$ 4,69; repetir a comparação nas outras seis contas e avisar se alguma tiver repetição também.

Nada muda em classificação, receita ou despesa: só saem cópias e muda a data usada para comparar saldo.

## Ponto para você confirmar

Em Manaus Centro o Bradesco informa um "Total" maior que o saldo corrido da conta. No PDF de 15/12: Total R$ 28.751,35 contra saldo R$ 27.074,23. Essa parte era R$ 1.666,56 em 07/12 e está em cerca de R$ 1.700,00 hoje. Parece ser rendimento do Invest Fácil ainda não creditado ou outra aplicação, mas não consigo confirmar pelo arquivo. Dentro dela continuam os R$ 11,55 que já estavam em aberto. Não vou mexer nisso neste plano; se você souber o que é, eu trato em seguida.

## Detalhes técnicos

- Limpeza por `supabase--run_sql` em transação: cópia em `bank_tx_dup_backup`, registro em `audit_log`, `delete_bank_tx`/remoção das linhas `e9c7f047…`, `08091f80…`, `69e74f71…`, `d27974f3…`, `01dcb4b0…`, `fc38f9d5…`; antes, `c4d0a0b9…` recebe `movement_kind='transferencia'`, `transfer_pair_id=f1282b4e…`, `model_item_id=null` e os dados de conciliação da linha de 08/12. Verificar gatilhos de imutabilidade e fechamento do dia antes de executar.
- `statementAnchors.ts`: data da âncora = menor entre `periodo_fim` e o dia do envio (`spDay(created_at)`); `openDayCandidates` e a consulta de `useBankPilot` usam essa mesma data. Testes em `statementAnchors.test.ts` com extrato de 30/12 terminando em 11/01.
- `parsers.ts` (`sameBankEntryText`): equivalência Bradesco "PROVISAO GASTO CART CRED" ≡ "GASTOS CARTAO DE CREDITO".
- Nova regra pura `scheduledReplacement.ts` espelhada no servidor junto de `bank_replace_provisional_charges` (migração): linha gravada com data posterior ao envio do seu extrato, pendente, sem rateio nem par, ausente do arquivo novo que cobre o dia, com uma única linha nova no mesmo dia e descrição equivalente → substitui com backup; qualquer ambiguidade ou mês fechado → não substitui.
- Aviso de "não está mais no extrato" calculado na prévia em `BankAccountsImports.tsx`, só leitura.
- Regras registradas em `supabase/functions/bank-statement-import/AGENTS.md` e `src/components/fluxo-bancario/AGENTS.md`; suíte completa de testes.
