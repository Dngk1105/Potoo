-- Face detection is one effect stage, not the complete frame-processing time.
alter table public.performance_metrics drop constraint performance_metrics_name_check;
alter table public.performance_metrics add constraint performance_metrics_name_check check (name in (
  'session_started', 'session_done', 'session_cancelled', 'room_connect_ms',
  'room_connect_result', 'room_reconnect_ms', 'room_disconnect', 'shot_upload_ms',
  'shot_upload_bytes', 'shot_upload_result', 'round_retry', 'round_started',
  'round_wait_ms', 'strip_ready_ms', 'camera_open_ms', 'camera_open_result',
  'effect_frame_ms', 'face_detect_ms', 'room_signal_interrupt', 'room_signal_reconnect_ms',
  'video_fps', 'network_rtt_ms', 'network_jitter_ms',
  'network_packet_loss', 'network_bitrate_bps', 'web_lcp', 'web_inp', 'web_cls'
));

-- Limit writes per account without adding its identifier to the measurements.
create table public.performance_metric_quotas (
  actor_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  window_started_at timestamptz not null default now(),
  written integer not null default 1 check (written between 1 and 120)
);
alter table public.performance_metric_quotas enable row level security;
revoke all on public.performance_metric_quotas from public, anon, authenticated;
grant delete on public.performance_metric_quotas to service_role;

create or replace function public.record_performance_metric(
  p_actor uuid, p_name text, p_value double precision, p_environment text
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
  insert into public.performance_metrics (name, value, environment)
    values (p_name, p_value, p_environment);
end $$;

create or replace function public.cleanup_performance_metrics() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.performance_metrics where created_at < now() - interval '7 days';
  delete from public.performance_metric_quotas where window_started_at < now() - interval '1 minute';
end $$;
