# Importar o extrato OFX do Itaú de Praia da Costa (01/10 a 10/12)

## Objetivo
Subir o OFX que você enviou como se a equipe tivesse importado pela tela. Com isso, outubro do Itaú fica completo e entram também os lançamentos de 09 e 10/12, sem duplicar o que já existe.

## O que será feito
1. **Ler o OFX com o mesmo leitor da plataforma.** São 232 lançamentos ao todo.
2. **Separar os lançamentos novos, um para um, contra o que já está gravado no Itaú:**
   - Lançamentos de outubro: são 85, e todos entram.
   - Lançamentos de 03/11 a 08/12: já foram conferidos antes e batem com a plataforma, então não entram de novo.
   - Lançamentos de 09 e 10/12: entram apenas os que ainda não existem.
   - Pagamentos legítimos com o mesmo valor no mesmo dia são respeitados: o que se compara é a quantidade de cada combinação, não apenas data e valor.
3. **Gravar pela mesma rotina da tela de importação:**
   - O arquivo fica guardado e aparece no histórico de importações do Itaú, com o seu usuário como responsável.
   - Cada lançamento fica ligado a essa importação.
   - Se a importação for excluída depois, tudo sai junto, como em qualquer importação.
4. **Conferir o resultado:**
   - O saldo do Itaú calculado dia a dia, a partir de R$ 31.960,75 em 30/09, precisa ser igual ao saldo diário do PDF em todos os dias de outubro a 10/12.
   - O saldo de 10/12 precisa fechar com R$ 36.231,80, que é o saldo do OFX.
   - Os novos lançamentos passam pela classificação automática normal. Os que ficarem em "A classificar" serão listados para a equipe.
5. **Informar:** quantos lançamentos entraram, quantos já existiam e o que ainda impede ativar o Fluxo Bancário.

## O que não muda
- Nenhum lançamento existente é alterado ou apagado.
- As conciliações já feitas são mantidas.
- Nada é ativado nesta etapa. A ativação continua dependendo dos lançamentos em "A classificar" e da conferência de Manaus Centro.

## Detalhes técnicos
- O parser será `src/lib/bankStatements/parsers.ts`, executado com bun.
- O arquivo vai para o mesmo bucket e caminho que `bank-statement-import` usa (`<school>/<account>/...`).
- O hash é o SHA-256 do arquivo.
- A gravação usa `commit_verified_bank_import(_user = id da Bruna, _school, _account, _identity, _meta{formato:'ofx', file_name, file_path, file_hash}, _rows = apenas as linhas novas, _links = [])`, executada como serviço. O registro em `bank_statement_imports` e os vínculos ficam iguais aos da tela.
- A comparação um para um será feita por (data, valor, tipo) com contagem, conferindo também o texto.
- Sem mudança de código e sem migração.
