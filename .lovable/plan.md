# Planilha de acompanhamento dos extratos

## Entrega
Criar um arquivo Excel para Bruna organizar os extratos, sem alterar a plataforma nem seus dados.

## Escopo confirmado
A consulta encontrou 209 contas ativas não virtuais, distribuídas em 65 empresas ativas. Três contas não têm extrato enviado. Cinco contas têm o último arquivo com fim de período posterior a 28/12/2026; isso será sinalizado, sem confundir agendamentos futuros com atualização do saldo.

## Organização
- Uma linha por conta, preservando contas diferentes do mesmo banco.
- Colunas: empresa, banco cadastrado, nome da conta, agência, conta, data do último envio, início e fim do período desse arquivo, maior fim de período entre os arquivos enviados, nome do último arquivo, observação e controle pessoal em branco.
- Datas em dia/mês/ano; agência e conta como texto para preservar zeros.
- Filtros e cabeçalho fixo para facilitar a organização.
- Marcar contas sem extrato, períodos futuros e contas nomeadas como caixa em dinheiro, sem declarar que estão em atraso.
- Incluir uma aba de orientações e registrar Conta Muito e Demo como empresas ativas sem contas ativas não virtuais.

## Critério das datas
“Último envio” será o arquivo mais recentemente enviado, não o maior período encontrado. Mostrar ambos separadamente evita que um arquivo antigo reenviado ou um agendamento futuro dê uma impressão incorreta de atualização. O fim do período não comprova cobertura contínua de todos os dias.

## Execução e conferência
1. Consultar os dados atuais de cada conta e o último arquivo enviado.
2. Gerar o Excel com cores claras, verde e laranja, pronto para editar no computador.
3. Conferir quantidade de empresas e contas, datas, contas sem envio e preservação dos números de conta.
4. Disponibilizar o arquivo para baixar na conversa.

## Detalhes técnicos
Leitura de schools, bank_accounts e bank_statement_imports na Lovable Cloud. Seleção do último arquivo por created_at e identificação separada do maior periodo_fim. Geração com openpyxl; arquivo final em Files. Nenhuma mudança de dados, permissões ou cálculos financeiros.