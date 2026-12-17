# Cobrança do Banco do Brasil que muda de valor no dia seguinte

## O que encontrei em Sinop

Conferi o extrato do Banco do Brasil de Sinop. O que acontece é:

- Quando o extrato é baixado no mesmo dia, a linha "COBRANÇA" vem com o valor já descontado da tarifa (ex.: R$ 1.465,04 em 11/12).
- No extrato baixado no dia seguinte, essa mesma linha, na mesma data, passa a vir com o valor cheio (R$ 1.472,45) e aparece uma linha separada "DÉBITO SERVIÇO COBRANÇA" com a tarifa (R$ 7,41).
- Como o valor mudou, a plataforma entende que é um lançamento novo e mantém os dois.

Desde o fim de novembro isso aconteceu 6 vezes em Sinop, sempre com a primeira linha vinda de um extrato que terminava no próprio dia:

| Dia | Valor provisório | Valor definitivo | Tarifa | Situação hoje |
|---|---|---|---|---|
| 24/11 | 569,82 (conciliado) | 572,29 (pendente) | 2,47 | pendência falsa |
| 27/11 | 529,34 (pendente) | 531,81 (pendente) | 2,47 | duas pendências |
| 11/12 | 1.465,04 (pendente) | 1.472,45 (conciliado) | 7,41 | pendência falsa |
| 14/12 | 973,55 (conciliado) | 978,49 (conciliado) | 4,94 | os dois conciliados |
| 15/12 | 504,47 (pendente) | 506,94 (conciliado) | 2,47 | pendência falsa |
| 16/12 | 529,34 (conciliado) | 531,81 (pendente) | 2,47 | pendência falsa |

Hoje há R$ 4.571,56 de entradas contadas a mais na conta do Banco do Brasil de Sinop. Dourados, Salto e Cuiabá Goiabeiras também recebem cobrança pelo BB, mas não têm nenhum caso gravado.

## O que vai mudar

1. **Nas próximas importações (todas as empresas):** quando o extrato novo trouxer a cobrança com valor cheio e a tarifa separada, a plataforma reconhece a linha provisória do dia e a substitui pela definitiva, em vez de manter as duas.
   - Se a provisória já estava conciliada, a conciliação (quem fez, quando, observação e classificação) passa para a linha definitiva. Ninguém refaz o trabalho.
   - A linha da tarifa entra normalmente como despesa.
   - A tela de conferência do extrato mostra um aviso: "1 cobrança provisória será substituída pelo valor definitivo".
   - A linha retirada fica guardada na cópia de segurança e a troca fica registrada no histórico da conciliação.

2. **Só substitui quando há certeza.** Todas estas condições precisam valer juntas:
   - mesma conta e mesmo dia;
   - a linha antiga é uma entrada "COBRANÇA" que veio de um extrato terminado naquele mesmo dia;
   - o extrato novo cobre esse dia e não traz mais o valor antigo;
   - valor novo menos valor antigo é exatamente igual a uma tarifa de cobrança do mesmo dia no extrato novo;
   - existe uma única combinação possível;
   - o mês não está fechado.
   
   Faltando qualquer uma, nada é substituído e as linhas ficam como hoje, para a equipe decidir.

3. **Arrumar os 6 casos já gravados em Sinop:** manter a linha definitiva, retirar a provisória (com cópia de segurança) e levar a conciliação para a definitiva nos dias 24/11 e 16/12. Depois disso, conferir se o saldo da conta fecha com o saldo do extrato.

## O que não muda

- Nenhuma regra de receita, despesa ou caixa é alterada; os motores de cálculo ficam intactos.
- Lançamentos iguais legítimos no mesmo dia continuam entrando normalmente.
- Outros bancos e outros tipos de lançamento não são afetados.

## Detalhes técnicos

- Regra pura em `src/lib/bankStatements/provisionalCharge.ts` (entrada: linhas do arquivo + linhas gravadas da conta com `periodo_fim` do import de origem; saída: pares `{oldId, newIndex, feeIndex}`), usada em `BankAccountsImports.tsx` para o aviso e para descontar a linha antiga do `saldoCalc`.
- Texto reconhecido: entrada cuja descrição normalizada é `COBRANCA`; tarifa: saída com `DEBITO SERVICO COBRANCA`. Diferença deve bater com uma única linha de tarifa ainda não usada (ou com a soma de todas as do dia); ambíguo = não substitui.
- Migração: função `bank_replace_provisional_charges(_account uuid, _import uuid)` (SECURITY DEFINER, sem EXECUTE para clientes), chamada no fim de `commit_verified_bank_import`. Ela repete a regra no servidor (autoridade final), copia a linha antiga para `bank_tx_dup_backup`, transfere `recon_status`, `recon_by`, `recon_by_email`, `recon_at`, `recon_note`, `descricao_editada`, `model_item_id` e justificativa para a linha nova quando esta está pendente, reaponta `bank_reconciliation_history`, apaga a antiga e grava uma nota de histórico "Substituiu cobrança provisória de R$ X". Não roda em mês fechado (`is_date_in_closed_month`).
- A transferência da conciliação respeita `guard_bank_tx_immutable` (só campos de conciliação mudam; valor, data e descrição da linha nova ficam como vieram do banco).
- Limpeza de Sinop: mesma função aplicada aos 6 pares por migração de dados, com conferência antes/depois do saldo calculado contra `saldo_final_informado` do último extrato.
- Testes em `src/test/provisionalCharge.test.ts` com os valores reais (1.465,04 → 1.472,45 + 7,41; dia com duas tarifas 12,30 e 2,47; caso ambíguo; mês fechado; cobrança sem par como a de 08/12 de R$ 2.081,10, que deve permanecer).
- Registrar a regra em `supabase/functions/bank-statement-import/AGENTS.md`.
- Conferência final na tela com conta temporária restrita a Sinop: pendências e saldo do Banco do Brasil no Fluxo Bancário.
