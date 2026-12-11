ALTER TABLE public.bank_transactions DISABLE TRIGGER guard_bank_tx_immutable;
WITH alvo AS (
  SELECT t.id FROM public.bank_transactions t JOIN public.bank_statement_imports i ON i.id=t.import_id
  WHERE t.account_id='d0692bf8-afb5-47ac-acdf-280c6f9bdf1e'
    AND i.file_name IN ('Comprovante de Extrato (2).xlsx','Extrato_dezembro.xlsx')
    AND ((t.descricao LIKE 'Recebível de Cartão%' AND t.tipo='saida') OR (t.descricao LIKE 'Pix —%' AND t.tipo='entrada'))
)
UPDATE public.bank_transactions t SET tipo = CASE WHEN t.tipo='saida' THEN 'entrada' ELSE 'saida' END FROM alvo WHERE t.id=alvo.id;
UPDATE public.bank_transactions SET transfer_pair_id = NULL WHERE id='031d024d-29d1-4d36-bcc8-08549bdc52fb';
UPDATE public.bank_transactions t SET transfer_pair_id='63229255-8e8b-4227-8448-a3f2d7baab4c', recon_status='conciliado', recon_source='auto_transfer', recon_note='transferência Stone → Inter'
FROM public.bank_statement_imports i WHERE i.id=t.import_id AND t.account_id='d0692bf8-afb5-47ac-acdf-280c6f9bdf1e' AND i.file_name='Extrato_dezembro.xlsx' AND t.data='2026-12-09' AND t.valor=1906.63 AND t.descricao LIKE 'Pix —%';
ALTER TABLE public.bank_transactions ENABLE TRIGGER guard_bank_tx_immutable;