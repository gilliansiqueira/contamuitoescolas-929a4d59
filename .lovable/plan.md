# Corrigir data do extrato C6 (Excel) — Quintal de Casa

## Causa (confirmada)
A planilha do C6 guarda as datas como data de verdade (01/12/2026), mas com formato de exibição americano (mês/dia/ano). Ao ler o Excel, o sistema transforma a data em texto usando esse formato ("12/1/26") e depois lê como dia/mês — por isso aparece 12/01/2026. Nenhum lançamento foi gravado com data errada (a conferência parou antes de confirmar).

## O que muda
- Na leitura de extratos em Excel, as datas passam a ser convertidas sempre no padrão brasileiro (dia/mês/ano), independente do formato salvo pelo banco.
- Vale para qualquer banco que mande Excel com formato americano; planilhas que já funcionavam continuam iguais (datas digitadas como texto seguem sendo lidas como dia/mês).
- Nada muda em valores, saldos, conferência de conta ou regras de importação.

## Conferência
- Teste com o arquivo enviado: 12 lançamentos em 01/12/2026, entradas R$ 3.605,67 e saídas R$ 497,40.
- Teste garantindo que um Excel com datas já no formato brasileiro continua igual.
- Depois disso a equipe reenviar o extrato C6 na Quintal de Casa (precisa publicar para valer no endereço oficial).

## Detalhes técnicos
- `src/lib/bankStatements/parsers.ts` → `parseXLSX`: passar `dateNF: 'dd/mm/yyyy'` no `sheet_to_json` com `raw: false` (as células têm formato `mm-dd-yy`).
- Conferir a leitura de cabeçalho no servidor (`supabase/functions/bank-statement-import/header.ts`) só para garantir que não depende da data.
- Novo teste em `src/test/` gerando um XLSX com data e formato `mm-dd-yy`.
