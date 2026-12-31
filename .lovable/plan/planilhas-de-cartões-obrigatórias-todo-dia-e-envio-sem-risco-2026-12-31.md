# Planilhas de cartões obrigatórias todo dia e envio sem risco de conta trocada

## O que encontrei hoje

- 67 empresas ativas; 56 receberam depósito de cartão nos últimos 30 dias.
- Só 34 já enviaram alguma planilha de recebimentos; 45 têm depósito de cartão e nenhuma planilha nos últimos 7 dias.
- 41 empresas têm conta Stone; 15 recebem cartão por outro banco (Rede, Sicredi, PagSeguro etc.), então um aviso só no extrato da Stone não alcançaria todas.
- Das 209 contas, 77 estão sem agência ou número e 177 sem o código do banco. Por isso, dos envios do último mês, 1.839 passaram sem conferência de conta e só 212 foram conferidos.
- Na planilha de cartões a maquininha é escolhida à mão, e nada confere se o arquivo é mesmo daquela empresa.
- O arquivo da Stone já traz o CNPJ e o Stonecode da empresa; o da Rede traz o estabelecimento. O OFX dos bancos traz banco, agência e conta. Ou seja: os próprios arquivos dizem de quem são.

## 1. Quando o aviso aparece (sugestão)

Três momentos, porque cada um pega uma situação diferente:

1. **Ao entrar na plataforma** — na faixa de avisos que a equipe já vê: "Faltam as planilhas de cartões de hoje: Empresa A, Empresa B…", só com as empresas da carteira da própria pessoa, com atalho direto para a aba Cartões. Fica visível até a planilha subir.
2. **Logo depois de subir um extrato com depósito de cartão** — vale para Stone e para qualquer outro banco onde o cartão cai (resolve as 15 empresas sem Stone). Abre uma tela: "Este extrato trouxe N depósitos de cartão. Envie agora a planilha de recebimentos", com o botão de envio ali mesmo.
3. **Nas Tarefas do dia da Central** — nova tarefa "Planilha de cartões enviada", marcada sozinha pela plataforma quando a planilha do dia entra. Aparece no acompanhamento junto com a conciliação, então quem não enviou fica visível para a gestão.

Empresa "que trabalha com cartões" é definida pela plataforma, sem cadastro: teve depósito de cartão nos últimos 30 dias ou já enviou planilha de maquininha. Empresa sem cartão não recebe aviso nem tarefa.

## 2. Deixar claro que é obrigatório

- Texto fixo na aba Cartões e na tela de envio de extratos: "Extratos e planilhas de cartões são enviados todos os dias."
- A tarefa do dia só fica concluída com a planilha de cada maquininha da empresa enviada naquele dia útil.
- O fechamento do dia já fica travado quando há depósito de cartão sem planilha; isso continua igual.
- Na Central, a empresa aparece como atrasada quando passa do dia sem a planilha, igual acontece com o extrato.

## 3. Não ser possível errar o arquivo — sem digitar agência e conta

### Extratos

- **A plataforma aprende a conta pelo próprio arquivo.** No primeiro envio em cada conta, ela lê banco, agência e número no arquivo e mostra: "Este arquivo é do Bradesco, agência 1234, conta 56789-0. Esta é a conta 'Bradesco Matriz'?". Um clique confirma e o cadastro fica preenchido sozinho. Ninguém digita nada.
- **Depois de aprendida, a conta fica travada:** arquivo de outro banco, outra agência ou outra conta é recusado, com a mensagem dizendo de qual conta ele é.
- **A plataforma sugere a conta certa:** ao escolher o arquivo, se ele pertencer a outra conta da mesma empresa, a tela já troca para a conta correta e avisa. Se pertencer a uma conta de outra empresa, o envio é recusado.
- **Arquivos que não trazem o número da conta** (PDF em foto, algumas planilhas): a conferência usa o que o arquivo tem — o saldo inicial precisa continuar o último saldo gravado daquela conta e os lançamentos não podem já existir em outra conta. Se o saldo não continuar ou os lançamentos forem de outra conta, recusa. Quando não houver como provar nada, continua o aviso atual com confirmação.
- **Planilha de cartões no lugar do extrato:** já é recusada hoje; a mensagem passa a levar direto para a aba Cartões.
- Só a proprietária pode destravar ou trocar a conta aprendida (por exemplo, quando o banco muda o número).

### Planilhas de cartões

