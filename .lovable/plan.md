# Mostrar o nome do favorecido nos extratos em PDF do Sicoob

## O que encontrei

- O PDF do Sicoob traz o detalhe embaixo de cada lançamento, em linhas separadas. Exemplo do arquivo enviado:

```text
30/12 PIX EMIT.OUTRA IF        7.000,00D
      Pix enviado
      Roberto Santoro
      ***.158.692-**
      DOC.: Pix
```

- A leitura de PDF da plataforma só aproveita a linha que começa com a data e descarta as linhas de baixo. Por isso o lançamento de R$ 7.000,00 foi gravado só como "PIX EMIT.OUTRA IF", sem "Roberto Santoro".
- Isso vale para todo PDF do Sicoob, não só para a Praia da Costa. O mesmo acontece com os cartões ("CR CMP MSTD" sem "Stone Pagament_Cred._Mastercard") e com os boletos ("DÉB.TIT.COMPE.EFETI" sem "Conta muito").
- Na Praia da Costa, o extrato enviado hoje (01/12 a 30/12) gravou 69 lançamentos; desde setembro há 114 lançamentos dessa conta sem o nome.
- A descrição original de um lançamento importado é travada pela plataforma (não pode ser alterada). O texto que aparece na tela pode ser completado pelo mesmo campo do lápis de edição, que guarda histórico.

## O que vai mudar

1. **Novos envios de PDF do Sicoob** passam a gravar o lançamento com o nome junto:
   - "PIX EMIT.OUTRA IF - Roberto Santoro"
   - "PIX REC.OUTRA IF MT - Wl Excelencia em Idiomas LTDA"
   - "CR CMP MSTD - Stone Pagament_Cred._Mastercard"
   - "DÉB.TIT.COMPE.EFETI - Conta muito"

   Ficam de fora as linhas que não ajudam a identificar: "Pix enviado" / "Pix recebido" (já está no tipo), o CPF/CNPJ mascarado e o "DOC.:".

2. **Lançamentos da Praia da Costa já gravados em dezembro**: completo o texto exibido a partir do extrato que você enviou, sem reenviar nada. Só preencho onde ninguém editou a descrição à mão, e fica registrado no histórico de cada lançamento.

3. **Lançamentos antigos das outras empresas com Sicoob em PDF** (Contorno, Maracaju, FourBio, Go Company, Piraquara, Rio Verde) e meses anteriores da Praia da Costa: ao reenviar o PDF do período, a plataforma reconhece o lançamento que já existe, não duplica, e completa o nome nele (também só onde não houve edição manual).

4. **Sem risco de duplicar**: o lançamento novo com nome é reconhecido como o mesmo que já está gravado sem nome (mesmo dia, sentido, valor e texto equivalente, um para um), como já acontece entre PDF e OFX.

## O que não muda

- Valores, datas, sentido, saldos, conciliações e classificações já feitas.
- Nenhum cálculo financeiro: é só o texto da descrição.
- Extratos do Sicoob em OFX e os outros bancos continuam como estão.

## Conferência

- Teste com as linhas do extrato enviado: os 69 lançamentos, os mesmos totais e o saldo final de R$ 18.443,15, agora com os nomes.
- Teste de que o lançamento com nome casa com o já gravado sem nome e não duplica; e que dois PIX do mesmo valor no mesmo dia para pessoas diferentes continuam sendo dois.
- Consulta nos dados da Praia da Costa depois do preenchimento: o PIX de R$ 7.000,00 de 30/12 aparecendo como "PIX EMIT.OUTRA IF - Roberto Santoro".

## Detalhes técnicos

- `src/lib/bankStatements/parsers.ts`, `parsePdfLines`: para PDFs que não são BB, guardar o último lançamento lido e anexar a ele as linhas seguintes sem data até o próximo lançamento ou "SALDO DO DIA"/"RESUMO"; ignorar valor solto, marcador C/D solto, `DOC.:`, documento mascarado/CNPJ e "Pix enviado/recebido"; limitar o tamanho do complemento. Restrito ao layout do Sicoob (cabeçalho "SICOOB"/"SISBR") para não alterar Sicredi e demais bancos que usam a mesma rotina.
- Validar com a leitura real do PDF usada pela plataforma (`readPdfLines`), já que a quebra de linhas pode diferir.
- Conferir que regras que olham o começo da descrição (cartões "CR CMP", transferência própria, auto-conciliação, `BLOCKED_DEPOSIT_RE`, `SKIP_RE`) continuam valendo com o complemento no fim.
- `BankAccountsImports.tsx`: quando uma linha do arquivo casa com uma já gravada cuja descrição é mais curta e `descricao_editada` é nula, gravar o texto completo em `descricao_editada` após a confirmação (a coluna `descricao` é imutável pelo gatilho `guard_bank_tx_immutable`).
- Praia da Costa (conta `e86ef8da…`): atualização de dados preenchendo `descricao_editada` dos lançamentos de dezembro a partir do PDF enviado, casando por dia, sentido, valor e ordem; registro em `audit_log`.
- Atualizar `src/test/bankSicoobPdf.test.ts` e acrescentar a regra em `src/components/fluxo-bancario/AGENTS.md`.
