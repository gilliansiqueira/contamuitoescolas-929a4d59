CREATE TABLE public.expense_subcategory_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  categoria_key text NOT NULL,
  subcategoria text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, categoria_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expense_subcategory_map TO authenticated;
GRANT ALL ON public.expense_subcategory_map TO service_role;
ALTER TABLE public.expense_subcategory_map ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Empresa restrita só super admin" ON public.expense_subcategory_map AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.can_see_school(school_id)) WITH CHECK (public.can_see_school(school_id));
CREATE POLICY esm_select ON public.expense_subcategory_map FOR SELECT TO authenticated
  USING (public.is_admin() OR public.user_has_school_access((select auth.uid()), school_id) OR public.is_demo_school(school_id));
CREATE POLICY esm_insert ON public.expense_subcategory_map FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY esm_update ON public.expense_subcategory_map FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY esm_delete ON public.expense_subcategory_map FOR DELETE TO authenticated USING (public.is_admin());

INSERT INTO public.expense_subcategory_map (school_id, categoria_key, subcategoria)
SELECT 'a7786ff0-3387-4ca6-86fa-4b8e2af0a3df'::uuid, k, s FROM (VALUES
 ('mao de obra terceiros','Mão de obra'),('salario e adiantamentos','Mão de obra'),('vale-alimentacao e transporte','Mão de obra'),
 ('fgts e multa de fgts','Mão de obra'),('rescisoes','Mão de obra'),('pro-labore','Mão de obra'),('exames medicos','Mão de obra'),
 ('uniformes','Mão de obra'),('cursos, treinamentos e exames','Mão de obra'),('sindicatos: crea e sinduscon','Mão de obra'),
 ('seguro de vida','Mão de obra'),('sistema ponto','Mão de obra'),
 ('materiais','Materiais'),('materiais e epis','Materiais'),('escritorio - materiais e prudutos','Materiais'),('materiais e prudutos','Materiais'),
 ('despesas com viagens','Despesas de viagens'),('estadia/aluguel imovel','Despesas de viagens'),('estacionamento','Despesas de viagens'),('combustiveis adm','Despesas de viagens'),
 ('equipamentos locacao','Equipamentos e veículos'),('aluguel de veiculos','Equipamentos e veículos'),('manutencao de veiculos','Equipamentos e veículos'),
 ('manutencao de equipamentos','Equipamentos e veículos'),('aquisicao de maquinas e equipamentos','Equipamentos e veículos'),('seguros de veiculos','Equipamentos e veículos'),
 ('ipva / dpvat / licenciamento / multas','Equipamentos e veículos'),('logistica','Equipamentos e veículos'),('consorcio','Equipamentos e veículos'),
 ('honorarios contabeis, de licitacoes e advocaticios','Administrativo e impostos'),('honorarios de licitacoes e advocaticios','Administrativo e impostos'),
 ('assessoria juridica','Administrativo e impostos'),('assessoria financeira','Administrativo e impostos'),('tabelionatos','Administrativo e impostos'),
 ('documentos e certidoes para licitacoes','Administrativo e impostos'),('documentos junto seguros','Administrativo e impostos'),
 ('aluguel, luz e internet','Administrativo e impostos'),('aluguel, luz, agua, internet','Administrativo e impostos'),('escritorio - aluguel, luz, agua, internet','Administrativo e impostos'),
 ('computadores e softwares','Administrativo e impostos'),('tarifas bancarias e juros pagos','Administrativo e impostos'),('iss','Administrativo e impostos'),
 ('pis','Administrativo e impostos'),('cofins','Administrativo e impostos'),('irrf','Administrativo e impostos'),('csrf','Administrativo e impostos'),('impostos','Administrativo e impostos'),
 ('parcelamentos e dividas','Administrativo e impostos'),('confraternizacao','Administrativo e impostos'),('marketing e publicidade','Administrativo e impostos'),
 ('outras despesas','Administrativo e impostos'),('descontos financeiros obtidos','Administrativo e impostos'),
 ('aporte','Operações (não é despesa da obra)'),('transferencias entre contas','Operações (não é despesa da obra)')
) v(k, s);