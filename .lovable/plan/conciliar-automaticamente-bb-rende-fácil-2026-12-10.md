# Conciliar automaticamente "BB Rende Fácil"

## O que encontrei
- Os lançamentos "BB Rende Fácil" (aplicação e resgate automáticos do Banco do Brasil) já ficam conciliados na grande maioria: centenas em Cuiabá, Dourados, Palmital, Rondonópolis, São Carlos, Sinop, Uberlândia etc.
- Só 3 estão pendentes hoje: São Carlos (2 resgates, R$ 48.184,23) e Sinop (1 aplicação, R$ 4.084,37). Eles foram reconhecidos como aplicação/resgate, mas não receberam a marcação de conciliado.

## O que vou fazer
1. Regra no servidor: todo lançamento novo com "BB Rende Fácil" na descrição, reconhecido como aplicação ou resgate automático, entra já como conciliado, em qualquer empresa e em qualquer forma de envio (OFX, PDF, planilha ou integração).
2. Marcar como conciliados os 3 pendentes de São Carlos e Sinop, registrando no histórico que foi automático.
3. Não muda valores, Caixa, Receita, Despesa nem Resultado: aplicação e resgate continuam fora dos cálculos como hoje. Apenas some a pendência.

## Fora do escopo
- "RENTAB.INVEST FACILCRED" (rendimento de centavos) continua como está; há alguns pendentes em Manaus Centro, Manaus Laranjeiras, Londrina e Dourados. Posso incluir se quiserem.

## Detalhes técnicos
- Migração: no gatilho de antes de inserir/atualizar em bank_transactions, quando descricao ilike '%bb rende f%' e movement_kind in ('auto_aplicacao','auto_resgate') e recon_status='pendente', definir recon_status='conciliado' e recon_source='auto'; respeita bank_tx_force_pending (não reabre o que a equipe mexeu).
- Atualização única dos 3 lançamentos pendentes, com registro em bank_reconciliation_history.
- Regra anotada em src/components/fluxo-bancario/AGENTS.md.
