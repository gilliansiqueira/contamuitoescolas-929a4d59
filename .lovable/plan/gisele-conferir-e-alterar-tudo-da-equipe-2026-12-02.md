# Gisele: conferir e alterar tudo da Equipe

## Como está hoje (conferido)
A Gisele tem a permissão de ver o Ponto. Por isso ela já vê as abas Ponto e Benefícios, mas só consegue olhar. Todas as alterações são exclusivas da proprietária: corrigir batidas, aceitar justificativas, horários, faltas, PIX, folha e sincronizar o PontoFopag. As abas Acompanhamento e Tarefas modelo também não aparecem para ela.

## O que muda
- É criada uma permissão nova, "gerenciar a equipe", e ela é dada só à Gisele.
- Com essa permissão, a Gisele pode:
  - **Ponto:** sincronizar, corrigir batidas, aceitar ou recusar justificativas, mudar horários e datas de desligamento e ligar logins.
  - **Benefícios:** dias úteis, VT, VR, ajuste de faltas, chave PIX e líquidos.
  - **Planilha da folha:** editar e enviar relatórios do plano.
  - **Acompanhamento:** a aba passa a aparecer para ela.
- Ela continua sem poder mudar papéis, permissões ou contas de proprietária. Nada muda para as outras pessoas.

## Detalhes técnicos
- Função `can_manage_team_time()` = `is_super_admin() OR user_permissions 'ponto_manage'`, com security definer. A Gisele recebe `ponto_manage`.
- As políticas de escrita de `team_benefit_month`, `team_payroll_defaults`, `team_payroll_month`, `team_payroll_uploads`, `team_time_daily_overrides`, `team_time_justifications` (revisar e apagar) e `team_time_employees` passam a usar a nova função. A leitura continua com `can_view_team_time()`.
- No `pontofopag-sync`, a checagem `is_super_admin` vira `can_manage_team_time`.
- No `useAuth`, entra `canManageTeamTime`. Os `canEdit={isSuperAdmin}` do Ponto, Benefícios, PayrollSheet e da aba Acompanhamento do TeamHub passam a usá-lo.
- A política de `team_activity_events` passa a liberar a leitura também para quem tem `ponto_manage`.
- Registro no AGENTS.md (pontofopag-sync e teamTime).
