# Corrigir batidas do ponto direto na plataforma

## Objetivo
Permitir que a Bruna (super_admin) corrija as batidas de um dia de qualquer colaboradora na tela do Ponto, para gerar a planilha da contabilidade na hora. A correção no PontoFopag é feita depois, por fora.

## Como vai funcionar
- Na tabela de dias do Ponto, cada dia ganha um botão "Corrigir batidas".
- Abre uma janela com as batidas originais do PontoFopag e um campo com as batidas corrigidas (ex.: `08:02 12:00 13:01 17:05`). Dá para trocar um horário, incluir uma batida que faltou ou tirar uma batida a mais.
- Ao salvar, horas trabalhadas, extras e atrasos do dia são recalculados com as batidas corrigidas, na tela, no card e na planilha da folha.
- Dia corrigido aparece com selo "Corrigido na plataforma" e mostra as batidas originais ao passar o mouse.
- Botão "Voltar ao original" desfaz a correção.
- A sincronização com o PontoFopag nunca apaga a correção. Quando o PontoFopag passar a trazer as mesmas batidas, o selo muda para "Já igual no PontoFopag", e a correção pode ser removida.
- A colaboradora vê o dia já corrigido no próprio ponto, mas não consegue editar.

## Detalhes técnicos
- Coluna nova `batidas_corrigidas text[]` em `team_time_daily_overrides` (tabela já usada para `batidas_ignoradas`). Nada é gravado em `team_time_daily`; o original do PontoFopag fica intacto.
- Escrita só via `pontofopag-sync`, nova ação `set_day_punches` (super_admin, valida pares HH:MM em ordem crescente), seguindo a regra de escrita só pela Edge Function.
- `src/lib/teamTime/schedule.ts`: `applyIgnoredPunches` passa a usar `batidas_corrigidas` quando houver (substitui as marcações; a correção tem prioridade sobre as batidas ignoradas) e recalcula pelo horário vigente (`horario_override` ou previsto), com a tolerância atual de 10 min.
- `useTeamTime.ts`: carregar a coluna nova nas duas consultas.
- Teste em `src/test`: batida incluída recalcula extras e atrasos; batida removida reduz horas; voltar ao original restaura os valores do PontoFopag.
- Regra registrada em `src/lib/teamTime/AGENTS.md`.
