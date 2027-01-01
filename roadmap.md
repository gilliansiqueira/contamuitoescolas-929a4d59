# Roadmap

## Padronização visual das pendências
- [x] Entradas e lotes verdes, saídas vermelhas; rótulos de direção e apresentação uniforme sem alterar cálculos.
- [x] Conferidos São Carlos e Bairro Alto com conta temporária: lote fechado/expandido, entrada, saída, depósito sem detalhamento, celular e aba Cartões; 22 testes aprovados e compilação sem erros.

## São Carlos — duplicados no Banco do Brasil
- [x] Guardadas 14 cópias de segurança e removidas apenas as repetições; preservados os 22 novos e 61 originais OFX de 01–17/12
- [x] Conferidos vínculos e saldo corrente por consulta: 18/12 R$ 0,00 após movimentos posteriores ao OFX; 28/12 R$ 16.599,92; planilha sem saldo impresso, sem conferência visual com conta da usuária
- [x] Comparação de textos genéricos BB testada com pareamento um para um; 649 testes aprovados, 5 pulados

## Texto da IA nos relatórios mensais
- [x] Usar as categorias reais da Análise de Despesas, nunca `fluxo_realizado`
- [x] Retirar toda a seção de próximos passos dos relatórios, mantendo a Projeção inalterada
- [x] Testar São Mateus/novembro e Pinheirinho com Fluxo Bancário ativo; 19 testes aprovados

# Srta Lolli no projeto novo
1. [x] Puxar pedidos do Tiny de hora em hora (aguarda autorização da Olist da Lolli para rodar)
2. [ ] Resumo do dia + Operação/conciliação
3. [ ] Dashboard, Despesas, Fluxo de Caixa e Balancete (pela DRE da Lolli)
4. [ ] Fretes, Folha, Produtos/custos, Marketing, Chargebacks, Taxas
5. [ ] Importações de planilhas
6. [ ] Conferência final contra o projeto antigo e desligar a sincronização dele

## Ativar Fluxo Bancário — Praia da Costa e Manaus Centro
- [x] Importar os 4 extratos PDF de Manaus Centro (Sicredi, Asaas, Stone, Bradesco) sem duplicar nem reabrir conciliados
- [x] Praia da Costa: saldo de partida de 30/09 corrigido (Itaú, Stone) e Fluxo Bancário ativado
- [x] Manaus Centro: importar os 14 lançamentos faltantes de 30/11 do Sicredi; saldo confere em 30/11 (R$ 9.964,80) e 14/12 (R$ 4.481,77), sem duplicar os 98 existentes
- [x] Manaus Centro: tratar as duas pontas do repasse entre meses de R$ 4.407,75 como operações nas datas reais; ativar pelo botão oficial, com saldo inicial R$ 56.250,58 desde outubro
- [x] Manaus Centro: conferir o Fluxo Diário de dezembro com os lançamentos bancários após ativar
- [ ] Manaus Centro: Bradesco R$ 11,55 acima do extrato desde antes de 13/11 — aguarda extrato de outubro/novembro

## Quintal de Casa — despesas de novembro/2026
- [x] Importar 521 despesas (R$ 219.087,23), retirando só as três cópias autorizadas e excluindo dezembro.
- [x] Conferir totais por categoria, preservar entradas e passeios e verificar Dados (521 despesas) e Fluxo Diário de novembro com conta temporária.

## Pendências de cartão por cartão (planilha da maquininha)
- [x] 1. Investigar os dias que não fecham e definir a regra de ligação depósito × cartões (por maquininha, bandeira e produto; 94% dos cartões pagos de out–dez ligam)
- [x] 2. Planilhas Stone relidas pelo conteúdo original no servidor (colunas trocadas deixam de afetar)
- [x] 3. Regra de ligação no servidor + contagem única de pendências (ensaio com Cuiabá Jardim Itália: 58 → 98 = 58 − 14 depósitos + 54 cartões)
- [x] 4. Tela: cartões dentro do depósito, baixa cartão por cartão, justificativa e avisos (falta ver com depósito real a partir de 18/12)
- [x] 5. Fechamento do dia travado e Central usando a contagem única
- [x] 6. Vale só para depósitos a partir de 18/12/2026 (pedido da Bruna); anteriores seguem do jeito antigo — contagem antiga conferida idêntica em todas as empresas
- [x] 7. Estender a Rede, conferida em Bairro Alto.
- [ ] Estender PagSeguro, Getnet, Sicredi e Asaas após conferir cada formato.

