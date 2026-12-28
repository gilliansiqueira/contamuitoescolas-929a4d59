# Corrigir classificação: transferência em Cuiabá Goiabeiras e aplicações da Stone em São Carlos

## O que será corrigido

### 1. Cuiabá Goiabeiras — transferência de R$ 3.244,20 em 04/12/2026
Hoje a mesma movimentação aparece duas vezes no resultado:
- Saída da conta Stone ("ADORNO ESCOLA DE IDIOMAS LTDA - Transferência | Pix") lançada como Despesa.
- Entrada no Sicredi ("RECEBIMENTO PIX ... INFLUX ENGLISH SC") lançada como Receita.

As duas passam a ser uma transferência entre contas da própria empresa, ligadas uma à outra, do mesmo jeito que as demais transferências Stone → Sicredi de dezembro já estão.

Efeito em dezembro: receita diminui R$ 3.244,20 e despesa diminui R$ 3.244,20. Resultado e caixa não mudam.

### 2. São Carlos — seis aplicações da Stone Matriz lançadas como Despesa
Lançamentos "Investimento - Rendimento | Aporte":

| Data | Valor |
|---|---|
| 18/09/2026 | R$ 16.335,01 |
| 29/09/2026 | R$ 10.978,78 |
| 26/10/2026 | R$ 13.908,81 |
| 23/11/2026 | R$ 8.495,11 |
| 30/11/2026 | R$ 6.600,08 |
| 02/12/2026 | R$ 1.914,52 |

Passam de Despesa para a operação "Aplicação" (a mesma usada pela equipe no lançamento de 23/12), que mexe só no caixa.

Efeito no resultado (despesa menor, caixa igual):

| Mês | Despesa a menos | Relatório |
|---|---|---|
| Setembro | R$ 27.313,79 | já enviado |
| Outubro | R$ 13.908,81 | já enviado |
| Novembro | R$ 15.095,19 | já enviado |
| Dezembro | R$ 1.914,52 | em andamento |

A lucratividade automática de outubro e novembro será recalculada sozinha com os novos valores. Os relatórios já enviados ao cliente não são reenviados; fica a critério da equipe avisar o cliente.

## O que não muda
- Nenhum lançamento é apagado; valores, datas e descrições do extrato ficam iguais.
- Saldos bancários e caixa não mudam em nenhuma das duas empresas.
- Continuam conciliados, com quem conciliou e quando.
- O lançamento de 13/11 (R$ 5.417,68, já como "Saída Aporte") e o de 23/12 (já como "Aplicação") ficam como estão.
- As duas entradas no Sicredi de Cuiabá Goiabeiras sem a outra ponta (R$ 7.876,59 em 21/12 e R$ 3.299,65 em 28/12) continuam pendentes até o extrato da Stone desses dias ser enviado.

## Passos
1. Conferir de novo os oito lançamentos (classificação atual, sem divisões nem vínculos) e somar receita, despesa e caixa por mês antes da alteração.
2. Registrar no histórico de auditoria o estado anterior de cada lançamento e o motivo da correção.
3. Cuiabá Goiabeiras: marcar os dois lançamentos como transferência e ligá-los como par.
4. São Carlos: reclassificar os seis lançamentos para a operação "Aplicação".
5. Refazer as somas por mês e confirmar: caixa idêntico, diferenças iguais às tabelas acima.
6. Abrir Dashboard e Fluxo Bancário das duas empresas para conferir que os números batem entre as telas.

## Detalhes técnicos
- Só alteração de dados em `bank_transactions`; sem migração e sem mudança de código.
- Cuiabá Goiabeiras (`6e99c316-55ee-41d9-aeb3-fe49afb18ae7`): linhas `b21e9ec6-870b-469c-89b8-0afd5ac622fd` (Stone, saída) e `bd6ccbd0-b004-43cb-945b-576bbfccf76d` (Sicredi, entrada) → `movement_kind='transferencia'`, `model_item_id=null`, mesmo `transfer_pair_id` novo; `recon_status` mantido.
- São Carlos (`77b0e7bb-48db-415b-aa5b-72f0acb36326`), Stone Matriz: as seis linhas com `model_item_id=25bb8077…` (Despesa) e descrição "Investimento - Rendimento | Aporte" → `movement_kind='operacao'`, `model_item_id=020eac2a-dffc-4541-a68d-84c779e34ee3` (Aplicação, `entra_no_resultado=false`).
- Classificação continua vindo só do item do modelo (SSOT); nenhuma regra especial por empresa.
- Não há `period_closures` para essas empresas; se algum gatilho de proteção recusar a alteração, parar e informar em vez de contornar.
- Registro em `audit_log` com os valores anteriores para permitir desfazer.
