ALTER TABLE public.bank_transactions DISABLE TRIGGER guard_bank_tx_immutable;
UPDATE public.bank_transactions SET tipo='entrada', movement_kind='normal', model_item_id='09c010b0-b031-4662-96ae-01b49bb3c63e'
WHERE id IN ('d231d56b-6cee-4c4c-a67d-514b469d95d5','5a9cedf8-5514-429b-87a3-37872b798c29');
ALTER TABLE public.bank_transactions ENABLE TRIGGER guard_bank_tx_immutable;