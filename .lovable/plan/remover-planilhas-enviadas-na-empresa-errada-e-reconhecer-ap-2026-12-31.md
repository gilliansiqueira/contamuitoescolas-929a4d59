# Remover planilhas enviadas na empresa errada e reconhecer apelidos da empresa

## 1. Remover somente os quatro envios confirmados

Excluir estes envios da aba Cartões, com exclusão em cascata das linhas ligadas a cada um:

| Empresa onde entrou por engano | Quadro | Arquivo | Linhas | Empresa dona da maquininha |
|---|---|---|---:|---|
| São Mateus | Recebimentos | Stone Recebimentos - Novembro.csv | 150 | Cuiabá Goiabeiras |
| Londrina Dom Bosco | Vendas | Relatório de vendas londrina.xlsx | 284 | Rio Verde |
| Fazenda Rio Grande | Vendas | vendas_2025-12-01_2026-11-13_01a1d6ce-239a-74fa-9b52-e733a660b562.xlsx | 216 | Palmital |
| Pinheirinho | Vendas | Relatório de vendas Pinheirinho 30.11.csv | 397 | Manaus Centro |

- Total: 1.047 linhas de conferência de cartões.
- Os quatro envios estão sem ligação com depósitos e sem nenhuma baixa ou justificativa de cartão; nenhum trabalho manual de conciliação será perdido.
- Em Londrina, as 284 linhas têm o mesmo documento do arquivo, inclusive as 5 linhas de Pix sem Stonecode; por isso o envio inteiro será removido, não só as 279 linhas com Stonecode de Rio Verde.
- Registrar cada remoção na auditoria, com empresa, arquivo, quantidade de linhas e motivo.
- Recalcular os resumos de cartões e a cobrança da planilha diária das quatro empresas para que esses arquivos não contem mais como envio válido.
- Não remover nenhum outro envio, não tocar em extratos, lançamentos financeiros, conciliações bancárias, receitas, despesas ou saldos.

## 2. Ensinar que Bairro Alto é AMEC

Criar um cadastro de nomes alternativos por empresa e começar com:

- Empresa na plataforma: **Bairro Alto**.
- Nomes reconhecidos nos arquivos: **AMEC** e **AMEC - Serviços e Livros Educacionais Ltda**.

Esse reconhecimento valerá nas importações de extratos e planilhas de cartões: quando o arquivo identificar explicitamente a empresa como AMEC, a plataforma entenderá que se trata de Bairro Alto, em vez de tratá-la como uma empresa desconhecida.

### Limites para não trocar empresas

- Comparar nome completo normalizado: maiúsculas/minúsculas, acentos e pontuação não atrapalham.
- Não usar semelhança aproximada para decidir sozinha. Um nome parecido, incompleto ou ambíguo não prova a empresa.
- Código da maquininha, CNPJ, banco, agência e conta continuam sendo as provas principais. Um apelido nunca substitui nem derruba uma divergência concreta desses dados.
- Se o nome completo for um apelido cadastrado de outra empresa e essa identificação for única e explícita, o envio na empresa errada será recusado e a mensagem dirá qual é a empresa correta.
- Se o mesmo nome estiver cadastrado em mais de uma empresa, a plataforma não escolherá sozinha; pedirá uma confirmação ou usará os códigos/documentos do arquivo.
- O cadastro e a alteração de apelidos ficam restritos à proprietária; a equipe apenas vê o nome reconhecido na conferência do envio.
- Essa regra serve para identificar arquivos. Não altera classificação financeira, conciliação, resultados ou saldos.

## 3. Detalhes técnicos

- Nova tabela `school_aliases`: `school_id`, nome alternativo, nome normalizado, autor e data do cadastro; exclusão da empresa remove seus apelidos.
- Acesso: leitura somente para quem tem acesso à empresa, escrita somente para `super_admin`, mantendo a política restritiva `can_see_school` e índice pelo nome normalizado.
- Cadastro inicial dos dois apelidos de Bairro Alto na mesma migração.
- Uma única regra de normalização e comparação, com testes, usada pela conferência na tela e pela validação no servidor; nenhuma decisão ficará só no navegador.
- A leitura de nome da empresa usará apenas campos explícitos do cabeçalho do arquivo, como titular/cliente/razão social. Texto solto em uma transação não será usado como prova da empresa.
- As remoções serão feitas pelos IDs dos quatro envios, com contagem antes e depois e registros em `audit_log`.

## 4. Conferência antes de concluir

- Confirmar que os quatro envios e suas 1.047 linhas não existem mais e que não ficaram registros órfãos.
- Confirmar que nenhum outro envio das quatro empresas foi alterado.
- Testar que AMEC e a razão social completa são reconhecidos como Bairro Alto, sem liberar um arquivo com conta ou documento comprovadamente divergentes.
- Testar nome parcial, nome ambíguo e apelido de outra empresa.
- Rodar os testes existentes e os novos, conferir a prévia de importação na tela e deixar a publicação como passo final para valer no site oficial.
