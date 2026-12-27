-- C3: the server owns a session: who takes part, which attempt of a round counts, when it is complete.
-- A session with a strip_draft was started by k407_start_session and follows the new rules.
-- A session without one comes from the old screens (removed in C11) and keeps the old behavior.

alter table public.sessions
  add column status text not null default 'running' check (status in ('running', 'done', 'cancelled')),
  add column mode text not null default 'per-person' check (mode in ('per-person', 'shared')),
  add column rounds integer check (rounds > 0),
  -- rooms.strip_draft at the moment the session started.
  add column strip_draft jsonb;
update public.sessions set status = 'done' where ended_at is not null;
create unique index sessions_one_running_key on public.sessions (room_id)
  where status = 'running' and strip_draft is not null;

-- Clients still insert sessions from the old screens, but may not choose the server-owned columns.
revoke insert, update on public.sessions from anon, authenticated;
grant insert (id, room_id, frame_id, started_at) on public.sessions to authenticated;

-- ---------------------------------------------------------------------------------------
-- Who takes part in a session. Fixed at the start; leaving the room later does not remove it.
-- ---------------------------------------------------------------------------------------
create table public.session_members (
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
create index session_members_user_idx on public.session_members (user_id);
insert into public.session_members (session_id, user_id)
  select s.id, m.user_id from public.sessions s
  join public.room_members m on m.room_id = s.room_id and m.kicked_at is null
  union
  select session_id, user_id from public.shots;

create function public.k407_session_add_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.session_members (session_id, user_id)
    select new.id, user_id from public.room_members
    where room_id = new.room_id and kicked_at is null;
  return null;
end $$;
create trigger k407_session_add_members after insert on public.sessions
for each row execute function public.k407_session_add_members();

-- Was: any current member of the room. Someone who joined later is not in the session.
create or replace function public.is_session_member(p_session_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.session_members m
    where m.session_id = p_session_id and m.user_id = p_user_id
  );
$$;

-- Uploading also needs to be in the room now, and the session must still be running.
create function public.can_upload_shot(p_session_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_session_member(p_session_id, p_user_id) and exists (
    select 1 from public.sessions s
    where s.id = p_session_id
      and public.is_room_member(s.room_id, p_user_id)
      and (s.strip_draft is null or s.status = 'running')
  );
$$;

alter table public.session_members enable row level security;
revoke insert, update, delete, truncate on public.session_members from anon, authenticated;
-- The subquery goes through sessions_select, so whoever sees the session sees who was in it.
create policy session_members_select on public.session_members
  for select to authenticated using (
    exists (select 1 from public.sessions s where s.id = session_id)
  );
alter policy sessions_select on public.sessions
  using (public.is_room_member(room_id) or public.is_session_member(id));

-- ---------------------------------------------------------------------------------------
-- Session status. ended_at and status always change together, whichever one the caller sets.
-- Callers that set status must set ended_at too: k407_session_ended listens to that column.
-- ---------------------------------------------------------------------------------------
create or replace function public.k407_session_end_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.ended_at is not null and new.ended_at is distinct from old.ended_at
     or old.status <> 'running' and new.status <> old.status then
    raise exception 'Session already ended' using errcode = '55000';
  end if;
  if new.ended_at is not null and new.status = 'running' then
    -- Ended before all shots arrived. Old-style sessions have no notion of "all shots".
    new.status := case when new.strip_draft is null then 'done' else 'cancelled' end;
  end if;
  if new.status <> 'running' and new.ended_at is null then
    raise exception 'Set ended_at together with status' using errcode = '55000';
  end if;
  return new;
end $$;
drop trigger k407_session_end_guard on public.sessions;
create trigger k407_session_end_guard before update of ended_at, status on public.sessions
for each row execute function public.k407_session_end_guard();

-- A cancelled session keeps no shots. The files are removed by the daily cleanup (C4).
create function public.k407_session_cancelled() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.shots where session_id = new.id;
  return null;
end $$;
create trigger k407_session_cancelled after update on public.sessions
for each row when (old.status = 'running' and new.status = 'cancelled')
execute function public.k407_session_cancelled();

-- ---------------------------------------------------------------------------------------
-- Room membership changes during a session
-- ---------------------------------------------------------------------------------------
-- Joining never disturbs a running round. Leaving (or kick, block, drop) cancels the session that
-- person takes part in; for an old-style session it only invalidates the pending START_SHOT.
create or replace function public.k407_member_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.kicked_at is not null then return null; end if;
  if tg_op = 'UPDATE' and new.kicked_at is null
     and new.room_id = old.room_id and new.user_id = old.user_id then
    return null;
  end if;
  perform 1 from public.rooms where id = old.room_id for update;
  if not found then return null; end if;
  update public.sessions s set status = 'cancelled', ended_at = clock_timestamp()
    where s.room_id = old.room_id and s.status = 'running' and s.strip_draft is not null
      and exists (select 1 from public.session_members m
                  where m.session_id = s.id and m.user_id = old.user_id);
  if not found and exists (
    select 1 from public.sessions s join public.session_members m on m.session_id = s.id
    where s.room_id = old.room_id and s.ended_at is null and m.user_id = old.user_id
  ) then
    perform public.k407_invalidate(old.room_id);
  end if;
  return null;
end $$;
drop trigger k407_member_changed on public.room_members;
create trigger k407_member_changed after update or delete on public.room_members
for each row execute function public.k407_member_changed();

-- Deleting an account may remove session_members before room_members, so that counts as leaving too.
create function public.k407_session_member_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.rooms where id = (select room_id from public.sessions where id = old.session_id)
    for update;
  update public.sessions set status = 'cancelled', ended_at = clock_timestamp()
    where id = old.session_id and status = 'running' and strip_draft is not null;
  return null;
end $$;
create trigger k407_session_member_removed after delete on public.session_members
for each row execute function public.k407_session_member_removed();

-- ---------------------------------------------------------------------------------------
-- Start a session
-- ---------------------------------------------------------------------------------------
-- Number of rounds the draft needs, or null when it does not fit the frame, mode and people:
-- every person must appear exactly once in every round.
create function public.k407_draft_rounds(p_draft jsonb, p_mode text, p_slots integer, p_members uuid[])
returns integer language plpgsql immutable set search_path = '' as $$
declare
  n integer := cardinality(p_members);
  v_rounds integer;
  v_layers integer;
  v_pairs integer;
begin
  if n is null or n = 0 or p_slots is null or p_slots < 1 then return null; end if;
  if p_mode = 'shared' then
    v_rounds := p_slots;
  elsif p_slots % n = 0 then
    v_rounds := p_slots / n;
  else
    return null;
  end if;
  if p_draft->>'mode' is distinct from p_mode
     or jsonb_array_length(p_draft->'slots') is distinct from p_slots then
    return null;
  end if;
  select count(*), count(distinct (shot->>'userId', shot->>'round'))
      filter (where (shot->>'userId')::uuid = any(p_members)
        and (shot->>'round')::integer between 1 and v_rounds)
    into v_layers, v_pairs
    from jsonb_array_elements(p_draft->'slots') slot,
         jsonb_array_elements(slot->'layers') layer,
         lateral (select layer->'shot') x(shot);
  if v_layers <> n * v_rounds or v_pairs <> n * v_rounds then return null; end if;
  return v_rounds;
exception when others then
  return null; -- the draft is free-form JSON; anything unreadable does not fit
end $$;

-- p_booth_version and p_members are what the host saw as READY; if either changed meanwhile the
-- answer is STALE and nobody is dragged into a booth they did not confirm.
-- Codes: OK, INVALID_REQUEST, NOT_FOUND, FORBIDDEN, CONFLICT, STALE, INVALID_DRAFT.
create function public.k407_start_session(
  p_actor uuid, p_room uuid, p_booth_version integer, p_members uuid[]
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms%rowtype;
  v_members uuid[];
  v_slots integer;
  v_rounds integer;
  v_session uuid;
  v_state jsonb;
begin
  if p_actor is null or p_room is null or p_booth_version is null or p_members is null then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  select * into v_room from public.rooms where id = p_room for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_room.host_id is distinct from p_actor or not public.is_room_member(p_room, p_actor) then
    return jsonb_build_object('code', 'FORBIDDEN');
  end if;
  if v_room.status <> 'open' or exists (
    select 1 from public.sessions
    where room_id = p_room and status = 'running' and strip_draft is not null
  ) then return jsonb_build_object('code', 'CONFLICT'); end if;

  select array_agg(user_id order by user_id) into v_members
    from public.room_members where room_id = p_room and kicked_at is null;
  if v_room.booth_version <> p_booth_version
     or v_members is distinct from (select array_agg(distinct x order by x) from unnest(p_members) x) then
    return jsonb_build_object('code', 'STALE');
  end if;

  select jsonb_array_length(manifest->'slots') into v_slots from public.assets
    where id = v_room.frame_id and kind = 'frame' and deleted_at is null;
  v_rounds := public.k407_draft_rounds(v_room.strip_draft, v_room.mode, v_slots, v_members);
  if v_rounds is null then return jsonb_build_object('code', 'INVALID_DRAFT'); end if;

  insert into public.sessions (room_id, frame_id, started_at, mode, rounds, strip_draft)
    values (p_room, v_room.frame_id, clock_timestamp(), v_room.mode, v_rounds, v_room.strip_draft)
    returning id into v_session;
  v_state := public.k407_select_shot_session(p_actor, p_room, v_session);
  return jsonb_build_object('code', 'OK', 'sessionId', v_session, 'rounds', v_rounds,
    'memberIds', to_jsonb(v_members), 'generation', v_state->'generation');
end $$;

-- ---------------------------------------------------------------------------------------
-- Attempts: a failed round can be taken again, up to 3 more times
-- ---------------------------------------------------------------------------------------
alter table public.k407_shot_events add column attempt integer not null default 1 check (attempt > 0);
alter table public.k407_shot_events drop constraint k407_shot_events_session_id_round_key;
alter table public.k407_shot_events add unique (session_id, round, attempt);
alter table public.shots add column attempt integer not null default 1 check (attempt > 0);
alter table public.shots drop constraint shots_session_id_round_user_id_key;
alter table public.shots add unique (session_id, round, attempt, user_id);

create function public.k407_round_complete(p_session uuid, p_round integer)
returns boolean language sql stable set search_path = '' as $$
  select (select count(*) from public.shots where session_id = p_session and round = p_round)
    >= (select count(*) from public.session_members where session_id = p_session);
$$;

-- What the routes send on. Old-style sessions keep the exact old fields, which the routes check.
create function public.k407_event_json(e public.k407_shot_events)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('code','OK','version',1,'eventId',e.id,'requestId',e.request_id,
      'roomId',e.room_id,'sessionId',e.session_id,'hostId',e.host_id,'generation',e.generation,
      'round',e.round,'delayMs',e.delay_ms,'issuedAt',e.issued_ms,'expiresAt',e.expires_ms)
    || case when exists (
        select 1 from public.sessions s where s.id = e.session_id and s.strip_draft is not null
      ) then jsonb_build_object('attempt', e.attempt) else '{}'::jsonb end;
$$;

-- Same as 20261127130013, plus: rounds of a new-style session go in order, and a reissue of an
-- event nobody picked up keeps its attempt number (it does not count as a failure).
create or replace function public.k407_issue_start_shot(p_actor uuid, p_room uuid, p_session uuid, p_request uuid, p_round integer, p_delay_ms integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms%rowtype; s public.k407_shot_state%rowtype; e public.k407_shot_events%rowtype;
  ses public.sessions%rowtype; ms bigint; reason text; v_attempt integer := 1;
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
    delete from public.k407_shot_events where id=e.id;
  end if;
  insert into public.k407_shot_events(room_id,session_id,host_id,generation,request_id,round,delay_ms,issued_ms,expires_ms,attempt)
    values(p_room,p_session,p_actor,s.generation,p_request,p_round,p_delay_ms,ms,ms+30000,v_attempt) returning * into e;
  return public.k407_event_json(e);
end $$;

-- The host takes a failed round again: everyone's shot of that round is replaced.
-- Same result as k407_issue_start_shot, or CANCELLED when the round failed for the 4th time.
create function public.k407_retry_start_shot(p_actor uuid, p_room uuid, p_session uuid, p_request uuid, p_round integer, p_delay_ms integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.rooms%rowtype; s public.k407_shot_state%rowtype; e public.k407_shot_events%rowtype; ms bigint;
begin
  if p_actor is null or p_room is null or p_session is null or p_request is null or p_round is null or p_delay_ms is null or p_delay_ms not between 0 and 60000 then
    return jsonb_build_object('code','INVALID_REQUEST');
  end if;
  select * into r from public.rooms where id=p_room for update;
  if not found then return jsonb_build_object('code','NOT_FOUND'); end if;
  if r.host_id is distinct from p_actor or not public.is_room_member(p_room, p_actor) then return jsonb_build_object('code','FORBIDDEN'); end if;
  if exists (select 1 from public.k407_shot_events where room_id=p_room and request_id=p_request) then
    return public.k407_issue_start_shot(p_actor, p_room, p_session, p_request, p_round, p_delay_ms);
  end if;
  select * into s from public.k407_shot_state where room_id=p_room for update;
  if not found or s.session_id is distinct from p_session or r.status <> 'open' or not exists (
    select 1 from public.sessions where id=p_session and status='running' and strip_draft is not null
  ) then return jsonb_build_object('code','CONFLICT'); end if;
  select * into e from public.k407_shot_events where session_id=p_session and round=p_round order by attempt desc limit 1;
  if not found or public.k407_round_complete(p_session, p_round) then return jsonb_build_object('code','CONFLICT'); end if;
  ms := floor(extract(epoch from clock_timestamp())*1000)::bigint;
  -- Still counting down: nothing has failed yet.
  if e.generation = s.generation and ms < e.issued_ms + e.delay_ms then return jsonb_build_object('code','CONFLICT'); end if;
  if e.attempt >= 4 then
    update public.sessions set status='cancelled', ended_at=clock_timestamp() where id=p_session;
    return jsonb_build_object('code','CANCELLED','sessionId',p_session);
  end if;
  delete from public.shots where session_id=p_session and round=p_round;
  insert into public.k407_shot_events(room_id,session_id,host_id,generation,request_id,round,delay_ms,issued_ms,expires_ms,attempt)
    values(p_room,p_session,p_actor,s.generation,p_request,p_round,p_delay_ms,ms,ms+30000,e.attempt+1) returning * into e;
  return public.k407_event_json(e);
end $$;

-- Same as 20261127134252, plus: only people in the session, and only the newest attempt of a round.
create or replace function public.k407_claim_start_shot_v2(p_actor uuid, p_room uuid, p_event uuid, p_claim_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.rooms%rowtype; s public.k407_shot_state%rowtype; e public.k407_shot_events%rowtype; previous_request uuid;
begin
  if p_actor is null or p_room is null or p_event is null or p_claim_request is null then return jsonb_build_object('code','INVALID_REQUEST'); end if;
  select * into r from public.rooms where id=p_room for update;
  if not found then return jsonb_build_object('code','NOT_FOUND'); end if;
  select * into s from public.k407_shot_state where room_id=p_room for update;
  if not found then return jsonb_build_object('code','STALE'); end if;
  select * into e from public.k407_shot_events where id=p_event and room_id=p_room;
  if not found then return jsonb_build_object('code','NOT_FOUND'); end if;
  if r.status <> 'open' or r.host_id is distinct from e.host_id or s.generation <> e.generation or s.session_id is distinct from e.session_id
     or not exists (select 1 from public.sessions where id=e.session_id and room_id=p_room and started_at is not null)
     or not exists (select 1 from public.room_members where room_id=p_room and user_id=e.host_id and kicked_at is null)
     or exists (select 1 from public.k407_shot_events newer where newer.session_id=e.session_id and newer.round=e.round and newer.attempt>e.attempt) then return jsonb_build_object('code','STALE'); end if;
  if not public.is_room_member(p_room, p_actor) or not public.is_session_member(e.session_id, p_actor) then return jsonb_build_object('code','FORBIDDEN'); end if;
  if e.expires_ms <= floor(extract(epoch from clock_timestamp())*1000)::bigint then return jsonb_build_object('code','EXPIRED'); end if;
  insert into public.k407_shot_claims(event_id,user_id,claim_request_id) values(p_event,p_actor,p_claim_request) on conflict do nothing;
  if not found then
    select claim_request_id into previous_request from public.k407_shot_claims where event_id=p_event and user_id=p_actor;
    if previous_request is distinct from p_claim_request then return jsonb_build_object('code','REPLAY'); end if;
  end if;
  return public.k407_event_json(e);
end $$;

-- A claim without a request id can never be repeated; a fresh id gives exactly that.
create or replace function public.k407_claim_start_shot(p_actor uuid, p_room uuid, p_event uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select public.k407_claim_start_shot_v2(p_actor, p_room, p_event, gen_random_uuid());
$$;

-- ---------------------------------------------------------------------------------------
-- Shots arrive; the last one completes the session
-- ---------------------------------------------------------------------------------------
-- Locks the room first, like every other function here, so it cannot deadlock with a retry or a
-- member leaving, and so two last shots arriving together see each other.
create function public.k407_shot_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_room uuid;
  v_session public.sessions%rowtype;
begin
  select room_id into v_room from public.sessions where id = new.session_id and strip_draft is not null;
  if not found then return new; end if;
  perform 1 from public.rooms where id = v_room for update;
  select * into v_session from public.sessions where id = new.session_id;
  if v_session.status is distinct from 'running'
     or not public.is_session_member(new.session_id, new.user_id)
     or new.attempt is distinct from (
       select max(attempt) from public.k407_shot_events
       where session_id = new.session_id and round = new.round
     ) then
    raise exception 'Shot does not belong to the current attempt' using errcode = '55000';
  end if;
  return new;
end $$;
create trigger k407_shot_guard before insert on public.shots
for each row execute function public.k407_shot_guard();

-- The strip is the draft with a shotId added to every shot, so it can still be drawn after an
-- account is deleted and shots.user_id is gone.
create function public.k407_shot_added() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions%rowtype;
  v_canvas jsonb;
  v_strip uuid;
begin
  select * into v_session from public.sessions
    where id = new.session_id and strip_draft is not null and status = 'running';
  if not found or (select count(*) from public.shots where session_id = new.session_id)
      < v_session.rounds * (select count(*) from public.session_members where session_id = new.session_id) then
    return null;
  end if;

  select jsonb_set(v_session.strip_draft, '{slots}', jsonb_agg(
      jsonb_set(slot, '{layers}', (
        select jsonb_agg(jsonb_set(layer, '{shot,shotId}', to_jsonb(sh.id)) order by l.n)
        from jsonb_array_elements(slot->'layers') with ordinality l(layer, n)
        join public.shots sh on sh.session_id = new.session_id
          and sh.user_id = (layer->'shot'->>'userId')::uuid
          and sh.round = (layer->'shot'->>'round')::integer
      )) order by sl.n))
    into v_canvas
    from jsonb_array_elements(v_session.strip_draft->'slots') with ordinality sl(slot, n);

  insert into public.strips (session_id, kind, created_by, canvas_json)
    select new.session_id, 'shared', r.host_id, v_canvas from public.rooms r where r.id = v_session.room_id
    returning id into v_strip;
  insert into public.strip_shots (strip_id, shot_id)
    select v_strip, id from public.shots where session_id = new.session_id;
  insert into public.strip_owners (strip_id, user_id)
    select v_strip, user_id from public.session_members where session_id = new.session_id;
  update public.sessions set status = 'done', ended_at = clock_timestamp() where id = new.session_id;
  return null;
end $$;
create trigger k407_shot_added after insert on public.shots
for each row execute function public.k407_shot_added();

-- The path is fixed, otherwise a row could point at somebody else's file.
-- First attempt: {round} or {round}-1; later ones: {round}-{attempt}.
alter policy shots_insert on public.shots with check (
  user_id = auth.uid()
  and public.can_upload_shot(session_id)
  and (
    storage_path = format('sessions/%s/%s-%s/%s.jpg', session_id, round, attempt, user_id)
    or (attempt = 1 and storage_path = format('sessions/%s/%s/%s.jpg', session_id, round, user_id))
  )
);
alter policy media_insert on storage.objects with check (
  bucket_id = 'media'
  and case (storage.foldername(name))[1]
    when 'sessions' then
      split_part(storage.filename(name), '.', 1) = auth.uid()::text
      and public.can_upload_shot(public.try_uuid((storage.foldername(name))[2]))
    when 'strips' then exists (
      select 1 from public.strips s
      where s.id = public.try_uuid(split_part(storage.filename(name), '.', 1))
        and public.is_session_member(s.session_id)
    )
    when 'assets' then public.try_uuid((storage.foldername(name))[2]) = auth.uid()
    else false
  end
);

revoke all on function
  public.k407_session_add_members(), public.k407_session_cancelled(), public.k407_shot_guard(),
  public.k407_shot_added(), public.k407_session_member_removed(),
  public.k407_draft_rounds(jsonb,text,integer,uuid[]),
  public.k407_round_complete(uuid,integer), public.k407_event_json(public.k407_shot_events),
  public.k407_start_session(uuid,uuid,integer,uuid[]),
  public.k407_retry_start_shot(uuid,uuid,uuid,uuid,integer,integer)
  from public, anon, authenticated, service_role;
grant execute on function
  public.k407_start_session(uuid,uuid,integer,uuid[]),
  public.k407_retry_start_shot(uuid,uuid,uuid,uuid,integer,integer)
  to service_role;
