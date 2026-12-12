# Srta Lolli: trazer o projeto antigo inteiro para a plataforma

## Situação hoje
- Os dados da Lolli foram copiados uma vez só, em 26/11: 16.209 vendas, 2.040 despesas, 1.750 lançamentos de fluxo e o restante. Nenhuma venda depois dessa data.
- A Lolli não tem ligação com o Tiny/Olist na plataforma. Hoje a integração só envia lançamentos do banco para o ERP de outras empresas; ela não puxa pedidos.
- A tela da Lolli mostra só a DRE e uma tabela dos dados copiados. Faltam: Resumo, Operação (conciliação de pedidos e contas), Dashboard, Despesas, Fluxo de Caixa, Fretes, Folha, Produtos, Marketing, Chargebacks, Balancete e Importações.
- A Lolli continua "em conferência" e o Fluxo Diário ainda usa a planilha.

## Etapas (cada uma entregue e conferida antes da próxima)

1. **Reconectar o Tiny e puxar pedidos de hora em hora**
   - Alguém da equipe autoriza o Tiny de novo pelo botão de conexão. Os segredos do projeto antigo não são copiados.
   - A plataforma busca de hora em hora os pedidos, as contas a receber e a pagar e o financeiro, e preenche os pedidos que faltam desde 26/11 sem repetir nenhum (um pedido do Tiny vira um único registro).
   - Uma tela de histórico mostra cada sincronização, com erros e a data da última atualização.
2. **Resumo do dia + Operação/conciliação**
   - O Resumo traz os números do dia e o aviso de dados atrasados.
   - A Operação traz conciliação de pedidos × pagamentos × contas do Tiny, aprovação automática de pedidos na janela configurada e a seleção do que fica de fora (lista de pedidos ignorados).
3. **Dashboard, Despesas, Fluxo de Caixa e Balancete**: todos tiram os números da mesma DRE da Lolli. Nenhuma tela faz cálculo próprio.
4. **Fretes, Folha, Produtos/custos, Marketing, Chargebacks e Taxas de cartão/gateway**, com lançamentos manuais.
5. **Importações de planilhas** (transportadora, gateway, devoluções etc.), com rastreio de origem e exclusão em cascata.
6. **Conferência final**: os totais de novembro e dezembro têm que bater com o projeto antigo. Depois disso, o antigo para de sincronizar, para os dois não puxarem o Tiny ao mesmo tempo.

## Detalhes técnicos
- Fonte: snapshot do projeto antigo (TanStack Start, server functions). A sincronização fica em `src/lib/olist/sync.server.ts` (~1.500 linhas), `client-v3`/`oauth-v3`/`financeiro.server.ts`, `routes/api/public/hooks/sync-olist.ts` e `aprovar-pedidos.ts`, chamados por pg_cron.
- Destino (Vite + Edge Functions): uma nova Edge Function `lolli-olist-pull` com o OAuth v3 próprio da Lolli, separada do `olist-sync`, que só envia. Ela grava em `lolli_sales`, `lolli_expenses`, `lolli_cash_flow_entries` etc. com `origem_upload_id` de um `lolli_import_batches` por execução (source_kind `olist_sync`), com upsert por `olist_pedido_id`/`external_id`. Agendamento de hora em hora pelo agendador gerenciado, ou seja, 24 execuções por dia.
- Telas portadas para `src/components/lolli/*.lolli.tsx`, trocando server functions por consultas e RPCs. As regras puras (`conciliacao-contas`, `janela-aprovacao`, `pedidos-pagamento`, `chargebacks`, `acquirer-sales`, `operacao-selection`) são copiadas com os testes delas.
- Dados financeiros só via `useLolliDRE`/`buildCommerceDRE`. Tabelas novas com `school_id` recebem a política RESTRICTIVE `can_see_school`.
- Registrar as decisões em `src/components/lolli/AGENTS.md`.

## Antes de começar
- Alguém com acesso ao Tiny da Lolli precisa autorizar a conexão na etapa 1.
- Pausar a sincronização do projeto antigo só depois da etapa 6.
