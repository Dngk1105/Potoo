-- Admin-only, read-only report. Run separately in each Supabase project.
-- Window: the last 168 hours, ending at the query transaction's current time.
-- Values are browser-reported observations, not authoritative server audit data.
-- A server duration is included in the client duration; phases are included in server time.
-- Database, Storage, and LiveKit durations are round trips, not service CPU time.
-- Do not subtract or add independently calculated percentiles to attribute a bottleneck.
-- A missing stage is excluded from that stage's sample count, never converted to zero.
-- Counts describe received observations only; they do not measure total request coverage.

with recent as (
  select *
  from public.performance_request_timings
  where created_at >= now() - interval '168 hours' and created_at <= now()
), measurements as (
  select environment, operation, phase, duration
  from recent
  cross join lateral (values
    ('client_total_ms', client_total_ms),
    ('server_total_ms', server_total_ms),
    ('auth_ms', auth_ms),
    ('database_roundtrip_ms', database_roundtrip_ms),
    ('storage_roundtrip_ms', storage_roundtrip_ms),
    ('livekit_roundtrip_ms', livekit_roundtrip_ms)
  ) as metric(phase, duration)
  where duration is not null
)
select
  environment,
  operation,
  phase,
  count(*) as samples,
  round((percentile_cont(0.50) within group (order by duration))::numeric, 2) as p50_ms,
  round((percentile_cont(0.95) within group (order by duration))::numeric, 2) as p95_ms
from measurements
group by environment, operation, phase
order by environment, operation, phase;

-- Each outcome count uses the received observations for that operation as its denominator.
select
  environment,
  operation,
  count(*) as samples,
  count(*) filter (where outcome = 'ok') as ok,
  count(*) filter (where outcome = 'http_4xx') as http_4xx,
  count(*) filter (where outcome = 'http_5xx') as http_5xx,
  count(*) filter (where outcome = 'http_other') as http_other,
  count(*) filter (where outcome = 'network_error') as network_error,
  count(*) filter (where outcome = 'cancelled') as cancelled,
  count(*) filter (where outcome = 'response_error') as response_error
from public.performance_request_timings
where created_at >= now() - interval '168 hours' and created_at <= now()
group by environment, operation
order by environment, operation;

-- Counts establish how many observations have comparable stages in the same request.
select
  environment,
  operation,
  count(*) as client_samples,
  count(*) filter (where server_total_ms is not null) as client_and_server_samples,
  count(*) filter (where server_total_ms is not null and database_roundtrip_ms is not null) as client_server_database_samples,
  count(*) filter (where server_total_ms is not null and storage_roundtrip_ms is not null) as client_server_storage_samples,
  count(*) filter (where server_total_ms is not null and livekit_roundtrip_ms is not null) as client_server_livekit_samples
from public.performance_request_timings
where created_at >= now() - interval '168 hours' and created_at <= now()
group by environment, operation
order by environment, operation;
