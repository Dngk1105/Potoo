-- C2: booth state on rooms, display names, 4-person limit, kick vs block, PIN guessing limit.

alter table public.rooms
  add column name text not null default '' check (char_length(name) <= 60),
  add column mode text not null default 'per-person' check (mode in ('per-person', 'shared')),
  -- StripDoc being prepared in the lobby (modules/strip/logic/types.ts); null until the host saves one.
  add column strip_draft jsonb check (strip_draft is null or strip_draft ? 'version'),
  -- Grows when the frame or mode changes; a READY that carries an older number no longer counts.
  add column booth_version integer not null default 0;

alter table public.room_members
  add column display_name text not null default '' check (char_length(display_name) <= 40);

-- Wrong PINs per user. Only server functions touch it.
create table public.k405_pin_failures (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default clock_timestamp()
);
create index k405_pin_failures_user_idx on public.k405_pin_failures (user_id, created_at);
alter table public.k405_pin_failures enable row level security;
revoke all on public.k405_pin_failures from public, anon, authenticated;
grant select, insert, delete on public.k405_pin_failures to service_role;

-- New optional parameters need a drop: a second overload would make 2-argument calls ambiguous.
drop function public.k405_create_room(uuid, text);
create function public.k405_create_room(
  p_actor uuid, p_pin text, p_name text default '', p_display_name text default ''
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_room_id uuid;
begin
  if p_actor is null or p_pin is null or p_pin !~ '^[0-9]{6}$'
     or p_name is null or char_length(btrim(p_name)) > 60
     or p_display_name is null or char_length(btrim(p_display_name)) > 40 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  insert into public.rooms (host_id, pin, name)
    values (p_actor, p_pin, btrim(p_name)) returning id into v_room_id;
  insert into public.room_members (room_id, user_id, display_name)
    values (v_room_id, p_actor, btrim(p_display_name));
  return v_room_id;
end $$;

-- Codes: NOT_FOUND, CONFLICT (not open), FORBIDDEN (blocked), ROOM_FULL, RATE_LIMITED.
drop function public.k405_join_room(uuid, uuid, text);
create function public.k405_join_room(
  p_actor uuid, p_room_id uuid, p_pin text, p_display_name text default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_room public.rooms%rowtype;
  v_blocked timestamptz;
begin
  if p_actor is null or ((p_room_id is null) = (p_pin is null))
     or (p_pin is not null and p_pin !~ '^[0-9]{6}$')
     or char_length(btrim(p_display_name)) > 40 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;

  if p_pin is not null then
    -- Serialize one user's attempts, so parallel guesses cannot all pass the count below.
    perform pg_advisory_xact_lock(hashtextextended('k405_pin:' || p_actor::text, 0));
    delete from public.k405_pin_failures
      where user_id = p_actor and created_at <= clock_timestamp() - interval '1 minute';
    if (select count(*) from public.k405_pin_failures where user_id = p_actor) >= 10 then
      return jsonb_build_object('code', 'RATE_LIMITED');
    end if;
  end if;

  select * into v_room from public.rooms
    where (p_room_id is not null and id = p_room_id)
       or (p_pin is not null and pin = p_pin and status <> 'ended')
    for update;
  if not found then
    if p_pin is not null then
      insert into public.k405_pin_failures (user_id) values (p_actor);
    end if;
    return jsonb_build_object('code', 'NOT_FOUND');
  end if;
  if v_room.status <> 'open' then return jsonb_build_object('code', 'CONFLICT'); end if;

  select kicked_at into v_blocked from public.room_members
    where room_id = v_room.id and user_id = p_actor for update;
  if found then
    if v_blocked is not null then return jsonb_build_object('code', 'FORBIDDEN'); end if;
    if p_display_name is not null then
      update public.room_members set display_name = btrim(p_display_name)
        where room_id = v_room.id and user_id = p_actor
          and display_name is distinct from btrim(p_display_name);
    end if;
  else
    -- The room row lock above makes count-then-insert safe against a concurrent join.
    if (select count(*) from public.room_members
        where room_id = v_room.id and kicked_at is null) >= 4 then
      return jsonb_build_object('code', 'ROOM_FULL');
    end if;
    insert into public.room_members (room_id, user_id, display_name)
      values (v_room.id, p_actor, coalesce(btrim(p_display_name), ''));
  end if;
  return jsonb_build_object('roomId', v_room.id);
end $$;

-- Kick removes the membership: the person may join again. A block (tombstone) is kept as is.
-- Kicking someone already gone still succeeds, so the caller can retry the LiveKit disconnect.
create or replace function public.k405_kick(p_actor uuid, p_room_id uuid, p_target uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_room public.rooms%rowtype;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_room.host_id is distinct from p_actor or not exists (
    select 1 from public.room_members where room_id = p_room_id
      and user_id = p_actor and kicked_at is null
  ) then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  if v_room.status = 'ended' or p_target is null or p_target = p_actor then
    return jsonb_build_object('code', 'CONFLICT');
  end if;
  delete from public.room_members
    where room_id = p_room_id and user_id = p_target and kicked_at is null;
  return jsonb_build_object('userId', p_target, 'kicked', true);
end $$;

-- Block is the previous kick: kicked_at stays as a tombstone and joining again is FORBIDDEN.
create function public.k405_block(p_actor uuid, p_room_id uuid, p_target uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_room public.rooms%rowtype;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_room.host_id is distinct from p_actor or not exists (
    select 1 from public.room_members where room_id = p_room_id
      and user_id = p_actor and kicked_at is null
  ) then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  if v_room.status = 'ended' or p_target is null or p_target = p_actor then
    return jsonb_build_object('code', 'CONFLICT');
  end if;
  update public.room_members set kicked_at = coalesce(kicked_at, now()), slot_index = null
    where room_id = p_room_id and user_id = p_target;
  if not found then return jsonb_build_object('code', 'CONFLICT'); end if;
  return jsonb_build_object('userId', p_target, 'blocked', true);
end $$;

-- The server calls this once someone has been disconnected for 20 seconds (closed tab, lost network).
-- Unlike k405_leave_room it also handles the host: the earliest member takes over, or the room ends.
create function public.k405_drop_member(p_room_id uuid, p_user uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_room public.rooms%rowtype;
  v_next uuid;
begin
  if p_room_id is null or p_user is null then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  delete from public.room_members
    where room_id = p_room_id and user_id = p_user and kicked_at is null;
  if v_room.status <> 'ended' and v_room.host_id = p_user then
    select user_id into v_next from public.room_members
      where room_id = p_room_id and kicked_at is null
      order by created_at, user_id limit 1;
    if v_next is null then
      perform public.k407_end_room(null, p_room_id);
      return jsonb_build_object('code', 'OK', 'hostId', null, 'ended', true);
    end if;
    update public.rooms set host_id = v_next where id = p_room_id;
    v_room.host_id := v_next;
  end if;
  return jsonb_build_object('code', 'OK', 'hostId', v_room.host_id,
    'ended', v_room.status = 'ended');
end $$;

-- Adds name, mode and stripDraft. `settings` is still replaced as a whole, never merged.
create or replace function public.k405_patch_room(p_actor uuid, p_room_id uuid, p_patch jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_room public.rooms%rowtype;
  v_frame uuid;
  v_mode text;
  v_booth_changed boolean;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_room.host_id is distinct from p_actor or not exists (
    select 1 from public.room_members where room_id = p_room_id
      and user_id = p_actor and kicked_at is null
  ) then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  if v_room.status not in ('open', 'locked') then
    return jsonb_build_object('code', 'CONFLICT');
  end if;
  if jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb
     or (p_patch - 'locked' - 'frameId' - 'settings' - 'name' - 'mode' - 'stripDraft') <> '{}'::jsonb
     or (p_patch ? 'locked' and jsonb_typeof(p_patch->'locked') <> 'boolean')
     or (p_patch ? 'settings' and (
       jsonb_typeof(p_patch->'settings') <> 'object'
       or octet_length((p_patch->'settings')::text) > 32768
     ))
     or (p_patch ? 'frameId' and jsonb_typeof(p_patch->'frameId') not in ('string', 'null'))
     or (p_patch ? 'name' and (
       jsonb_typeof(p_patch->'name') <> 'string'
       or char_length(btrim(p_patch->>'name')) > 60
     ))
     or (p_patch ? 'mode' and p_patch->'mode' not in ('"per-person"'::jsonb, '"shared"'::jsonb))
     or (p_patch ? 'stripDraft' and p_patch->'stripDraft' <> 'null'::jsonb and (
       jsonb_typeof(p_patch->'stripDraft') <> 'object'
       or not (p_patch->'stripDraft' ? 'version')
       or octet_length((p_patch->'stripDraft')::text) > 65536
     )) then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  v_frame := v_room.frame_id;
  if p_patch ? 'frameId' then
    begin
      v_frame := (p_patch->>'frameId')::uuid;
    exception when invalid_text_representation then
      return jsonb_build_object('code', 'INVALID_REQUEST');
    end;
    if v_frame is not null and not exists (
      select 1 from public.assets where id = v_frame and kind = 'frame'
        and deleted_at is null and (visibility = 'public' or owner_id = p_actor)
    ) then return jsonb_build_object('code', 'CONFLICT'); end if;
    if v_frame is distinct from v_room.frame_id then
      update public.room_members set slot_index = null where room_id = p_room_id;
    end if;
  end if;
  v_mode := coalesce(p_patch->>'mode', v_room.mode);
  v_booth_changed := v_frame is distinct from v_room.frame_id or v_mode <> v_room.mode;
  update public.rooms set
    status = case when p_patch ? 'locked' then
      case when (p_patch->>'locked')::boolean then 'locked' else 'open' end
      else status end,
    frame_id = v_frame,
    mode = v_mode,
    name = case when p_patch ? 'name' then btrim(p_patch->>'name') else name end,
    booth_version = booth_version + v_booth_changed::integer,
    -- A draft made for another frame or mode is useless, so it goes unless a new one comes along.
    strip_draft = case
      when p_patch ? 'stripDraft' then nullif(p_patch->'stripDraft', 'null'::jsonb)
      when v_booth_changed then null
      else strip_draft end,
    settings = case when p_patch ? 'settings' then p_patch->'settings' else settings end
    where id = p_room_id returning * into v_room;
  return jsonb_build_object('roomId', v_room.id, 'status', v_room.status,
    'frameId', v_room.frame_id, 'settings', v_room.settings,
    'name', v_room.name, 'mode', v_room.mode, 'boothVersion', v_room.booth_version,
    'stripDraft', v_room.strip_draft);
end $$;

revoke all on function public.k405_create_room(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.k405_join_room(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.k405_block(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.k405_drop_member(uuid, uuid) from public, anon, authenticated;
grant execute on function public.k405_create_room(uuid, text, text, text) to service_role;
grant execute on function public.k405_join_room(uuid, uuid, text, text) to service_role;
grant execute on function public.k405_block(uuid, uuid, uuid) to service_role;
grant execute on function public.k405_drop_member(uuid, uuid) to service_role;
