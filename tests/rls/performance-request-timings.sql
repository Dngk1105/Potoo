-- The RLS runner wraps this file in a transaction and rolls it back.
insert into auth.users (id, email) values
  ('f8200000-0000-4000-8000-000000000001', 'request-timing@example.invalid');

do $$
begin
  if has_table_privilege('anon', 'public.performance_request_timings', 'select')
     or has_table_privilege('authenticated', 'public.performance_request_timings', 'select')
     or has_table_privilege('authenticated', 'public.performance_request_timings', 'insert')
     or has_function_privilege('authenticated', 'public.record_performance_request_timing(uuid,text,text,text,double precision,double precision,double precision,double precision,double precision,double precision)', 'execute') then
    raise exception 'Untrusted roles can access request timings';
  end if;
end $$;

set local role service_role;
select public.record_performance_request_timing(
  'f8200000-0000-4000-8000-000000000001', 'local', 'room_join', 'ok',
  120, 90, 10, 50, null, null
);
reset role;
do $$
begin
  if not exists (
    select 1 from public.performance_request_timings
    where operation = 'room_join' and outcome = 'ok' and client_total_ms = 120
      and server_total_ms = 90 and auth_ms = 10 and database_roundtrip_ms = 50
      and storage_roundtrip_ms is null and livekit_roundtrip_ms is null
  ) then raise exception 'Request timing was not stored'; end if;
  begin
    perform public.record_performance_request_timing(
      'f8200000-0000-4000-8000-000000000002', 'local', 'room_join', 'ok',
      1, null, null, null, null, null
    );
    raise exception 'Unknown actor was accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.record_performance_request_timing(
      'f8200000-0000-4000-8000-000000000001', 'local', '/room/private-id', 'ok',
      1, null, null, null, null, null
    );
    raise exception 'Arbitrary operation was accepted';
  exception when check_violation then null; end;
  begin
    perform public.record_performance_request_timing(
      'f8200000-0000-4000-8000-000000000001', 'local', 'room_join', 'ok',
      'NaN'::double precision, null, null, null, null, null
    );
    raise exception 'Non-finite duration was accepted';
  exception when check_violation then null; end;
end $$;

-- Scalar measurements and request timings use the same per-account quota.
do $$
declare limited boolean := false;
begin
  for i in 1..119 loop
    perform public.record_performance_metric(
      'f8200000-0000-4000-8000-000000000001', 'web_lcp', 1, 'local'
    );
  end loop;
  begin
    perform public.record_performance_request_timing(
      'f8200000-0000-4000-8000-000000000001', 'local', 'room_join', 'ok',
      1, null, null, null, null, null
    );
  exception when raise_exception then limited := true; end;
  if not limited then raise exception 'Shared quota was not enforced'; end if;
end $$;

insert into public.performance_request_timings (created_at, environment, operation, outcome, client_total_ms)
values (now() - interval '8 days', 'local', 'session_read', 'ok', 101),
       (now() - interval '6 days', 'local', 'session_read', 'ok', 102);
set local role service_role;
select public.cleanup_performance_metrics();
reset role;
do $$
begin
  if exists (select 1 from public.performance_request_timings where client_total_ms = 101)
     or not exists (select 1 from public.performance_request_timings where client_total_ms = 102) then
    raise exception 'Request timing retention removed the wrong records';
  end if;
end $$;