- **A maquininha deixa de ser escolhida à mão:** a plataforma reconhece Stone, Rede e as demais pelo formato do arquivo.
- **A empresa é conferida pelo arquivo:** na Stone pelo CNPJ e Stonecode; na Rede pelo estabelecimento. No primeiro envio a plataforma guarda esses códigos na empresa; a partir daí, planilha com código de outra empresa é recusada, dizendo de qual empresa ela é.
- **Tipo errado:** relatório de vendas enviado no campo de recebimentos (ou o contrário) é recusado com orientação.
- **Período:** planilha que não cobre o dia de hoje não marca a tarefa do dia como feita; a tela mostra até que dia ela vai.
- Continuam valendo as travas atuais: Stone ID em número científico, totais que não fecham e linhas incoerentes.

## O que muda em uma regra antiga

Hoje a regra é "nunca bloquear a rotina; só avisar quando faltar informação". Com este plano, o bloqueio passa a valer **quando o arquivo prova que é de outra conta ou de outra empresa**, usando o que a plataforma aprendeu e alguém confirmou. Falta de informação continua sendo só aviso. As empresas com a liberação especial de extrato continuam liberadas.

## O que não muda

- Receitas, despesas, saldos, conciliações e relatórios: nada é recalculado.
- Nenhum envio antigo é apagado nem reprocessado.
- Clientes não veem esses avisos; são só da equipe.

## Ordem de execução

1. Reconhecimento automático da maquininha e conferência da empresa nas planilhas de cartões.
2. Aprendizado e trava da conta nos extratos, com sugestão da conta certa.
3. Tarefa do dia "Planilha de cartões enviada" e marcação automática.
4. Aviso ao entrar e tela depois do extrato com depósito de cartão.
5. Preencher de início os códigos das empresas que já enviaram planilhas (30 empresas com Stonecode), conferindo os 2 códigos que hoje aparecem em mais de uma empresa antes de travar.
6. Testes e conferência nas telas com uma empresa Stone, uma Rede e uma sem Stone.

## Detalhes técnicos

- `bank_accounts`: preencher `bank_code`, `agencia`, `conta`, `holder_document` e `identity_verified=true` por RPC `confirm_bank_account_identity` a partir da identidade lida no servidor (`bank-statement-import/header.ts`), com registro em `audit_log`; destravar só `is_super_admin()`. Nunca preencher em silêncio a partir de extratos antigos: sempre com confirmação de uma pessoa no envio.
- `bankIdentity.ts` (compartilhado) e espelho SQL: conta com `identity_verified` e divergência concreta = bloqueio (já é a regra); nova etapa de roteamento que compara a identidade do arquivo com todas as contas da empresa e, por RPC SECURITY DEFINER que só devolve nome da empresa/conta, com contas de outras empresas.
- Fallback sem identidade: continuidade de saldo (`statementAnchors.ts`) e `likelyOtherAccount` passam de aviso a bloqueio apenas quando a evidência é completa (saldo impresso diverge do último saldo âncora e fecha com outra conta, ou todas as linhas existem em outra conta).
- Cartões: nova tabela `card_merchant_ids` (`school_id`, `adquirente`, `tipo` = stonecode | documento | estabelecimento, `valor`, origem do envio), RLS de equipe + política RESTRICTIVE `can_see_school`; gatilho em `card_sheet_rows` recusa linha cujo código pertence a outra empresa. `detectAcquirer(header)` em `cardSheetParse.ts` (puro, testado) substitui o seletor manual; `kind` validado pelo cabeçalho.
- Tarefa do dia: novo `daily_task_templates` `planilha_cartoes` com `check_kind='auto'`; `ensure_daily_tasks` cria só para empresas com cartão (função `school_uses_cards(_school)` = `card_like` em entradas dos últimos 30 dias ou `card_sheet_imports` de recebimento) e marca quando há envio de recebimento com `imported_at` no dia (fuso de São Paulo) para cada adquirente usada; nunca desfaz marcação da equipe.
- Avisos: `cardSheetAlerts` em `teamAlerts.ts` (puro, testado), filtrado por `onlyMine`; diálogo pós-envio em `BankAccountsImports.tsx` usando `card_like` nas linhas inseridas.
- Regras novas em `supabase/functions/bank-statement-import/AGENTS.md` e `src/components/fluxo-bancario/AGENTS.md`; memória da regra de obrigatoriedade diária.

## Ideias opcionais

- Horário limite (por exemplo 14h) a partir do qual a planilha não enviada passa a contar como atraso no placar da equipe.
- Um único campo "Solte aqui os arquivos do dia" por empresa, em que a plataforma separa sozinha extratos e planilhas de cartões e manda cada um para o lugar certo.
