# Renovação da ASID na Agência One

## Alteração solicitada
Incluir na projeção dois recebimentos da ASID, de R$ 1.000,00 cada:

| Parcela | Vencimento original | Valor |
|---|---|---:|
| Dezembro de 2026 | 10/12/2026 | R$ 1.000,00 |
| Janeiro de 2027 | 10/01/2027 | R$ 1.000,00 |

Total a incluir: R$ 2.000,00. Não incluir novembro nem meses posteriores a janeiro.

## Execução
1. Conferir novamente se as parcelas já existem, para não duplicar lançamentos.
2. Registrar as duas parcelas como previsão de recebimento, identificadas como renovação da ASID. Preservar a parcela antiga de outubro.
3. Manter o vencimento original no dia 10 e aplicar somente as regras de data já usadas pela empresa, verificando o ajuste de janeiro, cujo vencimento cai em domingo.
4. Conferir os registros salvos e a apresentação na projeção da Agência One, incluindo a composição com o extrato para evitar contagem dupla de recebimentos já realizados.

## Limites
Não registrar pagamento realizado, dar baixa ou alterar o extrato. Não substituir os relatórios enviados nem modificar cálculos financeiros.

## Detalhes técnicos
Usar os registros de projeção em `financial_entries`, vinculados exclusivamente à Agência One, com origem manual e rastreabilidade da inclusão. Consultar os campos obrigatórios e as regras existentes de classificação e datas antes da gravação; utilizar os mecanismos financeiros compartilhados, sem criar regra própria para a empresa. A consulta deste pedido encontrou somente a parcela antiga da ASID em outubro; a verificação será repetida antes de gravar.
