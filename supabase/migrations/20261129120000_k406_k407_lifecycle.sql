-- K4-06: shared strip owners come from the shots it uses (strip_shots), not from client input.
-- K4-07: session and room lifecycle (sessions.ended_at, end room/session) and START_SHOT cleanup.

create table public.strip_shots (
  strip_id uuid not null references public.strips (id) on delete cascade,
  shot_id uuid not null references public.shots (id) on delete cascade,
  primary key (strip_id, shot_id)
);
create index strip_shots_shot_idx on public.strip_shots (shot_id);
alter table public.strip_shots enable row level security;
create policy strip_shots_select on public.strip_shots
  for select to authenticated using (public.can_view_strip(strip_id));
revoke insert, update, delete on public.strip_shots from anon, authenticated;

alter table public.sessions add column ended_at timestamptz;
create index sessions_ended_idx on public.sessions (ended_at) where ended_at is not null;

-- ended_at is set once; it cannot be cleared or moved, also not by a host through RLS.
create function public.k407_session_end_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.ended_at is not null and new.ended_at is distinct from old.ended_at then
    raise exception 'Session already ended' using errcode = '55000';
  end if;
  return new;
end $$;
create trigger k407_session_end_guard before update of ended_at on public.sessions
for each row execute function public.k407_session_end_guard();

-- Ending a session drops it from START_SHOT selection and invalidates its pending events.
create function public.k407_session_ended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.ended_at is null and new.ended_at is not null then
    perform public.k407_invalidate(new.room_id, new.id);
  end if;
  return null;
end $$;
create trigger k407_session_ended after update of ended_at on public.sessions
for each row execute function public.k407_session_ended();

