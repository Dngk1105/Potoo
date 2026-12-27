-- C6: room settings at creation, asking to join, looking a room up before joining, system frames.

-- ---------------------------------------------------------------------------------------
-- People waiting for the host, when rooms.settings.approveJoins is true. They are not members yet,
-- so every rule about members (seats, reading the room, LiveKit token, sessions) ignores them.
-- ---------------------------------------------------------------------------------------
create table public.room_requests (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  -- Refreshed while the person keeps the waiting screen open.
  seen_at timestamptz not null default clock_timestamp(),
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index room_requests_user_idx on public.room_requests (user_id);
alter table public.room_requests enable row level security;
revoke insert, update, delete, truncate on public.room_requests from anon, authenticated;
-- Whoever closed the waiting screen disappears from the host's list by themselves.
create policy room_requests_select on public.room_requests
  for select to authenticated using (
    public.is_room_host(room_id) and seen_at > clock_timestamp() - interval '15 seconds'
  );

-- ---------------------------------------------------------------------------------------
-- Finding and joining a room
-- ---------------------------------------------------------------------------------------
drop function public.k405_create_room(uuid, text, text, text);
create function public.k405_create_room(
  p_actor uuid, p_pin text, p_name text default '', p_display_name text default '',
  p_settings jsonb default '{}'
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_room_id uuid;
begin
  if p_actor is null or p_pin is null or p_pin !~ '^[0-9]{6}$'
     or p_name is null or char_length(btrim(p_name)) > 60
     or p_display_name is null or char_length(btrim(p_display_name)) > 40
     or p_settings is null or jsonb_typeof(p_settings) <> 'object'
     or octet_length(p_settings::text) > 32768 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  insert into public.rooms (host_id, pin, name, settings)
    values (p_actor, p_pin, btrim(p_name), p_settings) returning id into v_room_id;
  insert into public.room_members (room_id, user_id, display_name)
    values (v_room_id, p_actor, btrim(p_display_name));
  return v_room_id;
end $$;

-- By link (id) or by PIN, counting wrong PINs. Codes: OK with roomId, NOT_FOUND, RATE_LIMITED.
-- A PIN only finds rooms that have not ended; a link also finds ended ones.
create function public.k405_find_room(p_actor uuid, p_room_id uuid, p_pin text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_room_id uuid;
begin
  if p_actor is null or ((p_room_id is null) = (p_pin is null))
     or (p_pin is not null and p_pin !~ '^[0-9]{6}$') then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  if p_pin is null then
    select id into v_room_id from public.rooms where id = p_room_id;
  else
    -- Serialize one user's attempts, so parallel guesses cannot all pass the count below.
    perform pg_advisory_xact_lock(hashtextextended('k405_pin:' || p_actor::text, 0));
    delete from public.k405_pin_failures
      where user_id = p_actor and created_at <= clock_timestamp() - interval '1 minute';
    if (select count(*) from public.k405_pin_failures where user_id = p_actor) >= 10 then
      return jsonb_build_object('code', 'RATE_LIMITED');
    end if;
    select id into v_room_id from public.rooms where pin = p_pin and status <> 'ended';
    if not found then
      insert into public.k405_pin_failures (user_id) values (p_actor);
    end if;
  end if;
  if v_room_id is null then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  return jsonb_build_object('code', 'OK', 'roomId', v_room_id);
end $$;

-- What someone may know before joining, for the screen where they check name, camera and mic.
-- It also keeps their request to join alive. membership: none, pending, member or blocked.
create function public.k405_peek_room(p_actor uuid, p_room_id uuid, p_pin text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_found jsonb;
  v_room public.rooms%rowtype;
  v_member public.room_members%rowtype;
  v_request public.room_requests%rowtype;
  v_membership text := 'none';
begin
  v_found := public.k405_find_room(p_actor, p_room_id, p_pin);
  if v_found->>'code' <> 'OK' then return v_found; end if;
  select * into v_room from public.rooms where id = (v_found->>'roomId')::uuid;
  select * into v_member from public.room_members where room_id = v_room.id and user_id = p_actor;
  if found then
    v_membership := case when v_member.kicked_at is null then 'member' else 'blocked' end;
  else
    update public.room_requests set seen_at = clock_timestamp()
      where room_id = v_room.id and user_id = p_actor returning * into v_request;
    if found then v_membership := 'pending'; end if;
  end if;
  return jsonb_build_object('code', 'OK', 'roomId', v_room.id, 'name', v_room.name,
    'status', v_room.status, 'membership', v_membership,
    'hostName', (select coalesce(nullif(m.display_name, ''), nullif(p.display_name, ''), p.username)
      from public.profiles p
      left join public.room_members m on m.user_id = p.id and m.room_id = v_room.id
      where p.id = v_room.host_id),
    'isFull', v_membership not in ('member') and (select count(*) from public.room_members
      where room_id = v_room.id and kicked_at is null) >= 4,
    'displayName', coalesce(nullif(v_member.display_name, ''), nullif(v_request.display_name, ''),
      (select left(coalesce(nullif(display_name, ''), username), 40)
       from public.profiles where id = p_actor)));
end $$;

-- Same as 20261210090000, plus: PENDING (with roomId) when the host has to let the person in.
create or replace function public.k405_join_room(
  p_actor uuid, p_room_id uuid, p_pin text, p_display_name text default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_found jsonb;
  v_room public.rooms%rowtype;
  v_blocked timestamptz;
  v_name text := btrim(p_display_name);
begin
  if char_length(v_name) > 40 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  v_found := public.k405_find_room(p_actor, p_room_id, p_pin);
  if v_found->>'code' <> 'OK' then return v_found; end if;
  select * into v_room from public.rooms where id = (v_found->>'roomId')::uuid for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_room.status <> 'open' then return jsonb_build_object('code', 'CONFLICT'); end if;

  select kicked_at into v_blocked from public.room_members
    where room_id = v_room.id and user_id = p_actor for update;
  if found then
    if v_blocked is not null then return jsonb_build_object('code', 'FORBIDDEN'); end if;
    if v_name is not null then
      update public.room_members set display_name = v_name
        where room_id = v_room.id and user_id = p_actor and display_name <> v_name;
    end if;
    return jsonb_build_object('roomId', v_room.id);
  end if;

  -- The room row lock above makes count-then-insert safe against a concurrent join.
  if (select count(*) from public.room_members
      where room_id = v_room.id and kicked_at is null) >= 4 then
    return jsonb_build_object('code', 'ROOM_FULL');
  end if;
  if v_room.settings->'approveJoins' = 'true'::jsonb and v_room.host_id is distinct from p_actor then
    insert into public.room_requests (room_id, user_id, display_name)
      values (v_room.id, p_actor, coalesce(v_name, ''))
      on conflict (room_id, user_id) do update
        set display_name = excluded.display_name, seen_at = clock_timestamp();
    return jsonb_build_object('code', 'PENDING', 'roomId', v_room.id);
  end if;
  insert into public.room_members (room_id, user_id, display_name)
    values (v_room.id, p_actor, coalesce(v_name, ''));
  delete from public.room_requests where room_id = v_room.id and user_id = p_actor;
  return jsonb_build_object('roomId', v_room.id);
end $$;

-- The host lets someone in or turns them away. Codes: OK, NOT_FOUND, FORBIDDEN, CONFLICT, ROOM_FULL.
create function public.k405_answer_request(
  p_actor uuid, p_room_id uuid, p_target uuid, p_admit boolean
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_room public.rooms%rowtype;
  v_name text;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found or p_target is null or p_admit is null then
    return jsonb_build_object('code', 'NOT_FOUND');
  end if;
  if v_room.host_id is distinct from p_actor or not public.is_room_member(p_room_id, p_actor) then
    return jsonb_build_object('code', 'FORBIDDEN');
  end if;
  if v_room.status = 'ended' then return jsonb_build_object('code', 'CONFLICT'); end if;
  if p_admit and (select count(*) from public.room_members
      where room_id = p_room_id and kicked_at is null) >= 4 then
    return jsonb_build_object('code', 'ROOM_FULL');
  end if;
  delete from public.room_requests where room_id = p_room_id and user_id = p_target
    returning display_name into v_name;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if p_admit then
    insert into public.room_members (room_id, user_id, display_name)
      values (p_room_id, p_target, v_name) on conflict do nothing;
  end if;
  return jsonb_build_object('code', 'OK');
end $$;

revoke all on function
  public.k405_create_room(uuid, text, text, text, jsonb), public.k405_find_room(uuid, uuid, text),
  public.k405_peek_room(uuid, uuid, text), public.k405_answer_request(uuid, uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function
  public.k405_create_room(uuid, text, text, text, jsonb), public.k405_find_room(uuid, uuid, text),
  public.k405_peek_room(uuid, uuid, text), public.k405_answer_request(uuid, uuid, uuid, boolean)
  to service_role;

-- ---------------------------------------------------------------------------------------
-- rooms.settings.maxSessions
-- ---------------------------------------------------------------------------------------
-- Same as 20261210100000, plus the code SESSION_LIMIT.
create or replace function public.k407_start_session(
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

  -- Only finished sessions count: a cancelled one left no strip.
  if jsonb_typeof(v_room.settings->'maxSessions') = 'number' and (
    select count(*) from public.sessions
    where room_id = p_room and status = 'done' and strip_draft is not null
  ) >= (v_room.settings->>'maxSessions')::numeric then
    return jsonb_build_object('code', 'SESSION_LIMIT');
  end if;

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
-- System frames, so that every environment has something to choose. An empty overlay means none.
-- ---------------------------------------------------------------------------------------
insert into public.assets (id, owner_id, kind, name, storage_path, visibility, manifest) values
  ('f4a30000-0000-4000-8000-000000000001', null, 'frame', '2 ảnh', '', 'public',
   '{"version":1,"width":900,"height":1400,"overlay":"","slots":[{"x":64,"y":80,"width":772,"height":540,"radius":16},{"x":64,"y":664,"width":772,"height":540,"radius":16}]}'),
  ('f4a30000-0000-4000-8000-000000000002', null, 'frame', '3 ảnh', '', 'public',
   '{"version":1,"width":600,"height":1440,"overlay":"","slots":[{"x":48,"y":64,"width":504,"height":380,"radius":16},{"x":48,"y":476,"width":504,"height":380,"radius":16},{"x":48,"y":888,"width":504,"height":380,"radius":16}]}'),
  ('f4a30000-0000-4000-8000-000000000003', null, 'frame', '4 ảnh', '', 'public',
   '{"version":1,"width":1200,"height":1500,"overlay":"","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":16},{"x":624,"y":96,"width":504,"height":560,"radius":16},{"x":72,"y":704,"width":504,"height":560,"radius":16},{"x":624,"y":704,"width":504,"height":560,"radius":16}]}'),
  ('f4a30000-0000-4000-8000-000000000004', null, 'frame', '6 ảnh', '', 'public',
   '{"version":1,"width":1200,"height":1800,"overlay":"","slots":[{"x":72,"y":72,"width":504,"height":480,"radius":16},{"x":624,"y":72,"width":504,"height":480,"radius":16},{"x":72,"y":588,"width":504,"height":480,"radius":16},{"x":624,"y":588,"width":504,"height":480,"radius":16},{"x":72,"y":1104,"width":504,"height":480,"radius":16},{"x":624,"y":1104,"width":504,"height":480,"radius":16}]}'),
  ('f4a30000-0000-4000-8000-000000000005', null, 'frame', '8 ảnh', '', 'public',
   '{"version":1,"width":1200,"height":2100,"overlay":"","slots":[{"x":72,"y":64,"width":504,"height":440,"radius":14},{"x":624,"y":64,"width":504,"height":440,"radius":14},{"x":72,"y":536,"width":504,"height":440,"radius":14},{"x":624,"y":536,"width":504,"height":440,"radius":14},{"x":72,"y":1008,"width":504,"height":440,"radius":14},{"x":624,"y":1008,"width":504,"height":440,"radius":14},{"x":72,"y":1480,"width":504,"height":440,"radius":14},{"x":624,"y":1480,"width":504,"height":440,"radius":14}]}')
on conflict (id) do nothing;
