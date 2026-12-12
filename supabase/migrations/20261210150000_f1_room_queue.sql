-- F1: when the system is full, people wait in line to create a room. Joining is never queued.

create table public.room_queue (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default clock_timestamp(),
  -- Whoever stops asking loses their place.
  seen_at timestamptz not null default clock_timestamp()
);
create index room_queue_joined_idx on public.room_queue (joined_at, user_id);
-- Server only.
alter table public.room_queue enable row level security;
revoke all on public.room_queue from anon, authenticated;
grant select, insert, update, delete on public.room_queue to service_role;

-- Creates a room when there is a free place and nobody is ahead; otherwise keeps the caller's place.
-- Each waiting person asks again every few seconds; a minute of silence drops them.
-- p_live: rooms LiveKit has open. Rooms that are in neither LiveKit nor younger than five minutes
-- are abandoned and hold no place. Null when unknown: then every open room counts.
-- Codes: OK with roomId, QUEUED with position (from 1).
create function public.k405_queue_room(
  p_actor uuid, p_pin text, p_capacity integer, p_live uuid[],
  p_name text default '', p_settings jsonb default '{}'
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_now timestamptz := clock_timestamp();
  v_used integer;
  v_ahead integer;
begin
  if p_actor is null or p_capacity is null or p_capacity < 0 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  -- One at a time, or two people could take the last place.
  perform pg_advisory_xact_lock(hashtext('k405_queue_room'));
  delete from public.room_queue where seen_at < v_now - interval '1 minute';
  insert into public.room_queue (user_id, joined_at, seen_at) values (p_actor, v_now, v_now)
    on conflict (user_id) do update set seen_at = v_now;
  select count(*) into v_used from public.rooms
    where status <> 'ended'
      and (p_live is null or id = any (p_live) or created_at > v_now - interval '5 minutes');
  select count(*) into v_ahead from public.room_queue q, public.room_queue me
    where me.user_id = p_actor and (q.joined_at, q.user_id) < (me.joined_at, me.user_id);
  if v_ahead >= p_capacity - v_used then
    return jsonb_build_object('code', 'QUEUED', 'position', v_ahead + 1);
  end if;
  delete from public.room_queue where user_id = p_actor;
  return jsonb_build_object('code', 'OK', 'roomId',
    public.k405_create_room(p_actor, p_pin, p_name, '', p_settings));
end $$;
revoke all on function public.k405_queue_room(uuid, text, integer, uuid[], text, jsonb)
  from public, anon, authenticated;
grant execute on function public.k405_queue_room(uuid, text, integer, uuid[], text, jsonb)
  to service_role;