-- Same as 20261127122752, plus: an ended session cannot be selected.
create or replace function public.k407_select_shot_session(p_actor uuid, p_room uuid, p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.rooms%rowtype; s public.k407_shot_state%rowtype;
begin
  if p_actor is null or p_room is null then return jsonb_build_object('code','INVALID_REQUEST'); end if;
  select * into r from public.rooms where id = p_room for update;
  if not found then return jsonb_build_object('code','NOT_FOUND'); end if;
  if r.host_id is distinct from p_actor or not exists (select 1 from public.room_members where room_id=p_room and user_id=p_actor and kicked_at is null) then
    return jsonb_build_object('code','FORBIDDEN');
  end if;
  if r.status <> 'open' then return jsonb_build_object('code','CONFLICT'); end if;
  if p_session is not null and not exists (select 1 from public.sessions where id=p_session and room_id=p_room and started_at is not null and ended_at is null) then
    return jsonb_build_object('code','CONFLICT');
  end if;
  insert into public.k407_shot_state(room_id) values (p_room) on conflict do nothing;
  select * into s from public.k407_shot_state where room_id=p_room for update;
  if s.session_id is distinct from p_session then
    update public.k407_shot_state set session_id=p_session, generation=generation+1 where room_id=p_room returning * into s;
  end if;
  return jsonb_build_object('code','OK','sessionId',s.session_id,'generation',s.generation);
end $$;

-- These functions accept an actor only from trusted server code.
create function public.k406_create_shared_strip(
  p_actor uuid, p_session uuid, p_canvas jsonb, p_shot_ids uuid[]
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_strip uuid;
  v_room uuid;
  v_owners uuid[];
begin
  if p_actor is null or p_session is null or p_canvas is null
      or jsonb_typeof(p_canvas) <> 'object' or not (p_canvas ? 'version')
      or p_shot_ids is null or cardinality(p_shot_ids) = 0 or cardinality(p_shot_ids) > 64
      or array_position(p_shot_ids, null) is not null
      or (select count(distinct x) from unnest(p_shot_ids) x) <> cardinality(p_shot_ids) then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  select room_id into v_room from public.sessions where id = p_session;
  if v_room is null then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  perform 1 from public.room_members
    where room_id = v_room and user_id = p_actor and kicked_at is null for update;
  if not found then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  if (select count(*) from public.shots where id = any(p_shot_ids) and session_id = p_session)
      <> cardinality(p_shot_ids) then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  select array_agg(distinct user_id order by user_id) into v_owners
    from public.shots where id = any(p_shot_ids);
  insert into public.strips (session_id, kind, created_by, canvas_json)
    values (p_session, 'shared', p_actor, p_canvas) returning id into v_strip;
  insert into public.strip_shots (strip_id, shot_id) select v_strip, unnest(p_shot_ids);
  insert into public.strip_owners (strip_id, user_id) select v_strip, unnest(v_owners);
  return jsonb_build_object('code', 'OK', 'stripId', v_strip, 'ownerIds', to_jsonb(v_owners));
end;
$$;
revoke all on function public.k406_create_shared_strip(uuid, uuid, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.k406_create_shared_strip(uuid, uuid, jsonb, uuid[]) to service_role;

create function public.k407_end_session(p_actor uuid, p_session uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_room public.rooms%rowtype; v_session public.sessions%rowtype;
begin
  if p_actor is null or p_session is null then return jsonb_build_object('code','INVALID_REQUEST'); end if;
  select * into v_session from public.sessions where id = p_session;
  if not found then return jsonb_build_object('code','NOT_FOUND'); end if;
  select * into v_room from public.rooms where id = v_session.room_id for update;
  if v_room.host_id is distinct from p_actor then return jsonb_build_object('code','FORBIDDEN'); end if;
  update public.sessions set ended_at = clock_timestamp()
    where id = p_session and ended_at is null;
  select * into v_session from public.sessions where id = p_session;
  return jsonb_build_object('code','OK','sessionId',v_session.id,'endedAt',v_session.ended_at);
end $$;
revoke all on function public.k407_end_session(uuid, uuid) from public, anon, authenticated;
grant execute on function public.k407_end_session(uuid, uuid) to service_role;

-- p_actor null means the LiveKit room_finished webhook; otherwise only the host may end the room.
create function public.k407_end_room(p_actor uuid, p_room uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_room public.rooms%rowtype;
begin
  if p_room is null then return jsonb_build_object('code','INVALID_REQUEST'); end if;
  select * into v_room from public.rooms where id = p_room for update;
  if not found then return jsonb_build_object('code','NOT_FOUND'); end if;
  if p_actor is not null and v_room.host_id is distinct from p_actor then
    return jsonb_build_object('code','FORBIDDEN');
  end if;
  update public.sessions set ended_at = clock_timestamp()
    where room_id = p_room and ended_at is null;
  if v_room.status <> 'ended' then
    update public.rooms set status = 'ended' where id = p_room;
  end if;
  return jsonb_build_object('code','OK','roomId',p_room,'status','ended');
end $$;
revoke all on function public.k407_end_room(uuid, uuid) from public, anon, authenticated;
grant execute on function public.k407_end_room(uuid, uuid) to service_role;

-- Deletes START_SHOT events (and their claims) of sessions that ended more than p_after ago,
-- or whose session no longer exists. Run daily from .github/workflows/keep-alive.yml.
create function public.k407_cleanup(p_after interval default interval '1 hour')
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  delete from public.k407_shot_events e
  where not exists (select 1 from public.sessions s where s.id = e.session_id)
     or exists (
       select 1 from public.sessions s
       where s.id = e.session_id and s.ended_at is not null
         and s.ended_at < clock_timestamp() - p_after
     );
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.k407_cleanup(interval) from public, anon, authenticated;
grant execute on function public.k407_cleanup(interval) to service_role;

-- Shared strip edit: membership is checked and locked in the same transaction as the update.
-- p_canvas null keeps the canvas; p_export_path null keeps the export path.
create function public.k406_update_shared_strip(
  p_actor uuid, p_strip uuid, p_canvas jsonb, p_export_path text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare v_strip public.strips%rowtype; v_room uuid;
begin
  if p_actor is null or p_strip is null or (p_canvas is null and p_export_path is null)
     or (p_canvas is not null and (jsonb_typeof(p_canvas) <> 'object' or not (p_canvas ? 'version')))
     or (p_export_path is not null and p_export_path <> 'strips/' || p_strip::text || '.png') then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  select * into v_strip from public.strips where id = p_strip for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_strip.kind <> 'shared' then return jsonb_build_object('code', 'CONFLICT'); end if;
  select room_id into v_room from public.sessions where id = v_strip.session_id;
  perform 1 from public.room_members
    where room_id = v_room and user_id = p_actor and kicked_at is null for share;
  if not found then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  update public.strips set
    canvas_json = coalesce(p_canvas, canvas_json),
    export_path = coalesce(p_export_path, export_path)
  where id = p_strip returning * into v_strip;
  return jsonb_build_object('code', 'OK', 'stripId', v_strip.id,
    'canvasJson', v_strip.canvas_json, 'exportPath', v_strip.export_path);
end;
$$;
revoke all on function public.k406_update_shared_strip(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.k406_update_shared_strip(uuid, uuid, jsonb, text) to service_role;
