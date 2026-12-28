# Bruna como responsável por WNC e Conta Muito

## Por que você não aparece na lista
Na Central, a lista "Definir responsável" mostra só as colaboradoras e deixa de fora as contas de proprietária (a sua, adm@contamuito, e a da Acy). A regra que grava a responsável já aceita proprietárias; é apenas a lista da tela que as esconde.

## O que será feito

### 1. Liberar as proprietárias na lista de responsáveis
- Você e a Acy passam a aparecer em "Definir responsável", junto com a equipe.
- Só proprietárias continuam podendo trocar a responsável, como hoje.

### 2. Passar as duas empresas para você
- **WNC**: responsável muda de Isabelly para Bruna.
- **Conta Muito**: hoje não tem responsável definida; passa a ser Bruna.
- As duas entram em "Minha carteira" no seu seletor de empresas.

### 3. Seu nome na Central
- Gravar "Bruna" como nome de exibição da sua conta, para a Central não mostrar o início do e-mail.

## O que não muda
- A Isabelly continua com acesso à WNC e segue responsável por Fazenda Rio Grande e Quintal de Casa.
- A Conta Muito continua restrita: só proprietárias enxergam.
- Nenhum dado financeiro, conciliação ou relatório é alterado.
- Pendências, prazos e avisos da WNC passam a contar no seu nome, não mais no da Isabelly.

## Passos
1. Criar uma regra única para "quem pode ser escolhida como responsável" (equipe e proprietárias; clientes nunca) e usá-la na lista da Central.
2. Teste da regra: proprietária aparece, colaboradora aparece, cliente não aparece.
3. Gravar você como responsável de WNC e Conta Muito, com registro no histórico da gestão e na auditoria.
4. Gravar o nome de exibição "Bruna".
5. Conferir no banco de dados as duas empresas e, na tela, a lista com as proprietárias e a WNC/Conta Muito no seu nome.

A troca das duas empresas vale assim que for gravada; a lista corrigida precisa de publicação para valer no site oficial.

## Detalhes técnicos
- `src/components/management/ManagementCenter.tsx` (consulta `management-team-members`): hoje filtra `admins.has(id) && !supers.has(id)`; passa a usar um helper puro (em `src/lib`, com teste em `src/test`) que mantém quem tem papel `admin`, incluindo quem também é `super_admin`.
- Servidor sem alteração: `set_management_responsible` já exige apenas papel `admin` para a responsável e `is_super_admin()` para quem grava; sem migração.
- Dados (mesmos efeitos de `set_management_responsible`, que não pode ser chamada sem sessão): incluir `user_schools` para `998b855d-02a3-44e7-b289-30cc8cb9bc8d` em WNC (`500829fe-e5b4-4a03-af57-9c7cf252d202`) e Conta Muito (`4efd8c7c-0dff-4d6d-87c2-493404494135`); `school_management_settings.responsible_user_id` atualizado na WNC e criado na Conta Muito (ainda sem linha). O gatilho `audit_school_management_settings` grava o histórico; acrescentar nota em `audit_log`.
- `management_responsible_display_names`: incluir `Bruna` para a sua conta (hoje sem nome de exibição).
- O vínculo `user_schools` da Isabelly com a WNC é mantido.
