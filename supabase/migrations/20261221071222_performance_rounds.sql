-- Existing events and other insert paths are conservatively treated as reissues.
alter table public.k407_shot_events
  add column performance_origin_known boolean not null default false;

-- Pseudonymous round keys deduplicate event reissues; they can be linked with source data by an admin.
create table public.performance_rounds (
  round_key bytea primary key check (octet_length(round_key) = 32),
  created_at timestamptz not null default clock_timestamp(),
  mode text not null check (mode in ('per-person', 'shared', 'turns')),
  observed_from_start boolean not null,
  verified_at timestamptz,
  retried_at timestamptz
);
create index performance_rounds_created_at_idx on public.performance_rounds (created_at);
alter table public.performance_rounds enable row level security;
revoke all on public.performance_rounds from public, anon, authenticated;
grant select, insert, update, delete on public.performance_rounds to service_role;

-- The event can be reissued with the same attempt. A single pseudonymous key represents its round.
create function public.record_round_performance() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_mode text; v_session_started_at timestamptz; v_key bytea;
begin
  select s.mode, s.started_at into v_mode, v_session_started_at from public.sessions s
    where s.id = new.session_id and s.strip_draft is not null
      and new.round between 1 and s.rounds;
  if not found then return null; end if;
  v_key := pg_catalog.sha256(pg_catalog.convert_to(new.session_id::text || ':' || new.round::text, 'UTF8'));
  insert into public.performance_rounds as recorded (round_key, created_at, mode, observed_from_start, retried_at)
  values (
    v_key,
    case when new.performance_origin_known then clock_timestamp() else coalesce(v_session_started_at, new.created_at) end,
    v_mode, new.attempt = 1 and new.performance_origin_known,
    case when new.attempt > 1 then clock_timestamp() end
  )
  on conflict (round_key) do update set
    retried_at = coalesce(recorded.retried_at, excluded.retried_at);
  return null;
exception when others then
  -- Remove an uncertain round from the denominator when the retry update fails.
  raise warning 'Round performance measurement failed (SQLSTATE %)', SQLSTATE;
  begin
    update public.performance_rounds set observed_from_start = false where round_key = v_key;
  exception when others then
    -- Observability must not make a shot command fail, even if the fallback also fails.
    raise warning 'Round performance invalidation failed (SQLSTATE %)', SQLSTATE;
  end;
  return null;
end $$;
revoke all on function public.record_round_performance() from public, anon, authenticated, service_role;
create trigger performance_record_round after insert on public.k407_shot_events
for each row execute function public.record_round_performance();

-- Only terminal sessions can be reconciled: their attempts cannot change afterwards.
create function public.verify_round_performance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.performance_rounds p
  set verified_at = clock_timestamp(),
      retried_at = case when exists (
        select 1 from public.k407_shot_events e
        where e.session_id = new.id and e.attempt > 1
          and p.round_key = pg_catalog.sha256(pg_catalog.convert_to(e.session_id::text || ':' || e.round::text, 'UTF8'))
      ) then coalesce(p.retried_at, clock_timestamp()) else null end
  where exists (
    select 1 from public.k407_shot_events e
    where e.session_id = new.id
      and p.round_key = pg_catalog.sha256(pg_catalog.convert_to(e.session_id::text || ':' || e.round::text, 'UTF8'))
  );
  return null;
exception when others then
  -- Unverified rounds stay outside the reported rate; a metrics error must not block ending the session.
  raise warning 'Round performance verification failed (SQLSTATE %)', SQLSTATE;
  return null;
end $$;
revoke all on function public.verify_round_performance() from public, anon, authenticated, service_role;
create trigger performance_verify_round after update on public.sessions
for each row when (old.status = 'running' and new.status in ('done', 'cancelled'))
execute function public.verify_round_performance();

-- Explicitly distinguish a first issue from a reissue even if telemetry failed.
create or replace function public.k407_issue_start_shot(p_actor uuid, p_room uuid, p_session uuid, p_request uuid, p_round integer, p_delay_ms integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms%rowtype; s public.k407_shot_state%rowtype; e public.k407_shot_events%rowtype;
  ses public.sessions%rowtype; ms bigint; reason text; v_attempt integer := 1;
  v_first_issue boolean := true;
begin
  if p_actor is null or p_room is null or p_session is null or p_request is null or p_round is null or p_round < 0 or p_delay_ms is null or p_delay_ms not between 0 and 60000 then
    return jsonb_build_object('code','INVALID_REQUEST');
  end if;
  select * into r from public.rooms where id=p_room for update;
  if not found then return jsonb_build_object('code','NOT_FOUND'); end if;
  if r.host_id is distinct from p_actor or not exists (select 1 from public.room_members where room_id=p_room and user_id=p_actor and kicked_at is null) then return jsonb_build_object('code','FORBIDDEN'); end if;
  if r.status <> 'open' then return jsonb_build_object('code','CONFLICT'); end if;
  select * into s from public.k407_shot_state where room_id=p_room for update;
  if not found or s.session_id is distinct from p_session then return jsonb_build_object('code','CONFLICT'); end if;
  select * into ses from public.sessions where id=p_session and room_id=p_room and started_at is not null;
  if not found then return jsonb_build_object('code','CONFLICT'); end if;
  if ses.strip_draft is not null then
    if p_round not between 1 and ses.rounds then return jsonb_build_object('code','INVALID_REQUEST'); end if;
    if ses.status <> 'running' or exists (
      select 1 from generate_series(1, p_round - 1) earlier
      where not public.k407_round_complete(p_session, earlier)
    ) then return jsonb_build_object('code','CONFLICT'); end if;
  end if;
  ms := floor(extract(epoch from clock_timestamp())*1000)::bigint;
  select * into e from public.k407_shot_events where room_id=p_room and request_id=p_request;
  if found then
    if e.session_id <> p_session or e.host_id <> p_actor or e.round <> p_round or e.delay_ms <> p_delay_ms then return jsonb_build_object('code','CONFLICT'); end if;
    reason := case when e.generation <> s.generation then 'STALE' when e.expires_ms <= ms then 'EXPIRED' else null end;
    if reason is null then return public.k407_event_json(e); end if;
    if exists (select 1 from public.k407_shot_claims where event_id=e.id) then return jsonb_build_object('code',reason); end if;
  else
    select * into e from public.k407_shot_events where session_id=p_session and round=p_round order by attempt desc limit 1;
    if found then
      if e.generation = s.generation and e.expires_ms > ms then return jsonb_build_object('code','CONFLICT'); end if;
      if exists (select 1 from public.k407_shot_claims where event_id=e.id) then return jsonb_build_object('code','CONFLICT'); end if;
    end if;
  end if;
  if ses.strip_draft is not null and public.k407_round_complete(p_session, p_round) then return jsonb_build_object('code','CONFLICT'); end if;
  if e.id is not null then
    v_attempt := e.attempt;
    v_first_issue := false;
    delete from public.k407_shot_events where id=e.id;
  end if;
  insert into public.k407_shot_events(room_id,session_id,host_id,generation,request_id,round,delay_ms,issued_ms,expires_ms,attempt,performance_origin_known)
    values(p_room,p_session,p_actor,s.generation,p_request,p_round,p_delay_ms,ms,ms+30000,v_attempt,v_first_issue) returning * into e;
  return public.k407_event_json(e);
end $$;

create or replace function public.cleanup_performance_metrics() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.performance_metrics where created_at < now() - interval '7 days';
  delete from public.performance_metric_quotas where window_started_at < now() - interval '1 minute';
  delete from public.performance_rounds where created_at < now() - interval '7 days';
end $$;
