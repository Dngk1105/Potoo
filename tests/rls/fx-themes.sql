-- A strip keeps the theme its room had when it was shot; a personal copy keeps the original's.
insert into auth.users (id, email) values ('f7000000-0000-4000-8000-000000000001', 'fx-1@example.invalid');
do $$
declare
  winter constant uuid := '74e30000-0000-4000-8000-000000000001';
  tet constant uuid := '74e30000-0000-4000-8000-000000000004';
  host constant uuid := 'f7000000-0000-4000-8000-000000000001';
  room constant uuid := 'f7100000-0000-4000-8000-000000000001';
  session constant uuid := 'f7200000-0000-4000-8000-000000000001';
  shared uuid; copy uuid; got uuid;
begin
  insert into public.rooms (id, host_id, pin, theme_id) values (room, host, '97470001', winter);
  insert into public.sessions (id, room_id, started_at) values (session, room, now());
  -- What the insert says does not count.
  insert into public.strips (session_id, kind, created_by, canvas_json, theme_id)
    values (session, 'shared', host, '{"version":1}', tet) returning id into shared;
  select theme_id into got from public.strips where id = shared;
  if got is distinct from winter then raise exception 'strip theme %, want winter', got; end if;

  update public.rooms set theme_id = tet where id = room;
  insert into public.strips (session_id, kind, created_by, canvas_json, source_strip_id)
    values (session, 'personal', host, '{"version":1}', shared) returning id into copy;
  select theme_id into got from public.strips where id = copy;
  if got is distinct from winter then raise exception 'copy theme %, want winter', got; end if;

  -- A room without a theme gives strips without one.
  insert into public.rooms (id, host_id, pin) values ('f7100000-0000-4000-8000-000000000002', host, '97470002');
  insert into public.sessions (id, room_id, started_at)
    values ('f7200000-0000-4000-8000-000000000002', 'f7100000-0000-4000-8000-000000000002', now());
  insert into public.strips (session_id, kind, created_by, canvas_json, theme_id)
    values ('f7200000-0000-4000-8000-000000000002', 'shared', host, '{"version":1}', winter)
    returning theme_id into got;
  if got is not null then raise exception 'plain room strip theme %, want none', got; end if;

  if (select manifest->>'version' from public.assets where id = tet) is distinct from '2' then
    raise exception 'Tết is not manifest version 2';
  end if;
end $$;
