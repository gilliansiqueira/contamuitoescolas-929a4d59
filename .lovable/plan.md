# Pendências que "voltaram" após conciliar — Manaus Centro, Pinheirinho e outras

## O que encontrei
Ninguém desmarcou conciliações nessas duas empresas (o histórico não mostra nenhuma troca de "conciliado" para "pendente"). Há duas causas diferentes:

**1. Pinheirinho (e outras): extrato reenviado em outro formato criou cópias**
- Em 09/12 foi importado em Pinheirinho um extrato da Stone em planilha (09/09 a 09/12) que repetiu lançamentos já conciliados. Como o texto da planilha é diferente do arquivo original, a plataforma não reconheceu e criou cópias novas, pendentes.
- Lançamentos pendentes recentes com um "gêmeo" já conciliado (mesma conta, data e valor):
  - Pinheirinho: 108 (R$ 200.905,29)
  - Vitória: 82 (R$ 116.168,54)
  - Contorno: 25 (R$ 16.259,26)
  - Fazenda Rio Grande 4, Campo Largo 11 (centavos), Portão 4 (centavos), Salto 2, e 1 em OAP, Boa Vista, Manaus Laranjeiras, Maracaju, Bairro Alto, Pinhais, Piracicaba, Manaus Centro.
- Essas cópias também podem estar inflando os saldos dessas contas.

**2. Manaus Centro: extratos apagados e importados de novo**
- Os lançamentos de outubro e novembro do Bradesco foram todos recriados em 07/12 (várias importações seguidas naquele dia) e os do Asaas em 09/12. Ao apagar a importação antiga, a conciliação feita nela some junto, e as linhas novas nascem pendentes.
- Hoje: Bradesco 134 pendentes em out–nov (R$ 117.237,15); Sicredi 86 e Stone 20 pendentes de outubro (essas já eram pendentes desde a importação de novembro, não voltaram).
- O histórico de quem conciliou foi apagado junto com as linhas antigas, então não dá para recuperar automaticamente a marcação original.

## O que vou fazer
1. **Cópias (causa 1):** para cada empresa listada, apagar só a cópia pendente quando houver um par conciliado anterior, um para um (se houver dois pagamentos iguais legítimos no mesmo dia, mantenho os excedentes). Antes, guardo uma cópia de segurança e confiro que o saldo da conta volta a bater com o saldo do extrato. Os lançamentos de centavos (Campo Largo, Portão etc.) eu reviso um a um.
2. **Manaus Centro (causa 2):** marcar como conciliados os lançamentos do Bradesco out–nov que já estavam conciliados antes, usando o fechamento de dias já encerrados e o que a Central registrava como em dia. O que não tiver prova de conciliação anterior fica pendente e listo para a equipe.
3. **Prevenção:**
   - Reimportar um extrato passa a reaproveitar a linha já gravada (e sua conciliação) também quando o formato muda (planilha × OFX × PDF), comparando conta, data, valor e sentido.
   - Apagar uma importação que tenha lançamentos conciliados pede confirmação, avisando quantas conciliações serão perdidas.
   - O histórico de conciliação deixa de ser apagado junto com o lançamento, para sempre ser possível saber quem conciliou.
4. Listo para você, por empresa, quantos lançamentos foram removidos ou reconciliados e o valor.

## Detalhes técnicos
- Duplicatas: `bank_transactions` pendentes com par `recon_status='conciliado'` de outro `import_id`, mesma `account_id/data/valor`, criado antes; pareamento 1:1 por `row_number()`; backup em tabela temporária; validação contra `bank_account_balances`.
- Manaus: cruzar `bank_recon_day_closures` e `audit_log` para dias fechados; atualizar `recon_status/recon_source` com nota "restaurado após reimportação".
- `bank-statement-import` / `commit_verified_bank_import`: herdar status ao casar linha existente entre formatos (respeitando a regra 1:1 já existente).
- FK `bank_reconciliation_history.transaction_id`: trocar `ON DELETE CASCADE` por `SET NULL` + guardar data/valor/descrição na linha do histórico.
