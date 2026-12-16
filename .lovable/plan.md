# Atualizar as despesas de novembro da Quintal de Casa

## Conferência e decisão

O arquivo `relatorio-contas-pagar_16-12-2026-10-13-15.xls` contém 527 registros: 524 com vencimento em novembro/2026, totalizando R$ 220.778,33, e 3 de dezembro.

Conforme a confirmação da Bruna, importar apenas uma linha de cada um dos três pares repetidos:
- Taxa Asaas: R$ 3,43.
- Seguro Coris: R$ 933,79.
- Seguro Coris: R$ 753,88.

Excluir da carga somente essas três cópias, somando R$ 1.691,10. A carga final de novembro será de **521 despesas, no total de R$ 219.087,23**. Os três registros de dezembro ficarão de fora.

A consulta atual de novembro na plataforma retornou apenas 270 entradas projetadas de origem fluxo, no total de R$ 172.545,40. Essas entradas serão preservadas.

## Execução

1. Conferir novamente os registros de novembro imediatamente antes de salvar, impedindo duplicidade caso a equipe tenha importado despesas durante a preparação.
2. Validar o padrão de outubro e o caminho oficial de importação da Quintal. Preservar fornecedor, histórico, categoria, documento, vencimento e situação de pagamento do arquivo, sem inventar CNPJ ou classificação.
3. Importar as 521 despesas de novembro no relatório de saídas/fluxo da Quintal, mantendo o padrão de datas usado em outubro. Preservar as entradas e não alterar outubro, setembro ou dezembro.
4. Manter os dados dos passeios separados: não repetir estas despesas no detalhamento de viagens que foi atualizado pela outra planilha. Não somar duas vezes despesas de viagens e contas a pagar.
5. Registrar o arquivo de origem e vincular todos os lançamentos ao registro de importação, com data da carga e rastreabilidade completa. Salvar com segurança, sem apagar registros existentes previamente.
6. Conferir quantidade e total gravados, além dos totais por categoria. Verificar novembro nas telas de saídas e Fluxo Diário, usando os cálculos oficiais existentes. Se algum valor divergir, identificar as linhas responsáveis antes de concluir.

## Critérios de conclusão

- 521 despesas importadas, total R$ 219.087,23, salvo se a conferência imediatamente anterior detectar que alguma já existe; nesse caso, demonstrar separadamente existentes e novas, sem duplicar.
- Uma linha mantida por par autorizado, sem excluir outras cobranças por mera igualdade de valor.
- Nenhum registro de dezembro importado.
- Entradas de novembro e dados dos demais meses preservados.
- Histórico e fornecedores mantidos e carga rastreável.
- Nenhuma duplicação das despesas já registradas por passeio.

## Detalhes técnicos

Usar as estruturas e o fluxo de importação existentes da Quintal de Casa, sem criar novas regras de cálculo ou alterar a estrutura das tabelas. Classificação e impacto financeiro seguem exclusivamente a SSOT existente. A carga não deve alterar extratos bancários, conciliações ou dados de outras empresas. Se for necessário substituir algum registro existente, interromper essa parte e apresentar as linhas afetadas antes de qualquer exclusão.
