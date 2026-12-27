-- Admin-only query; run separately in each Supabase project. Dates are UTC.
-- The first UTC day is partial: the window is the last 168 hours, not seven calendar days.
-- For partial observations the cohort day is the session start, not the unknown round start.
-- Partial observations with a session start outside the window are excluded.
-- Only rounds verified when their session ended are included in the rate.
select
  (created_at at time zone 'UTC')::date as cohort_day,
  mode,
  count(*) filter (where observed_from_start and verified_at is not null) as observed_rounds,
  count(*) filter (where observed_from_start and verified_at is not null and retried_at is not null) as retried_rounds,
  count(*) filter (where observed_from_start and verified_at is null) as unverified_rounds,
  count(*) filter (where not observed_from_start) as partial_rounds,
  round(
    100.0 * count(*) filter (where observed_from_start and verified_at is not null and retried_at is not null)
      / nullif(count(*) filter (where observed_from_start and verified_at is not null), 0),
    2
  ) as retried_percent
from public.performance_rounds
where created_at >= now() - interval '7 days'
group by cohort_day, mode
order by cohort_day desc, mode;
