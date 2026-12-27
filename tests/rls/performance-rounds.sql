-- Run in the RLS runner's transaction; fixture rows and permissions roll back.
insert into auth.users (id, email) values
  ('e7600000-0000-4000-8000-000000000001', 'round-metric@example.invalid');
insert into public.rooms (id, host_id, pin, status) values
  ('e7610000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', '99000002', 'ended');
insert into public.sessions (id, room_id, started_at, rounds, strip_draft) values
  ('e7620000-0000-4000-8000-000000000001', 'e7610000-0000-4000-8000-000000000001', now(), 3, '{"version":1}'),
  ('e7620000-0000-4000-8000-000000000002', 'e7610000-0000-4000-8000-000000000001', now(), 3, null);

do $$
begin
  if has_table_privilege('anon', 'public.performance_rounds', 'select')
     or has_table_privilege('authenticated', 'public.performance_rounds', 'select')
     or has_table_privilege('authenticated', 'public.performance_rounds', 'insert')
     or has_function_privilege('authenticated', 'public.record_round_performance()', 'execute') then
    raise exception 'Untrusted role can access pseudonymous rounds';
  end if;
end $$;

-- Reissue of attempt 1 and attempt 2 must not create additional round records.
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt, performance_origin_known)
values ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 1, true);
delete from public.k407_shot_events where session_id = 'e7620000-0000-4000-8000-000000000001' and round = 1 and attempt = 1;
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt)
values ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 1),
       ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 2),
       ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 2, 0, 0, 0, 2),
       ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000002', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 1);
delete from public.k407_shot_events where session_id = 'e7620000-0000-4000-8000-000000000001' and round = 1 and attempt = 2;
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt)
values ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 2);

do $$
declare k1 bytea := sha256(convert_to('e7620000-0000-4000-8000-000000000001:1', 'UTF8'));
  k2 bytea := sha256(convert_to('e7620000-0000-4000-8000-000000000001:2', 'UTF8'));
begin
  if (select count(*) from public.performance_rounds where round_key in (k1, k2)) <> 2
     or not exists (select 1 from public.performance_rounds where round_key = k1 and observed_from_start and retried_at is not null)
     or not exists (select 1 from public.performance_rounds where round_key = k2 and not observed_from_start and retried_at is not null)
     or exists (select 1 from public.performance_rounds where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000002:1', 'UTF8'))) then
    raise exception 'Round deduplication or partial observation failed';
  end if;
end $$;

-- A failed retry measurement must not leave the round in the denominator as not retried.
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt, performance_origin_known)
values ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 3, 0, 0, 0, 1, true);
alter table public.performance_rounds add constraint test_retry_failure check (retried_at is null) not valid;
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt)
values ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 3, 0, 0, 0, 2);
do $$
begin
  if not exists (
    select 1 from public.performance_rounds
    where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000001:3', 'UTF8'))
      and not observed_from_start and retried_at is null
  ) or not exists (
    select 1 from public.k407_shot_events
    where session_id = 'e7620000-0000-4000-8000-000000000001' and round = 3 and attempt = 2
  ) then raise exception 'Failed retry measurement was not excluded or blocked the event'; end if;
end $$;
alter table public.performance_rounds drop constraint test_retry_failure;
delete from public.k407_shot_events where session_id = 'e7620000-0000-4000-8000-000000000001' and round = 3;
delete from public.performance_rounds where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000001:3', 'UTF8'));

-- Simulate a missed initial measurement, then reissue the same attempt.
delete from public.performance_rounds
where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000001:1', 'UTF8'));
delete from public.k407_shot_events
where session_id = 'e7620000-0000-4000-8000-000000000001' and round = 1 and attempt = 1;
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt)
values ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 1);
do $$
begin
  if not exists (
    select 1 from public.performance_rounds
    where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000001:1', 'UTF8'))
      and not observed_from_start
  ) then
    raise exception 'Reissued attempt after missed measurement was counted as complete';
  end if;
