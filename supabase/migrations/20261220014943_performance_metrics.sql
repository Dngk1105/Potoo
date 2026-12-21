-- Performance measurements contain no room, session, user or media identifiers.
create table public.performance_metrics (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (name in (
    'session_started', 'session_done', 'session_cancelled', 'room_connect_ms',
    'room_connect_result', 'room_reconnect_ms', 'room_disconnect', 'shot_upload_ms',
    'shot_upload_bytes', 'shot_upload_result', 'round_retry', 'round_started',
    'round_wait_ms', 'strip_ready_ms', 'camera_open_ms', 'camera_open_result',
    'effect_frame_ms', 'video_fps', 'network_rtt_ms', 'network_jitter_ms',
    'network_packet_loss', 'network_bitrate_bps', 'web_lcp', 'web_inp', 'web_cls'
  )),
  value double precision not null check (value >= 0 and value <= 1000000000000),
  environment text not null check (environment in ('local', 'preview', 'production'))
);

create index performance_metrics_created_at_idx on public.performance_metrics (created_at);
alter table public.performance_metrics enable row level security;
revoke all on public.performance_metrics from public, anon, authenticated;
grant select, insert, delete on public.performance_metrics to service_role;

-- Only the trusted server can insert; the actor is checked but never stored.
create function public.record_performance_metric(
  p_actor uuid, p_name text, p_value double precision, p_environment text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_actor is null or not exists (select 1 from auth.users where id = p_actor) then
    raise exception 'Invalid actor' using errcode = '42501';
  end if;
  insert into public.performance_metrics (name, value, environment)
    values (p_name, p_value, p_environment);
end $$;
revoke all on function public.record_performance_metric(uuid, text, double precision, text)
  from public, anon, authenticated;
grant execute on function public.record_performance_metric(uuid, text, double precision, text)
  to service_role;

create function public.cleanup_performance_metrics() returns void
language sql security invoker set search_path = '' as $$
  delete from public.performance_metrics where created_at < now() - interval '7 days';
$$;
revoke all on function public.cleanup_performance_metrics() from public, anon, authenticated;
grant execute on function public.cleanup_performance_metrics() to service_role;
