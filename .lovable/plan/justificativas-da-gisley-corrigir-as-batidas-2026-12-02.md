# Justificativas da Gisley: corrigir as batidas

## O que aconteceu
As duas justificativas aceitas da Gisley (27/11 e 30/11) usaram o botão "Aceitar" comum. Esse botão só tira as horas devidas do dia; ele não mexe nas batidas. Por isso o ponto continua com 3 batidas nesses dias. A correção das batidas acontece só com o botão novo "Aceitar e corrigir batidas".

Batidas de hoje e horário informado na justificativa:

| Dia | Batidas no ponto | Justificativa | Batidas corrigidas |
|---|---|---|---|
| 27/11 (aceita) | 08:58 12:36 18:57 | volta do almoço 13h36 | 08:58 12:36 13:36 18:57 |
| 30/11 (aceita) | 09:04 14:35 18:59 | volta do almoço 15h35 | 09:04 14:35 15:35 18:59 |
| 03/11 (pendente) | 09:05 13:19 14:20 | saída 18h55 | 09:05 13:19 14:20 18:55 |
| 09/11 (pendente) | 09:05 15:12 19:14 | volta do almoço 16:12 | 09:05 15:12 16:12 19:14 |
| 10/11 (pendente) | 08:58 12:14 13:17 | saída 18h45 | 08:58 12:14 13:17 18:45 |
| 16/11 (pendente) | 13:16 14:16 19:03 | entrada 9h05 | 09:05 13:16 14:16 19:03 |

## O que vou fazer
1. **Gisley agora:** gravar as batidas corrigidas de 27/11 e 30/11, que já foram aceitas. As 4 pendentes ficam para você aceitar, e na hora de aceitar o horário já aparece preenchido (item 2).
2. **Aceitar já corrige:** ao aceitar uma justificativa, a plataforma lê o horário escrito no motivo (ex.: "13h36", "16:12"), encaixa nas batidas do dia e abre a correção já preenchida para você só confirmar. Se o motivo não tiver horário (atestado, por exemplo), aceita normalmente, sem mexer nas batidas.
3. **Justificativas já aceitas** de qualquer colaboradora ganham o botão "Corrigir batidas" com a sugestão preenchida.

## Detalhes técnicos
- Função pura `suggestPunchesFromReason(marcacoes, motivo)` em `src/lib/teamTime/schedule.ts`: extrai horários `\d{1,2}(h|:)\d{2}`, junta às marcações, ordena e devolve só se ficar par e crescente; caso contrário retorna null.
- `CorrigirBatidas` recebe `initial` com a sugestão; "Aceitar" passa a abrir o popover quando há sugestão; sem sugestão aceita direto.
- Dados: upsert em `team_time_daily_overrides.batidas_corrigidas` para Gisley em 2026-11-27 e 2026-11-30.
- Teste: os seis motivos acima geram as batidas da tabela; motivo sem horário retorna null.