end $$;

-- A real reissue must stay partial when its initial measurement failed.
alter table public.performance_rounds add constraint test_initial_failure check (false) not valid;
do $$
declare
  actor uuid := 'e7600000-0000-4000-8000-000000000001';
  v_room uuid; v_session uuid; v_pin text; result jsonb;
begin
  select lpad(n::text, 6, '0') into v_pin from generate_series(0, 999999) n
    where not exists (select 1 from public.rooms r where r.pin = lpad(n::text, 6, '0') and r.status <> 'ended') limit 1;
  insert into public.rooms (host_id, pin) values (actor, v_pin) returning id into v_room;
  insert into public.room_members (room_id, user_id) values (v_room, actor);
  insert into public.sessions (room_id, started_at, rounds, strip_draft)
    values (v_room, now(), 1, '{"version":1}') returning id into v_session;
  insert into public.k407_shot_state (room_id, session_id) values (v_room, v_session);
  result := public.k407_issue_start_shot(actor, v_room, v_session, gen_random_uuid(), 1, 0);
  if result->>'code' <> 'OK' or not exists (
    select 1 from public.k407_shot_events e where e.session_id = v_session and e.performance_origin_known
  ) then raise exception 'Initial shot was interrupted by metrics failure'; end if;
end $$;
alter table public.performance_rounds drop constraint test_initial_failure;
do $$
declare
  actor uuid := 'e7600000-0000-4000-8000-000000000001';
  v_room uuid; v_session uuid; result jsonb; k bytea;
begin
  select r.id into v_room from public.rooms r where r.host_id = actor and r.status = 'open';
  select s.id into v_session from public.sessions s where s.room_id = v_room;
  k := sha256(convert_to(v_session::text || ':1', 'UTF8'));
  update public.k407_shot_events e set expires_ms = 0 where e.session_id = v_session;
  result := public.k407_issue_start_shot(actor, v_room, v_session, gen_random_uuid(), 1, 0);
  if result->>'code' <> 'OK' or not exists (
    select 1 from public.performance_rounds p join public.sessions s on s.id = v_session
    where p.round_key = k and not p.observed_from_start and p.created_at = s.started_at
  ) then raise exception 'Reissue after failed initial measurement was not partial'; end if;
  update public.k407_shot_events e set expires_ms = 0 where e.session_id = v_session;
  result := public.k407_issue_start_shot(actor, v_room, v_session, gen_random_uuid(), 1, 0);
  if result->>'code' <> 'OK' or not exists (
    select 1 from public.performance_rounds p where p.round_key = k and not p.observed_from_start
  ) then raise exception 'Repeated reissue changed partial observation'; end if;
end $$;

-- A metrics write failure must not reject a valid event.
alter table public.performance_rounds add constraint test_failure check (false) not valid;
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt)
values ('e7610000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000001', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 3, 0, 0, 0, 1);
do $$
begin
  if not exists (select 1 from public.k407_shot_events where session_id = 'e7620000-0000-4000-8000-000000000001' and round = 3) then
    raise exception 'A metrics failure interrupted the event';
  end if;
end $$;
alter table public.performance_rounds drop constraint test_failure;

