-- G1: clients create rooms and sessions only through server RPCs.
drop policy if exists rooms_insert on public.rooms;
drop policy if exists sessions_insert on public.sessions;
revoke insert on public.rooms from anon, authenticated;
revoke insert on public.sessions from anon, authenticated;

-- G36: missing approveJoins defaults to true (Vong 15), matching parseSettings in the UI.
create or replace function public.k405_join_room(
  p_actor uuid,
  p_room_id uuid,
  p_pin text,
  p_display_name text default null::text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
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
  if v_room.settings->'approveJoins' is distinct from 'false'::jsonb
     and v_room.host_id is distinct from p_actor then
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

revoke all on function public.k405_join_room(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.k405_join_room(uuid, uuid, text, text) to service_role;
