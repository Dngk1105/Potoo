-- Admin-only query against the existing sessions table; it stores no additional data.
-- Run separately in each Supabase project. Cohorts use their start date in UTC.
-- The first UTC day is partial: the window is the last 168 hours, not seven calendar days.
with cohorts as (
  select
    (coalesce(started_at, created_at) at time zone 'UTC')::date as started_day,
    mode,
    status
  from public.sessions
  where strip_draft is not null
    and coalesce(started_at, created_at) >= now() - interval '7 days'
)
select
  started_day,
  mode,
  count(*) as started,
  count(*) filter (where status = 'done') as completed,
  count(*) filter (where status = 'cancelled') as cancelled,
  count(*) filter (where status = 'running') as ongoing,
  round(100.0 * count(*) filter (where status = 'done') / count(*), 2) as completed_percent
from cohorts
group by started_day, mode
order by started_day desc, mode;
