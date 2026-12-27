-- Only trusted server code can write or read performance measurements.
insert into auth.users (id, email) values
  ('e7500000-0000-4000-8000-000000000001', 'performance-metric@example.invalid');

do $$
begin
  if has_table_privilege('anon', 'public.performance_metrics', 'select')
     or has_table_privilege('authenticated', 'public.performance_metrics', 'select')
     or has_table_privilege('authenticated', 'public.performance_metrics', 'insert')
     or has_function_privilege('authenticated', 'public.record_performance_metric(uuid,text,double precision,text)', 'execute')
     or has_function_privilege('anon', 'public.cleanup_performance_metrics()', 'execute') then
    raise exception 'Untrusted roles can access performance measurements';
  end if;
end $$;

set local role service_role;
select public.record_performance_metric('e7500000-0000-4000-8000-000000000001', 'web_lcp', 125, 'local');
reset role;

do $$
begin
  if not exists (select 1 from public.performance_metrics where name = 'web_lcp' and value = 125) then
    raise exception 'Measurement was not stored';
  end if;
  begin
    perform public.record_performance_metric('e7500000-0000-4000-8000-000000000002', 'web_lcp', 1, 'local');
    raise exception 'Unknown actor was accepted';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare limited boolean := false;
begin
  for i in 1..119 loop
    perform public.record_performance_metric('e7500000-0000-4000-8000-000000000001', 'web_lcp', 125, 'local');
  end loop;
  begin
    perform public.record_performance_metric('e7500000-0000-4000-8000-000000000001', 'web_lcp', 125, 'local');
  exception when raise_exception then limited := true;
  end;
  if not limited then raise exception 'Rate limit was not enforced'; end if;
end $$;
update public.performance_metric_quotas set window_started_at = now() - interval '2 minutes';
select public.record_performance_metric('e7500000-0000-4000-8000-000000000001', 'web_lcp', 125, 'local');
update public.performance_metric_quotas set window_started_at = now() - interval '2 minutes';

insert into public.performance_metrics (created_at, name, value, environment) values
  (now() - interval '8 days', 'web_lcp', 1, 'local'),
  (now() - interval '6 days', 'web_lcp', 2, 'local');
set local role service_role;
select public.cleanup_performance_metrics();
reset role;
do $$
begin
  if exists (select 1 from public.performance_metric_quotas)
     or exists (select 1 from public.performance_metrics where value = 1)
     or not exists (select 1 from public.performance_metrics where value = 2) then
    raise exception 'Retention cleanup removed the wrong measurements';
  end if;
end $$;
