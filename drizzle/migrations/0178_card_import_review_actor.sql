CREATE OR REPLACE FUNCTION public.card_import_review_stamp() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
NEW.upload_alerts:=coalesce(NEW.upload_alerts,'{}'::jsonb)||jsonb_build_object('acknowledged_by',coalesce(auth.uid(),NEW.uploaded_by),'acknowledged_at',now(),'file_hash',NEW.file_hash,'school_id',NEW.school_id);
RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.card_import_review_stamp() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER card_import_review_stamp BEFORE INSERT ON public.card_sheet_imports FOR EACH ROW EXECUTE FUNCTION public.card_import_review_stamp();