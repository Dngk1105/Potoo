-- Request timings contain only fixed labels and numeric durations, not request or user identifiers.
create table public.performance_request_timings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  environment text not null check (environment in ('local', 'preview', 'production')),
  operation text not null check (operation in (
    'room_join', 'session_start', 'round_start', 'shot_upload', 'shot_record',
    'session_read', 'strip_read'
  )),
  outcome text not null check (outcome in ('ok', 'http_4xx', 'http_5xx', 'http_other', 'network_error', 'cancelled')),
  client_total_ms double precision not null check (client_total_ms between 0 and 3600000),
  server_total_ms double precision check (server_total_ms between 0 and 3600000),
  auth_ms double precision check (auth_ms between 0 and 3600000),
  database_roundtrip_ms double precision check (database_roundtrip_ms between 0 and 3600000),
  storage_roundtrip_ms double precision check (storage_roundtrip_ms between 0 and 3600000),
  livekit_roundtrip_ms double precision check (livekit_roundtrip_ms between 0 and 3600000)
);
create index performance_request_timings_created_at_idx on public.performance_request_timings (created_at);
alter table public.performance_request_timings enable row level security;
revoke all on public.performance_request_timings from public, anon, authenticated;
grant select, insert, delete on public.performance_request_timings to service_role;

-- Browser-submitted phase timings are observations, not trusted server-side audit data.
-- They share the existing per-account limit with the other performance measurements.
create function public.record_performance_request_timing(
  p_actor uuid,
  p_environment text,
  p_operation text,
  p_outcome text,
  p_client_total_ms double precision,
  p_server_total_ms double precision,
  p_auth_ms double precision,
  p_database_roundtrip_ms double precision,
  p_storage_roundtrip_ms double precision,
  p_livekit_roundtrip_ms double precision
) returns void language plpgsql security definer set search_path = '' as $$
declare v_accepted integer;
begin
  if p_actor is null or not exists (select 1 from auth.users where id = p_actor) then
    raise exception 'Invalid actor' using errcode = '42501';
  end if;
  insert into public.performance_metric_quotas as quota (actor_id)
  values (p_actor)
  on conflict (actor_id) do update set
    window_started_at = case when quota.window_started_at <= now() - interval '1 minute'
      then now() else quota.window_started_at end,
    written = case when quota.window_started_at <= now() - interval '1 minute'
      then 1 else quota.written + 1 end
  where quota.window_started_at <= now() - interval '1 minute' or quota.written < 120;
  get diagnostics v_accepted = row_count;
  if v_accepted = 0 then raise exception 'Rate limited' using errcode = 'P0001'; end if;
  insert into public.performance_request_timings (
    environment, operation, outcome, client_total_ms, server_total_ms, auth_ms,
    database_roundtrip_ms, storage_roundtrip_ms, livekit_roundtrip_ms
  ) values (
    p_environment, p_operation, p_outcome, p_client_total_ms, p_server_total_ms, p_auth_ms,
    p_database_roundtrip_ms, p_storage_roundtrip_ms, p_livekit_roundtrip_ms
  );
end $$;
revoke all on function public.record_performance_request_timing(uuid,text,text,text,double precision,double precision,double precision,double precision,double precision,double precision)
  from public, anon, authenticated, service_role;
grant execute on function public.record_performance_request_timing(uuid,text,text,text,double precision,double precision,double precision,double precision,double precision,double precision)
  to service_role;

create or replace function public.cleanup_performance_metrics() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.performance_metrics where created_at < now() - interval '7 days';
  delete from public.performance_metric_quotas where window_started_at < now() - interval '1 minute';
  delete from public.performance_rounds where created_at < now() - interval '7 days';
  delete from public.performance_request_timings where created_at < now() - interval '7 days';
end $$;
