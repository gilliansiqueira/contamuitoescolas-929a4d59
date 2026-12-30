# Nomes nos extratos do Sicoob (todas as empresas) e extrato do Banco do Brasil em Bairro Alto

## O que encontrei

### Sicoob
Oito empresas têm conta no Sicoob. Lançamentos ainda sem o nome de quem pagou ou recebeu:

| Empresa | Como os extratos chegaram | Sem nome | Pendentes na conta |
|---|---|---|---|
| Praia da Costa | PDF (25 arquivos, desde 01/10) | 150 | 87 |
| FourBio | PDF e OFX | 393 | 109 |
| Rio Verde | quase tudo OFX (1 PDF) | 270 | 73 |
| Piraquara | PDF e OFX | 109 | 23 |
| Go Company | PDF e OFX | 106 | 2 |
| Linhares (PJ e PF) | só OFX | 147 | 54 |
| Contorno | PDF | 7 | 14 |
| Maracaju | PDF | 7 | 2 |

Os PDFs enviados estão guardados na plataforma, então dá para reler os arquivos antigos sem pedir reenvio.
O arquivo OFX do Sicoob grava só o tipo da operação ("PIX EMITIDO OUTRA IF"); ainda não confirmei se ele traz o nome em algum campo.

### Bairro Alto — Banco do Brasil
Os dois arquivos enviados (novembro e dezembro) foram gerados pelo "Imprimir" do navegador e viraram uma foto da tela, sem texto. Para PDF em foto, a plataforma hoje só sabe ler Caixa e Itaú; qualquer outro banco cai na mensagem do Itaú, por isso o aviso sem sentido.
Novembro já está na plataforma (5 lançamentos, até 30/11). Falta dezembro: 6 lançamentos e saldo final R$ 0,00, com R$ 9.133,24 no BB Rende Fácil.

## O que vou fazer

1. **Praia da Costa, desde outubro**: reler os 25 PDFs guardados e completar o nome em cada lançamento, do mesmo jeito feito em dezembro ("PIX EMIT.OUTRA IF - Roberto Santoro").
2. **Demais empresas com PDF do Sicoob** (FourBio, Piraquara, Go Company, Contorno, Maracaju e o PDF de Rio Verde): o mesmo processo, com os arquivos já guardados.
3. **Linhares e Rio Verde (OFX)**: abrir um arquivo OFX guardado de cada uma para ver se o nome vem nele.
   - Se vier, a leitura passa a aproveitar o nome e eu completo os lançamentos antigos.
   - Se não vier, aviso você: nesses casos o nome só aparece enviando o PDF do período, e o envio completa os nomes sem duplicar.
4. **Banco do Brasil em foto**: ensinar a plataforma a ler esse extrato do BB tirado da tela, importando somente quando os lançamentos fecham com os saldos impressos no arquivo. Depois de publicar, é só subir o arquivo de dezembro de Bairro Alto de novo.
5. **Mensagem de erro**: quando o PDF em foto for de um banco que a plataforma não lê, o aviso deixa de citar o Itaú e orienta a baixar o extrato em PDF, OFX ou planilha pelo próprio banco.

## Cuidados
- Só muda o texto mostrado. Valores, datas, saldos, classificações e conciliações ficam como estão.
- A descrição original do banco continua guardada e cada alteração fica no histórico.
- Descrição já editada pela equipe não é tocada.
- Só completo quando há uma única correspondência segura (mesmo dia, valor, sentido e operação). Dois PIX iguais no mesmo dia para pessoas diferentes ficam sem nome em vez de arriscar trocar.
- No BB em foto, a leitura visual pode errar dígitos: sem fechar com os saldos impressos, nada é importado.

## Conferência
- Por empresa: quantos lançamentos ganharam nome, quantos ficaram sem e por quê; quantidade e soma dos lançamentos iguais antes e depois.
- Praia da Costa: abrir a tela e conferir lançamentos de outubro e novembro com nome.
- BB: ler os dois arquivos enviados e comparar com o que aparece neles (novembro: 5 lançamentos; dezembro: 6 lançamentos, saldo R$ 0,00, aplicação R$ 9.133,24); testes automáticos com esses dois casos.

## Detalhes técnicos
- Releitura: baixar os PDFs de `bank_statement_imports.file_path` (formato pdf, contas Sicoob), extrair linhas com o mesmo leitor da plataforma, rodar `parsePdfLines` e `sicoobDescriptionUpdates`; gravar `descricao_editada` + `audit_log` por lançamento. Primeiro passo: confirmar que o armazenamento é acessível daqui; se não for, a alternativa é o reenvio pela tela (já completa nomes).
- Arquivos do mesmo período se sobrepõem: usar o conjunto de linhas distintas por conta/dia/valor/sentido/operação e manter a regra de correspondência única.
- OFX: inspecionar `MEMO`/`NAME` de um arquivo guardado de Linhares e Rio Verde; se houver nome, ajustar `parseOFX` apenas para BANKID 756 e estender `sameSicoobDescription` às formas do OFX ("PIX EMITIDO OUTRA IF").
- BB imagem: novo `parseBBImageText` em `parsers.ts` (cabeçalho "Extrato conta corrente", colunas Dt. balancete/Histórico/Valor R$/Saldo, sentido por C/D, linha de complemento abaixo, "999 S A L D O", bloco "BB RENDE FACIL" como saldo aplicado), validando cada saldo impresso; roteado em `parseBankFile` antes do Itaú; identidade continua inconclusiva (OCR nunca prova conta).
- Erro genérico quando nenhum leitor de imagem reconhece o banco.
- Testes: `bankBbImagePdf.test.ts` com o texto reconhecido dos dois arquivos; ampliar `bankSicoobPdf.test.ts` se o OFX mudar. Regra nova no AGENTS.md do Fluxo Bancário.
