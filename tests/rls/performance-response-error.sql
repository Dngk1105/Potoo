-- The RLS runner wraps this file in a transaction and rolls it back.
insert into auth.users (id, email) values
  ('f8200000-0000-4000-8000-000000000003', 'response-error@example.invalid');

set local role service_role;
select public.record_performance_request_timing(
  'f8200000-0000-4000-8000-000000000003', 'local', 'room_join', 'response_error',
  200, 100, null, 50, null, null
);
reset role;

do $$
begin
  if not exists (
    select 1 from public.performance_request_timings
    where operation = 'room_join' and outcome = 'response_error'
      and client_total_ms = 200 and server_total_ms = 100 and database_roundtrip_ms = 50
  ) then raise exception 'Response failure was not recorded'; end if;
  if has_table_privilege('anon', 'public.performance_request_timings', 'select')
    or has_table_privilege('authenticated', 'public.performance_request_timings', 'select')
    or has_table_privilege('authenticated', 'public.performance_request_timings', 'insert') then
    raise exception 'Untrusted roles can access request timings';
  end if;
end $$;