## Proteção contra tela branca após publicar
- [x] Proteger todas as telas carregadas sob demanda e importações auxiliares, sem alterar dados.
- [x] Exibir mensagem de recuperação e conferir versão ao navegar.
- [x] Testar recarga única e mensagem de erro na prévia (aviso e import real ausente; tentativa manual recupera a tela).

- [x] São Carlos: saídas previstas de 01/12 a 17/12 repostas (Contas pagas.xlsx) e previsão a partir de 18/12 atualizada; 26–30/11 sem dados no arquivo.

## Contas antecipadas no Fluxo Diário
- [x] Marcação “Já foi paga” reversível, em lote, com auditoria e sem efeito retroativo nas marcações antigas
- [x] Sugestões de saídas do extrato sem baixa automática e sem reutilizar a mesma saída
- [x] Janela de contas do dia no computador e celular, com desfazer e observação quando não houver vínculo
- [x] Fonte oficial de projeções, Meu Dia e consultas atualizados sem recálculo fora da SSOT
- [x] 36 testes aprovados; baixa/desfazer conferidos na prévia, cliente somente leitura e Dourados com sugestão real, sem baixas automáticas
- [x] Botão “Ver contas (N)” em cada dia previsto, valor de Saída Prevista clicável e aviso “Conferir contas em aberto” com lista do período; conferido em Dourados (71 contas, sem gravar) e marcar/desfazer em lote em empresa temporária

## Consulta dos lançamentos diários pelos clientes
- [x] Detalhes das quatro colunas no computador e celular, somente leitura
- [x] Testes de correspondência com totais, período e histórico mensal; 36 testes aprovados
- [x] Conferência com conta cliente temporária nos quatro detalhes, computador e celular; janela operacional da equipe preservada, sem gravar pagamentos

## Agendamentos do extrato contados em dobro (Manaus Laranjeiras)
- [x] Extrato com data futura tratado como previsão (Fluxo Diário e avisos do Dashboard); conferido na tela em Manaus Laranjeiras (fechamento R$ 9.179,84) e Manaus Centro; Cuiabá sem mudança (já marcado como futuro); Floripa Santa Mônica e Palmital não abertos na tela
- [x] Quintal de Casa: com o filtro de CNPJ ligado, o realizado do extrato (nov/2026 em diante) entra inteiro, sem separar Expedições/Ecoturismo; contas bancárias sem CNPJ vinculado (`holder_entity_id` vazio). Aguarda decisão da Bruna.
- [ ] Quintal de Casa: fechamento por competência (Relatório Realizado) vazio em novembro e dezembro/2026 — preenchimento é da equipe.
- [ ] Quintal de Casa: aplicações (XP e Inter Investimento, ~R$ 615 mil informados em 27/10) não estão no Fluxo Bancário; o saldo do Fluxo Diário passou a ser só o das contas correntes e o quadro de saldos dos bancos mostra diferença. Aguarda decisão da Bruna.

- [x] Lista de empresas que receberam extrato hoje (30/12), por conta, mais vendas/cartões — pedido da Bruna
- [ ] Clínica Aniella: as duas contas da Caixa estão cadastradas com o mesmo número (00376 / 000578496671-1); aguarda a Bruna informar o número certo de cada uma. Falta também um extrato da CEF Aniella com saldo (OFX/PDF) para confirmar R$ 71,02 em 21/12.

## Sicoob — nomes dos favorecidos
- [x] Leitura do complemento e reenvio sem duplicar nem sobrescrever edição da equipe
- [x] Completar dezembro da Praia da Costa a partir do PDF autorizado: 66 nomes, 69 lançamentos e valores preservados
- [x] Conferir leitura real, saldo e tela com conta temporária: Roberto Santoro em 30/12, R$ 7.000,00; 702 testes passaram

