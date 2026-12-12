-- Package A: direct rooms/sessions insert blocked (G1), approveJoins defaults on (G36),
-- and can_use_asset keeps a friend's private frame accessible on saved strips (G2).
insert into auth.users (id, email)
  select ('a1000000-0000-4000-8000-00000000000' || n)::uuid, 'ga-' || n || '@example.invalid'
  from generate_series(1, 3) n;

create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('a1000000-0000-4000-8000-00000000000' || n)::uuid;
$$;
grant execute on function pg_temp.u(int) to authenticated, service_role;

-- G1: authenticated cannot insert rooms or sessions directly.
do $$
declare
  room uuid;
  pin text;
  blocked boolean;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(0, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  set local role service_role;
  room := public.k405_create_room(pg_temp.u(1), pin, 'Perm', 'An');
  reset role;

  perform set_config('request.jwt.claim.sub', pg_temp.u(1)::text, true);
  set local role authenticated;

  blocked := false;
  begin
    insert into public.rooms (host_id, pin) values (pg_temp.u(1), '999991');
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'G1 failed: authenticated inserted into public.rooms';
  end if;

  blocked := false;
  begin
    insert into public.sessions (room_id, started_at) values (room, now());
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'G1 failed: authenticated inserted into public.sessions';
  end if;
  reset role;
end $$;

-- G36: room created with empty settings requires host approval by default.
do $$
declare
  room uuid;
  pin text;
  r jsonb;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(10, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  set local role service_role;
  room := public.k405_create_room(pg_temp.u(1), pin, 'Default', 'An', '{}');
  r := public.k405_join_room(pg_temp.u(2), room, null, 'Binh');
  if r->>'code' is distinct from 'PENDING' then
    raise exception 'G36 failed: expected PENDING for default settings, got %', r;
  end if;
  if public.is_room_member(room, pg_temp.u(2)) then
    raise exception 'G36 failed: joiner became member without approval';
  end if;
  reset role;
end $$;

-- G2: saved personal strip with a friend's private frame keeps can_use_asset = true after room ends;
-- a stranger cannot use that private frame.
do $$
declare
  room uuid;
  pin text;
  frame_id uuid := 'a1000005-0000-4000-8000-000000000001';
  draft jsonb;
  r jsonb;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(20, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  insert into public.assets (id, owner_id, kind, name, storage_path, manifest, visibility)
    values (
      frame_id, pg_temp.u(1), 'frame', 'Friend frame',
      'assets/' || pg_temp.u(1) || '/' || frame_id || '.png',
      '{"version":1,"width":600,"height":1800,"slots":[{"x":30,"y":30,"width":540,"height":810},{"x":30,"y":900,"width":540,"height":810}]}'::jsonb,
      'private'
    );
  set local role service_role;
  room := public.k405_create_room(pg_temp.u(1), pin, 'Frame', 'An', '{"approveJoins":false}');
  perform public.k405_join_room(pg_temp.u(2), room, null, 'Binh');
  perform public.k405_patch_room(pg_temp.u(1), room, jsonb_build_object('frameId', frame_id));
  draft := jsonb_build_object('version', 1, 'mode', 'per-person', 'slots', jsonb_build_array(
    jsonb_build_object('layers', jsonb_build_array(jsonb_build_object('shot', jsonb_build_object('userId', pg_temp.u(1), 'round', 1)))),
    jsonb_build_object('layers', jsonb_build_array(jsonb_build_object('shot', jsonb_build_object('userId', pg_temp.u(2), 'round', 1))))));
  perform public.k405_patch_room(pg_temp.u(1), room, jsonb_build_object('stripDraft', draft));
  r := public.k407_start_session(pg_temp.u(1), room, 1, array[pg_temp.u(1), pg_temp.u(2)]);
  if r->>'code' <> 'OK' then raise exception 'Start session failed: %', r; end if;
  reset role;
  update public.rooms set status = 'ended' where id = room;
  set local role service_role;
  if not public.can_use_asset(frame_id, pg_temp.u(2)) then
    raise exception 'G2 failed: session member lost access to friend private frame';
  end if;
  if public.can_use_asset(frame_id, pg_temp.u(3)) then
    raise exception 'G2 failed: stranger gained access to private frame';
  end if;
  reset role;
end $$;
