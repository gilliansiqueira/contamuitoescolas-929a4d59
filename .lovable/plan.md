# Clínica Aniella: contas da Caixa

## O que encontrei

**1. Um extrato da CEF São Lucas foi enviado para a conta CEF Aniella**

- Em 21/12, às 08:55, o arquivo "CEF São Lucas.ofx" entrou na conta **CEF Aniella**.
- Ele trouxe 6 lançamentos. A equipe apagou 5 como duplicados logo em seguida (08:59 e 09:00).
- Sobrou 1: **"Débito prestação" de R$ 4.911,84 em 21/12**, pendente, na CEF Aniella. O mesmo débito já está, conciliado, na CEF São Lucas.
- O saldo de R$ 1.819,10 desse arquivo ficou gravado como se fosse da CEF Aniella. Por isso o mesmo saldo aparece nas duas contas.

**2. CEF São Lucas está certa**

- O banco informou R$ 1.819,10 no arquivo de 19/12 (sábado), já descontando o débito de R$ 4.911,84, que veio com data de 21/12 (segunda).
- A plataforma dá R$ 6.730,94 em 19/12 e R$ 1.819,10 em 21/12. Bate em centavos; a diferença na tela é só de data.

**3. CEF Aniella está R$ 4.911,84 abaixo do correto**

- Hoje: −R$ 4.840,82. Sem o débito que não é dela: **R$ 71,02** em 21/12.
- As entradas e saídas de dezembro batem com a última planilha enviada (R$ 53.464,20 e R$ 56.345,90).
- Não dá para comparar com o saldo do banco: desde 23/11 essa conta é enviada em planilha, que não traz saldo. O último saldo informado pelo banco é de 10/11 (R$ 510,37) e batia.

**4. Por que a plataforma não barrou**

- As duas contas da Caixa estão cadastradas com **a mesma agência e o mesmo número** (00376 / 000578496671-1). Com isso a conferência não distingue uma da outra e só mostra um aviso.

**5. Outros pontos**

- Um recebimento de R$ 2.367,00 de 03/12 na CEF Aniella foi apagado como duplicado três vezes (18, 19 e 21/12): ele volta a cada envio da planilha. Hoje existe uma cópia só, conciliada.
- Não há extrato da Caixa depois de 21/12, nem do PagSeguro depois de 10/12.

## O que vou fazer

1. **Tirar o débito de R$ 4.911,84 da CEF Aniella**, com cópia de segurança e registro, depois de confirmar que ele não tem vínculo nenhum. O da CEF São Lucas fica como está.
2. **Desfazer o envio errado de 21/12** na CEF Aniella, para o saldo de R$ 1.819,10 deixar de valer para ela. Fica o registro do que foi desfeito.
3. **Comparar o saldo no dia em que ele fecha**: quando o extrato traz lançamentos com data depois do dia do envio e o saldo do banco só fecha em centavos contando com eles, a comparação passa a ser feita nessa data. Sem fechamento exato, continua valendo o dia do envio (caso da Agência One).
4. **Aviso de conta trocada**: na conferência do envio, quando todos os lançamentos do arquivo já existem em outra conta da mesma empresa, mostrar "Este arquivo parece ser da conta X" e pedir confirmação. Não bloqueia.
5. **R$ 2.367,00 que volta sempre**: descobrir por que a planilha da Caixa não reconhece o lançamento já gravado e corrigir a comparação, com teste.
6. **Conferir** os saldos das duas contas depois da limpeza e rodar os testes.

## Preciso de você

- O número correto de cada conta da Caixa (CEF Aniella e CEF São Lucas), para corrigir o cadastro. Sem isso a plataforma continua sem distinguir as duas.
- Um extrato da CEF Aniella com saldo (OFX ou PDF), para confirmar os R$ 71,02.

## Detalhes técnicos

- Lançamento a remover: `bank_transactions` `6741ba28…` (import `4b91b542…`, conta `d9c73a63…`); backup em `bank_tx_dup_backup`, registro em `audit_log`. Checar antes: rateio, notas, Nibo, `receipt_matches`, ERP, mês fechado.
- Envio errado: `bank_statement_imports` `4b91b542…` — remover o registro depois de removida a última linha (regra de exclusão de upload sem órfãos).
- Data do saldo: `statementBalanceDay` em `statementAnchors.ts` recebe a opção de usar a data do último lançamento quando saldo anterior + linhas até ela = `saldo_final_informado` em centavos; testes com o caso da São Lucas e o da Agência One.
- Aviso de conta trocada: regra pura na prévia de `BankAccountsImports.tsx`, comparando as linhas do arquivo com as contas da mesma empresa (dia, sentido, valor e texto equivalente por `sameBankEntryText`); teste próprio.
- Nenhuma mudança em cálculos financeiros (SSOT preservada).