## Cartões em lista e lotes — Stone e Rede
- [x] Liberar cobertura da Rede e consultas de cartões/lotes sem alterar cálculos financeiros. Bairro Alto: 39 cartões ligados.
- [x] Lista em Movimentações; lotes expansíveis em Pendências e Cartões; identificadores e baixas persistentes.
- [x] Exportar identificadores e conferir as três telas com conta temporária; São Carlos e Bairro Alto, computador/celular. Baixa exercitada com resposta simulada, sem alterar cartões reais.

## Lotes como uma pendência — ajuste
- [x] Contadores e valores por lote na Central e Fluxo Bancário; Stone e Rede consistentes.
- [x] Flecha, identificação e cartões restantes no lote; aviso de disponibilidade por empresa.
- [x] 723 testes aprovados (5 pulados); São Carlos e Bairro Alto nas três telas, celular e aviso de Manaus Centro. Baixa simulada, sem mudar cartões reais.

## Planilhas de cartões obrigatórias e envio sem conta trocada
- [x] Maquininha reconhecida pelo arquivo; planilha com código de outra empresa recusada (tela + servidor); 7 códigos em duas empresas resolvidos com a Bruna.
- [x] Extrato: conta aprendida pelo arquivo com confirmação, conta conferida travada, troca automática para a conta certa e recusa de arquivo de outra empresa.
- [x] Tarefa do dia "Planilha de cartões enviada", aviso ao entrar e pedido da planilha depois de extrato com depósito de cartão.
- [x] 740 testes aprovados; três travas conferidas na tela com conta temporária e arquivos de teste, sem gravar nada.
- [ ] Aviso ao entrar e tarefa do dia não foram vistos na tela (a conta de teste não é responsável por empresa); aprendizado da conta não foi confirmado até o fim com extrato real.
- [ ] Arquivo sem número de conta (PDF em foto, algumas planilhas): conferência pela continuidade do saldo ainda não bloqueia; segue o aviso atual.
- [x] Removidos os 4 envios antigos na empresa errada (1.047 linhas, sem baixas/ligações), com auditoria e sem órfãos; Bairro Alto = AMEC reconhecido por apelido exato em extratos e planilhas, com recusa em outra empresa.
- [ ] Central: marcar a empresa como atrasada no placar quando faltar a planilha do dia (hoje aparece no aviso e na tarefa).

## Avisos de importação sem bloqueio por identidade
- [x] Extratos e planilhas: divergências de empresa/conta/maquininha com aviso e continuação registrada, preservando permissões e leitura confiável.
- [x] Tela única com alertas de cobertura e saldo, e encaminhamento de relatório de cartão para Cartões; conferida com conta temporária no computador e celular, gravações simuladas.
- [x] Testes das regras e documentação: 759 testes da plataforma, 13 das funções e 10 verificações SQL isoladas; compilação sem erros.
- [ ] Publicar as novas telas no site oficial — aguarda ação da Bruna. Não foi feita importação real até o fim no banco de produção.

## Pendências: cores, motivo do "sem detalhamento" e lotes desde setembro
- [x] Cores de entrada (verde) e saída (vermelho) de volta na lista de pendências.
- [x] Lotes de cartão desde 01/09/2026 em todas as empresas; antes de 18/12 só depósitos pendentes. Ligação recalculada.
- [x] Planilha "Aberto" com depósito no extrato e valor batendo abre o lote (Bairro Alto 28/12).
- [x] Motivo do "sem detalhamento" na linha, resumo por empresa, filtro e coluna nos Excel.
- [x] Conferido na Central com conta temporária (Bairro Alto: 28/12 em lote pelo extrato, selo de sem detalhamento, filtro e cores); testes aprovados. Não conferi visualmente uma empresa com lotes de setembro (só nos dados: 806 depósitos antigos ligados em 28 empresas).
- [ ] Publicar — aguarda a Bruna.