update public.performance_rounds set created_at = now() - interval '8 days'
where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000001:2', 'UTF8'));
set local role service_role;
select public.cleanup_performance_metrics();
reset role;
do $$
begin
  if exists (select 1 from public.performance_rounds where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000001:2', 'UTF8')))
     or not exists (select 1 from public.performance_rounds where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000001:1', 'UTF8'))) then
    raise exception 'Round retention cleanup removed the wrong records';
  end if;
end $$;

-- If both the retry update and its fallback fail, reconciliation uses the event source.
insert into public.rooms (id, host_id, pin, status) values
  ('e7610000-0000-4000-8000-000000000002', 'e7600000-0000-4000-8000-000000000001', '99000003', 'ended');
insert into public.sessions (id, room_id, started_at, rounds, strip_draft) values
  ('e7620000-0000-4000-8000-000000000003', 'e7610000-0000-4000-8000-000000000002', now(), 1, '{"version":1}');
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt, performance_origin_known)
values ('e7610000-0000-4000-8000-000000000002', 'e7620000-0000-4000-8000-000000000003', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 1, true);
alter table public.performance_rounds add constraint test_both_fail check (false) not valid;
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt)
values ('e7610000-0000-4000-8000-000000000002', 'e7620000-0000-4000-8000-000000000003', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 2);
do $$
begin
  if not exists (
    select 1 from public.performance_rounds
    where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000003:1', 'UTF8'))
      and observed_from_start and verified_at is null and retried_at is null
  ) or not exists (
    select 1 from public.k407_shot_events
    where session_id = 'e7620000-0000-4000-8000-000000000003' and attempt = 2
  ) then raise exception 'Failed retry was not left unverified or blocked the event'; end if;
end $$;
alter table public.performance_rounds drop constraint test_both_fail;
select public.k407_end_session('e7600000-0000-4000-8000-000000000001', 'e7620000-0000-4000-8000-000000000003');
do $$
begin
  if not exists (
    select 1 from public.performance_rounds
    where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000003:1', 'UTF8'))
      and observed_from_start and verified_at is not null and retried_at is not null
  ) then raise exception 'Terminal session did not reconcile the retry'; end if;
end $$;

-- A failed reconciliation must neither block session end nor mark the round verified.
insert into public.rooms (id, host_id, pin, status) values
  ('e7610000-0000-4000-8000-000000000003', 'e7600000-0000-4000-8000-000000000001', '99000004', 'ended');
insert into public.sessions (id, room_id, started_at, rounds, strip_draft) values
  ('e7620000-0000-4000-8000-000000000004', 'e7610000-0000-4000-8000-000000000003', now(), 1, '{"version":1}');
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt, performance_origin_known)
values ('e7610000-0000-4000-8000-000000000003', 'e7620000-0000-4000-8000-000000000004', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 1, true);
alter table public.performance_rounds add constraint test_verification_failure check (verified_at is null) not valid;
update public.sessions set status = 'cancelled', ended_at = now()
where id = 'e7620000-0000-4000-8000-000000000004';
do $$
begin
  if not exists (
    select 1 from public.performance_rounds
    where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000004:1', 'UTF8'))
      and observed_from_start and verified_at is null
  ) or not exists (
    select 1 from public.sessions where id = 'e7620000-0000-4000-8000-000000000004' and status = 'cancelled'
  ) then raise exception 'Verification failure blocked session end or marked the round verified'; end if;
end $$;
alter table public.performance_rounds drop constraint test_verification_failure;

-- Ending the room also ends the session without explicitly setting status.
insert into public.rooms (id, host_id, pin, status) values
  ('e7610000-0000-4000-8000-000000000004', 'e7600000-0000-4000-8000-000000000001', '99000005', 'ended');
insert into public.sessions (id, room_id, started_at, rounds, strip_draft) values
  ('e7620000-0000-4000-8000-000000000005', 'e7610000-0000-4000-8000-000000000004', now(), 1, '{"version":1}');
insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms, attempt, performance_origin_known)
values ('e7610000-0000-4000-8000-000000000004', 'e7620000-0000-4000-8000-000000000005', 'e7600000-0000-4000-8000-000000000001', 0, gen_random_uuid(), 1, 0, 0, 0, 1, true);
select public.k407_end_room('e7600000-0000-4000-8000-000000000001', 'e7610000-0000-4000-8000-000000000004');
do $$
begin
  if not exists (
    select 1 from public.performance_rounds
    where round_key = sha256(convert_to('e7620000-0000-4000-8000-000000000005:1', 'UTF8'))
      and observed_from_start and verified_at is not null and retried_at is null
  ) then raise exception 'Ending the room did not reconcile its session'; end if;
end $$;
