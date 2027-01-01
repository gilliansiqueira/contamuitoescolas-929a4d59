-- Synthetic schema, actual applied import functions, no live database connection.
SELECT set_config('test.role','service_role',false),set_config('test.uid','00000000-0000-0000-0000-000000000001',false);
DO $$ DECLARE iid uuid; count_checks int:=0; before_count int; BEGIN
  iid:=test_commit('{"bankCode":"748","branch":"0999","account":"99887766"}',repeat('7',64),'ofx','[{"data":"2026-12-30","descricao":"fictício","valor":10,"tipo":"entrada","dedup_hash":"review-tx"}]');
  IF NOT EXISTS(SELECT 1 FROM bank_statement_imports WHERE id=iid AND NOT identity_checked AND identity_status='inconclusive' AND upload_alerts->>'identity_divergence' LIKE '%banco%') THEN RAISE EXCEPTION 'TEST FAILED identity warning not persisted'; END IF; count_checks:=count_checks+1;
  IF (SELECT count(*) FROM bank_transactions WHERE import_id=iid)<>1 THEN RAISE EXCEPTION 'TEST FAILED warning blocked rows'; END IF; count_checks:=count_checks+1;
  iid:=commit_verified_bank_import('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','{"bankCode":"237","branch":"0123","account":"00123456"}',jsonb_build_object('file_name','ficticio.ofx','file_hash',repeat('8',64),'file_path','10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/ficticio','formato','ofx','total_linhas',0,'upload_alerts',jsonb_build_object('warnings',jsonb_build_array('Saldo divergente fictício'),'acknowledged_by','00000000-0000-0000-0000-000000000001')),'[]','[]');
  IF NOT EXISTS(SELECT 1 FROM bank_statement_imports WHERE id=iid AND NOT identity_checked AND upload_alerts->'warnings' ? 'Saldo divergente fictício' AND upload_alerts->>'acknowledged_by'='00000000-0000-0000-0000-000000000001') THEN RAISE EXCEPTION 'TEST FAILED acknowledgement'; END IF; count_checks:=count_checks+1;
  PERFORM test_blocked('{}','Conta não vinculada','10000000-0000-0000-0000-000000000003'); count_checks:=count_checks+1;
  PERFORM test_blocked('{}','Sem autorização','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000099'); count_checks:=count_checks+1;
  INSERT INTO card_merchant_ids(school_id,adquirente,tipo,valor) VALUES('e15dd70b-af33-4c96-8db9-69d44234c2a5','Stone','stonecode','156093892');
  INSERT INTO card_sheet_imports(school_id,file_hash,upload_alerts) VALUES('10000000-0000-0000-0000-000000000001',repeat('a',64),'{"acknowledged_by":"00000000-0000-0000-0000-000000000099"}') RETURNING id INTO iid;
  IF NOT EXISTS(SELECT 1 FROM card_sheet_imports WHERE id=iid AND upload_alerts->>'acknowledged_by'='00000000-0000-0000-0000-000000000001' AND upload_alerts->>'file_hash'=repeat('a',64)) THEN RAISE EXCEPTION 'TEST FAILED server actor stamp'; END IF; count_checks:=count_checks+1;
  INSERT INTO card_sheet_rows(school_id,adquirente,origem_upload_id,raw) VALUES('10000000-0000-0000-0000-000000000001','Stone',iid,'{"STONECODE":"156093892","RAZAO SOCIAL":"AMEC"}');
  IF (SELECT jsonb_array_length(upload_alerts->'warnings') FROM card_sheet_imports WHERE id=iid)<>2 THEN RAISE EXCEPTION 'TEST FAILED merchant/alias warning'; END IF; count_checks:=count_checks+1;
  IF EXISTS(SELECT 1 FROM card_merchant_ids WHERE school_id='10000000-0000-0000-0000-000000000001' AND valor='156093892') THEN RAISE EXCEPTION 'TEST FAILED merchant moved'; END IF; count_checks:=count_checks+1;
  IF (SELECT count(*) FROM card_sheet_rows WHERE origem_upload_id=iid)<>1 THEN RAISE EXCEPTION 'TEST FAILED card blocked'; END IF; count_checks:=count_checks+1;
  INSERT INTO card_sheet_rows(school_id,adquirente,origem_upload_id,raw) VALUES('10000000-0000-0000-0000-000000000001','Stone',iid,'{"STONECODE":"156093892","RAZAO SOCIAL":"AMEC"}');
  IF (SELECT jsonb_array_length(upload_alerts->'warnings') FROM card_sheet_imports WHERE id=iid)<>2 THEN RAISE EXCEPTION 'TEST FAILED warnings duplicated per card'; END IF; count_checks:=count_checks+1;
  RAISE NOTICE '% import review SQL assertions passed (synthetic authorization and schema)',count_checks;
END $$;
