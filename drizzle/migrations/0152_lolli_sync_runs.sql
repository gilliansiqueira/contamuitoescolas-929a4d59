create table public.lolli_sync_runs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'processando' check (status in ('processando','ok','parcial','erro')),
  origem text not null default 'cron',
  pedidos_novos int not null default 0,
  pedidos_atualizados int not null default 0,
  restantes int not null default 0,
  erro text,
  batch_id uuid references public.lolli_import_batches(id) on delete set null
);
create index on public.lolli_sync_runs (school_id, started_at desc);
alter table public.lolli_sync_runs enable row level security;
create policy team_read on public.lolli_sync_runs for select to authenticated using (public.is_admin() and public.user_has_school_access(auth.uid(), school_id));
create policy restricted_company on public.lolli_sync_runs as restrictive for all to authenticated using (public.can_see_school(school_id));
select cron.schedule('lolli-olist-pull-horaria', '50 * * * *', $$select net.http_post(url:='https://nmpqmczbvargjuyxskht.supabase.co/functions/v1/lolli-olist-pull', headers:=jsonb_build_object('Content-Type','application/json','x-cron-token',(select token from private.bank_api_cron where id=1)), body:='{"action":"cron"}'::jsonb, timeout_milliseconds:=150000);$$);