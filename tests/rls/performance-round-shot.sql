-- The RLS runner wraps this file in a transaction and rolls it back.
insert into auth.users (id, email) values
  ('f8200000-0000-4000-8000-000000000004', 'round-shot-timing@example.invalid');

set local role service_role;
select public.record_performance_request_timing(
  'f8200000-0000-4000-8000-000000000004', 'local', 'round_start', 'ok',
  101, 80, null, 30, null, null
);
select public.record_performance_request_timing(
  'f8200000-0000-4000-8000-000000000004', 'local', 'shot_upload', 'ok',
  202, null, null, null, null, null
);
select public.record_performance_request_timing(
  'f8200000-0000-4000-8000-000000000004', 'local', 'shot_record', 'ok',
  303, 200, null, 60, 70, null
);
reset role;

do $$
begin
  if not exists (
    select 1 from public.performance_request_timings
    where created_at = now() and operation = 'round_start' and outcome = 'ok'
      and client_total_ms = 101 and server_total_ms = 80 and database_roundtrip_ms = 30
      and storage_roundtrip_ms is null
  ) then raise exception 'Round timing is missing or incorrect'; end if;
  if not exists (
    select 1 from public.performance_request_timings
    where created_at = now() and operation = 'shot_upload' and outcome = 'ok'
      and client_total_ms = 202 and server_total_ms is null
      and database_roundtrip_ms is null and storage_roundtrip_ms is null
  ) then raise exception 'Direct upload timing is missing or incorrect'; end if;
  if not exists (
    select 1 from public.performance_request_timings
    where created_at = now() and operation = 'shot_record' and outcome = 'ok'
      and client_total_ms = 303 and server_total_ms = 200
      and database_roundtrip_ms = 60 and storage_roundtrip_ms = 70
  ) then raise exception 'Shot record timing is missing or incorrect'; end if;
  if has_table_privilege('anon', 'public.performance_request_timings', 'select')
    or has_table_privilege('authenticated', 'public.performance_request_timings', 'select')
    or has_table_privilege('authenticated', 'public.performance_request_timings', 'insert') then
    raise exception 'Untrusted roles can access request timings';
  end if;
end $$;
