-- Distinguish an unreadable or invalid successful response from an HTTP or network error.
alter table public.performance_request_timings
  drop constraint performance_request_timings_outcome_check;
alter table public.performance_request_timings
  add constraint performance_request_timings_outcome_check
  check (outcome in (
    'ok', 'http_4xx', 'http_5xx', 'http_other', 'network_error', 'cancelled', 'response_error'
  ));
