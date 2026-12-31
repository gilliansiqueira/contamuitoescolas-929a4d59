DROP POLICY "proprietaria altera codigos de maquininha" ON public.card_merchant_ids;
CREATE POLICY "proprietaria inclui codigos de maquininha" ON public.card_merchant_ids FOR INSERT TO authenticated WITH CHECK (public.is_super_admin());
CREATE POLICY "proprietaria edita codigos de maquininha" ON public.card_merchant_ids FOR UPDATE TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "proprietaria remove codigos de maquininha" ON public.card_merchant_ids FOR DELETE TO authenticated USING (public.is_super_admin());

COMMENT ON COLUMN public.bank_accounts.identity_verified IS 'Conta conferida: banco, agência e número aprendidos do cabeçalho do extrato e confirmados no envio (ou cadastro que fechou com o arquivo). Só a proprietária altera depois.';

CREATE OR REPLACE FUNCTION public.guard_bank_identity_locked() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_super_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.identity_verified := false; RETURN NEW; END IF;
  IF NEW.identity_verified IS DISTINCT FROM OLD.identity_verified THEN
    RAISE EXCEPTION 'Só a proprietária pode travar ou destravar a conferência desta conta.';
  END IF;
  IF OLD.identity_verified AND (NEW.banco IS DISTINCT FROM OLD.banco OR NEW.bank_code IS DISTINCT FROM OLD.bank_code OR NEW.agencia IS DISTINCT FROM OLD.agencia OR NEW.conta IS DISTINCT FROM OLD.conta) THEN
    RAISE EXCEPTION 'Banco, agência e conta desta conta foram conferidos pelo extrato. Só a proprietária pode alterar.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bank_identity_locked_guard BEFORE INSERT OR UPDATE ON public.bank_accounts FOR EACH ROW EXECUTE FUNCTION public.guard_bank_identity_locked();

CREATE OR REPLACE FUNCTION public.bank_learn_account_identity(_user uuid, _account uuid, _bank text, _branch text, _number text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE a public.bank_accounts; reg text; br text := nullif(btrim(coalesce(_branch,'')),''); nr text := nullif(btrim(coalesce(_number,'')),'');
BEGIN
  SELECT * INTO a FROM public.bank_accounts WHERE id = _account FOR UPDATE;
  IF a.id IS NULL OR a.is_virtual OR a.identity_verified THEN RETURN false; END IF;
  IF coalesce(_bank,'') !~ '^[0-9]{3}$' OR nr IS NULL OR public.bank_identity_norm(nr) = '' THEN RETURN false; END IF;
  reg := public.bank_registered_code(a.banco, a.bank_code);
  IF reg <> '' AND reg <> _bank THEN RETURN false; END IF;
  IF coalesce(a.conta,'') <> '' AND ltrim(public.bank_identity_norm(a.conta),'0') <> ltrim(public.bank_identity_norm(nr),'0') THEN RETURN false; END IF;
  IF coalesce(a.agencia,'') <> '' AND br IS NOT NULL AND ltrim(public.bank_identity_norm(a.agencia),'0') <> ltrim(public.bank_identity_norm(br),'0') THEN RETURN false; END IF;
  BEGIN
    UPDATE public.bank_accounts SET
      bank_code = CASE WHEN coalesce(bank_code,'') = '' THEN _bank ELSE bank_code END,
      agencia = CASE WHEN coalesce(agencia,'') = '' THEN br ELSE agencia END,
      conta = CASE WHEN coalesce(conta,'') = '' THEN nr ELSE conta END,
      identity_verified = true
    WHERE id = _account;
  EXCEPTION WHEN unique_violation OR raise_exception THEN RETURN false;
  END;
  INSERT INTO public.audit_log (school_id, action, description)
  VALUES (a.school_id, 'bank_identity_learned', format('Conta "%s" conferida pelo extrato: banco %s, agência %s, conta %s (usuário %s).', a.nome, _bank, coalesce(br,'—'), nr, coalesce(_user::text,'servidor')));
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.bank_learn_account_identity(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bank_learn_account_identity(uuid, uuid, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.bank_identity_owner(_school uuid, _account uuid, _bank text, _branch text, _number text)
RETURNS TABLE(account_id uuid, account_name text, school_name text, same_school boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT b.id, b.nome, CASE WHEN s.restrita THEN 'outra empresa' ELSE s.nome END, b.school_id = _school
  FROM public.bank_accounts b JOIN public.schools s ON s.id = b.school_id
  WHERE b.id <> _account AND NOT b.is_virtual
    AND coalesce(_bank,'') ~ '^[0-9]{3}$' AND public.bank_registered_code(b.banco, b.bank_code) = _bank
    AND ltrim(public.bank_identity_norm(b.conta),'0') <> '' AND ltrim(public.bank_identity_norm(b.conta),'0') = ltrim(public.bank_identity_norm(_number),'0')
    AND (public.bank_identity_norm(b.agencia) = '' OR public.bank_identity_norm(_branch) = '' OR ltrim(public.bank_identity_norm(b.agencia),'0') = ltrim(public.bank_identity_norm(_branch),'0'))
  ORDER BY (b.school_id = _school) DESC, b.ativa DESC LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.bank_identity_owner(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bank_identity_owner(uuid, uuid, text, text, text) TO service_role;