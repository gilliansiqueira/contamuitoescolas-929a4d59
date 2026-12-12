# Contorno fora do total de pendências

## O que muda para a equipe
- Nova opção por empresa: **"Não contar pendências de conciliação"**, ligada só na Contorno (somente a dona da conta liga/desliga).
- Com ela ligada, as pendências da Contorno deixam de entrar:
  - no total de pendências da equipe na Central (visão de gerência);
  - no total da carteira da Tami ("Meu dia" e avisos da equipe);
  - na bolinha de atraso da Contorno, que passa a aparecer como "conciliação dispensada" em vez de vermelho.
- Nada é apagado nem conciliado: os lançamentos continuam pendentes e visíveis no Fluxo Bancário da Contorno, e Caixa, Resultado e relatórios não mudam.
- Quando descobrirem como conciliar, basta desligar a opção e as pendências voltam a contar.

## Detalhes técnicos
- Flag em `school_features` (chave `recon_ignorar_pendencias`), seguindo o padrão de liberação por empresa.
- As RPCs `get_management_daily_status` e `get_management_reconciliation_backlog` (e o resumo de `get_management_portfolio`) passam a excluir das contagens as empresas com a flag, devolvendo um campo `recon_dispensada` para a interface mostrar o estado neutro.
- `useMyDay`/`TeamAlerts`/Central usam esse campo; nenhuma regra financeira (SSOT) é tocada.
- Teste para a regra de exclusão; regra registrada no AGENTS.md.
