-- Admin-only query; run separately in each Supabase project. Dates are UTC.
-- The first UTC day is partial: the window is the last 168 hours, not seven calendar days.
-- Values retain their original units. Samples are not deduplicated by user or session.
-- Web Vitals: calculate p75 from all samples in the full rolling window, not daily p75s.
-- LCP and INP are milliseconds; CLS is unitless. Counts are received samples, not coverage.
select
  environment,
  name,
  count(*) as samples,
  round((percentile_cont(0.75) within group (order by value))::numeric, 3) as p75
from public.performance_metrics
where created_at >= now() - interval '168 hours'
  and created_at <= now()
  and name in ('web_lcp', 'web_inp', 'web_cls')
group by environment, name
order by environment, name;

select
  (created_at at time zone 'UTC')::date as observed_day,
  environment,
  name,
  count(*) as samples,
  round((percentile_cont(0.50) within group (order by value))::numeric, 2) as p50,
  round((percentile_cont(0.95) within group (order by value))::numeric, 2) as p95,
  min(value) as minimum,
  max(value) as maximum
from public.performance_metrics
where created_at >= now() - interval '168 hours'
  and created_at <= now()
  and name not in (
    'session_started', 'session_done', 'session_cancelled', 'round_started', 'round_retry',
    'room_connect_result', 'room_disconnect', 'room_signal_interrupt',
    'shot_upload_result', 'camera_open_result'
  )
group by observed_day, environment, name
order by observed_day desc, environment, name;

-- Event values are categorical; counts are not per-user or per-session failure rates.
-- shot_upload_result: 0 failed, 1 uploaded, 2 queued, 3 recovered, 4 dropped.
-- Queue recovery/drop events can follow an earlier queued event for the same shot.
select
  (created_at at time zone 'UTC')::date as observed_day,
  environment,
  name,
  value,
  count(*) as events
from public.performance_metrics
where created_at >= now() - interval '168 hours'
  and created_at <= now()
  and name in (
    'session_started', 'session_done', 'session_cancelled', 'round_started', 'round_retry',
    'room_connect_result', 'room_disconnect', 'room_signal_interrupt',
    'shot_upload_result', 'camera_open_result'
  )
group by observed_day, environment, name, value
order by observed_day desc, environment, name, value;
