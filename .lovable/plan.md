# Extrato Caixa de Pinheirinho (novembro/2026)

## O que já verifiquei
- O PDF é o "Extrato por período" da Caixa, conta 5068 / 1292.000578318255-5, de 01/11 a 30/11/2026.
- O arquivo não tem texto, só imagem. A plataforma tenta ler por reconhecimento visual e só deixa importar quando tudo fecha com os saldos impressos.
- Conferi os números à mão e eles fecham: saldo anterior R$ 450,53 C, 10 lançamentos e saldo final R$ 320,52 C (10/11 −949,36; 15/11 +1.000,00; 25/11 −75,00; 27/11 −105,65; 30/11 −10.288,81 e +10.288,81).
- Então o extrato está certo. A falha está na leitura visual ou na escolha da conta.

## Passos
1. Rodar a leitura visual neste arquivo, do mesmo jeito que a tela faz, e ver qual linha ou saldo sai errado. Suspeitas: o "9.968,29 D" no meio do dia 30/11, a coluna de favorecido/CPF colada na descrição, ou o C/D lido errado.
2. Corrigir a leitura da Caixa só nesse ponto. A trava continua: só importa quando cada dia fecha com o "SALDO DIA".
3. Criar um teste com o texto deste extrato. Ele precisa dar 10 lançamentos, saldo final R$ 320,52 e nenhuma divergência.
4. Ver se a conta Caixa de Pinheirinho está cadastrada e com o mês de início certo. Também ver se já há lançamentos de novembro gravados, para não duplicar.
5. Importar o extrato de Pinheirinho, se você autorizar, ou deixar pronto para você reenviar. Depois conferir o saldo no Fluxo Bancário.

## Detalhes técnicos
- Parser: `parseCaixaImageText` em `src/lib/bankStatements/parsers.ts` (OCR via tesseract.js, rota em ~linha 1330).
- O teste fica ao lado dos testes de parsers que já existem. A regra de bloqueio por divergência de saldo não muda.
