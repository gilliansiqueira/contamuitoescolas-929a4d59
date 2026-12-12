# Ponto: falta com/sem atestado e horas extras de sábado

## O que encontrei
- **Thauane, sábado 07/11:** batidas 08:51, 08:56 e 14:46. A batida de 08:56 foi desconsiderada na plataforma, o que deixa 08:51–14:46 = **5h55 trabalhadas**. Como sábado não tem horário previsto, essas 5h55 deveriam ser horas extras 50%. Mas a plataforma manteve o número do PontoFopag (00:05, dia marcado como "Marcações Incorretas"), e por isso a planilha de novembro levou só 5 minutos.
- Causa: quando o dia não tem horário previsto (sábado, folga), o recálculo depois de desconsiderar ou corrigir batidas não acontece, e o número antigo do PontoFopag fica valendo. O mesmo erro vale para qualquer colaboradora que trabalhe em dia de folga e tenha batidas ajustadas.
- **Faltas:** hoje a plataforma só reconhece atestado quando o PontoFopag traz a palavra "Atestado". Não dá para marcar à mão, e a coluna "DSR Faltas" da planilha nunca é preenchida.

## O que vou fazer
1. **Marcar falta com ou sem atestado na tela do Ponto:** em cada dia de falta aparece a opção "Com atestado" / "Sem atestado" (quem gerencia o Ponto). A escolha fica salva e vale mais que o que vier do PontoFopag. A sincronização nunca apaga essa escolha.
2. **Planilha automática:**
   - Sem atestado: conta em "Dias Faltas" e gera "DSR Faltas".
   - Com atestado: não desconta horas nem DSR, só os benefícios (VR/VT), como já acontece na aba Benefícios.
   - Regra de DSR: 1 DSR por semana (domingo a sábado) que tiver pelo menos uma falta sem atestado.
3. **Horas extras em dia de folga:** sábado ou folga com batidas fechadas passa a contar todo o tempo trabalhado como extra (50% no sábado, 100% no domingo/feriado). A Thauane fica com 5h55 de extra em 07/11.
4. **Novembro da Thauane:** a planilha de novembro passa a mostrar as 5h55. Como o holerite já foi fechado, vou informar o valor da diferença para vocês mandarem à contabilidade como complemento (ou lançar em dezembro).

## Detalhes técnicos
- Migração: coluna `tipo_ausencia text check in ('atestado','falta')` em `team_time_daily_overrides` (escrita por `can_manage_team_time()`, RLS existente); `pontofopag-sync` nunca grava a coluna.
- `classifyDay` (TeamTimePanel) usa o override antes do texto da ocorrência; mesma regra em PayrollSheet, BenefitsTab e MyTeamTimeCard.
- `payroll.ts`: `hoursFromDays` passa a devolver `dsr` (semanas distintas com falta sem atestado/justificativa).
- `schedule.ts`: sem horário previsto e batidas em pares → `horas_extras = trabalhado`, `situacao='hora_extra'`, remove "Marcações Incorretas".
- Testes vitest: DSR por semana, atestado não gera falta/DSR, sábado 08:51–14:46 = 5h55 extra 50%.
- Registrar regras em `src/lib/teamTime/AGENTS.md`.
