# Conferência de arquivos com avisos, sem bloqueio por identidade

## Objetivo
Antes de publicar, substituir as recusas de identidade por uma tela clara de avisos. A equipe pode conferir, corrigir o destino ou continuar o envio conscientemente.

## Tela de aviso
Reunir os problemas encontrados antes de gravar, com botões **Voltar e conferir** e **Estou ciente, continuar**. Oferecer também o destino correto quando ele puder ser identificado e a pessoa tiver acesso. Não trocar a conta silenciosamente.

Exemplos:
- **Empresa:** “Este extrato não parece pertencer a Bairro Alto / AMEC. Pelo nome, parece ser de Manaus Centro. Confira antes de continuar.”
- **Banco/conta:** “O arquivo indica Banco do Brasil, mas você selecionou Itaú. Confira a conta escolhida.”
- **Tipo de arquivo:** “Este arquivo parece ser uma planilha de recebimentos da Stone, não um extrato bancário. O local indicado é Cartões.”
- **Período:** “Os extratos enviados cobrem até 28/12 e o novo começa em 30/12. O dia 29/12 pode estar sem cobertura. Envie também esse período.”
- **Saldo:** “O saldo informado pelo banco é X e o saldo calculado para a mesma data é Y. Diferença: Z. Confira os lançamentos e os períodos enviados.”

A confirmação vale apenas para aquele arquivo e destino. Trocar um deles exige nova conferência. A divergência continua registrada depois do envio; confirmar não significa que o saldo foi conferido ou que a identificação passou a estar correta.

## Regras
- Nome, banco, agência, conta, CNPJ e código de maquininha divergentes deixam de ser motivo de recusa de identidade; passam a avisos com opção de continuar.
- Manter Bairro Alto = AMEC e os vínculos já conhecidos. Uma confirmação não aprende automaticamente uma conta divergente, não transfere a maquininha e não cria apelido novo.
- Só mostrar nomes e destinos que a pessoa pode acessar. Continuar não concede acesso a outra empresa.
- Detectar falta de cobertura pela união dos períodos dos arquivos daquela conta, incluindo o novo envio e sobreposições. Dia sem transação não significa extrato faltante; se não houver período confiável, avisar que a cobertura não pôde ser confirmada.
- Comparar saldos na mesma data, usando as regras existentes de conta, aplicações, duplicidades e movimentos futuros. Mostrar registros responsáveis quando houver evidência; não inventar a causa da diferença.
- Divergência entre saldo do banco e histórico da plataforma, com leitura confiável, permite continuar com aviso.
- Relatório de cartão enviado no lugar do extrato oferece envio para Cartões, aproveitando o arquivo e mantendo a empresa acessível escolhida. Não transformar vendas de cartão em movimentos bancários. Se não houver dados compatíveis com o destino, explicar isso e oferecer o local correto, em vez de fingir uma importação bem-sucedida.
- Preservar controles de leitura indispensáveis: arquivo ilegível, valores inválidos e OCR incerto não geram lançamentos financeiros. PDFs bancários sem texto continuam exigindo fechamento com saldos impressos para validar a leitura.
- Não mudar regras de fechamento do dia, cálculos financeiros ou dados históricos nesta alteração.

## Implementação
1. Criar uma estrutura compartilhada de alertas: identidade, tipo de arquivo, cobertura e saldo, com mensagens próprias e severidade visual, sem recusa por identidade.
2. Adaptar prévia e confirmação de extratos para devolver e revalidar os alertas, evitando que uma recusa antiga reapareça no envio final.
3. Adaptar planilhas e a validação na gravação: permitir divergências reconhecidas pela equipe, sem alterar a propriedade da maquininha.
4. Adicionar a tela de avisos aos dois envios e o caminho para encaminhar o mesmo arquivo à aba Cartões.
5. Registrar arquivo, destino escolhido, alertas, pessoa e momento da confirmação no envio/auditoria. Preservar rastreabilidade e exclusão dos registros ligados ao upload.
6. Atualizar textos, documentação e acompanhamento das tarefas em modo de implementação.

## Detalhes técnicos
A leitura confirmou recusas de identidade em `bank-statement-import/index.ts`, em `CardSheetsPanel.tsx` e no gatilho `card_company_alias_guard`, além de impedimento por tipo em `bankReadingGuard.ts`. `BankAccountsImports.tsx` já compara saldos e mantém controles de leitura que não devem ser confundidos com divergência do histórico.

Antes de implementar, identificar também as validações da RPC de commit e do gatilho de maquininha para atualizar todos os caminhos de identidade juntos. Usar migrations para alterações de funções, gatilhos e registro de avisos. Manter RLS, permissões e empresas restritas. Não mudar motores SSOT nem usar relatório de cartão como fonte de caixa.

## Verificação
- Nome de AMEC em Bairro Alto: reconhece normalmente.
- Empresa, banco, conta e maquininha divergentes: tela de aviso, cancelamento sem gravar e continuação registrada.
- Confirmação não se reaproveita após troca de arquivo ou destino.
- Stone no envio de extrato: aviso e envio correto a Cartões, sem movimentos bancários artificiais.
- Cobertura até dia 28 seguida de início dia 30: aponta dia 29; sobreposição e arquivo cobrindo dia sem movimento não geram lacuna falsa.
- Saldo divergente: mostra mesma data, valores e diferença; continua sem selo de saldo conferido.
- Leitura inválida, OCR incerto e falta de permissão continuam protegidos.
- Conferir telas, testes das regras, persistência dos avisos e compilação antes de publicar.
