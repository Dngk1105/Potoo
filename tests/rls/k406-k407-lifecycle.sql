-- K4-06 shared strip owners from shots; K4-07 session and room lifecycle, START_SHOT cleanup.
insert into auth.users (id, email) values
 ('f7431000-0000-4000-8000-000000000001', 'k4067-a@example.invalid'),
 ('f7431000-0000-4000-8000-000000000002', 'k4067-b@example.invalid'),
 ('f7431000-0000-4000-8000-000000000003', 'k4067-c@example.invalid');
insert into public.rooms (id, host_id, pin, status) values
 ('f7432000-0000-4000-8000-000000000001', 'f7431000-0000-4000-8000-000000000001', '974001', 'open');
insert into public.room_members (room_id, user_id) values
 ('f7432000-0000-4000-8000-000000000001', 'f7431000-0000-4000-8000-000000000001'),
 ('f7432000-0000-4000-8000-000000000001', 'f7431000-0000-4000-8000-000000000002'),
 ('f7432000-0000-4000-8000-000000000001', 'f7431000-0000-4000-8000-000000000003');
insert into public.sessions (id, room_id, started_at) values
 ('f7433000-0000-4000-8000-000000000001', 'f7432000-0000-4000-8000-000000000001', now()),
 ('f7433000-0000-4000-8000-000000000002', 'f7432000-0000-4000-8000-000000000001', null);
insert into public.shots (id, session_id, user_id, round, storage_path) values
 ('f7434000-0000-4000-8000-000000000001', 'f7433000-0000-4000-8000-000000000001', 'f7431000-0000-4000-8000-000000000001', 0, 'a'),
 ('f7434000-0000-4000-8000-000000000002', 'f7433000-0000-4000-8000-000000000001', 'f7431000-0000-4000-8000-000000000002', 0, 'b'),
 ('f7434000-0000-4000-8000-000000000003', 'f7433000-0000-4000-8000-000000000001', 'f7431000-0000-4000-8000-000000000002', 1, 'c'),
 ('f7434000-0000-4000-8000-000000000004', 'f7433000-0000-4000-8000-000000000002', 'f7431000-0000-4000-8000-000000000003', 0, 'd');
do $$
declare
  a uuid := 'f7431000-0000-4000-8000-000000000001';
  b uuid := 'f7431000-0000-4000-8000-000000000002';
  room uuid := 'f7432000-0000-4000-8000-000000000001';
  s1 uuid := 'f7433000-0000-4000-8000-000000000001';
  s2 uuid := 'f7433000-0000-4000-8000-000000000002';
  r jsonb;
  v_shared uuid;
begin
  if has_function_privilege('authenticated', 'public.k406_create_shared_strip(uuid,uuid,jsonb,uuid[])', 'execute')
     or has_function_privilege('authenticated', 'public.k407_end_room(uuid,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.k407_end_session(uuid,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.k407_cleanup(interval)', 'execute')
     or not has_function_privilege('service_role', 'public.k406_create_shared_strip(uuid,uuid,jsonb,uuid[])', 'execute')
     or has_table_privilege('authenticated', 'public.strip_shots', 'insert') then
    raise exception 'Incorrect privileges';
  end if;

  -- Shared strip: owners are the distinct users of the shots, in this session only.
  r := public.k406_create_shared_strip(b, s1, '{"version":1}',
    array['f7434000-0000-4000-8000-000000000001', 'f7434000-0000-4000-8000-000000000002', 'f7434000-0000-4000-8000-000000000003']::uuid[]);
  if r->>'code' <> 'OK' or jsonb_array_length(r->'ownerIds') <> 2
     or (select count(*) from public.strip_owners where strip_id = (r->>'stripId')::uuid) <> 2
     or (select count(*) from public.strip_shots where strip_id = (r->>'stripId')::uuid) <> 3
     or (select kind from public.strips where id = (r->>'stripId')::uuid) <> 'shared' then
    raise exception 'Shared strip owners wrong: %', r;
  end if;
  v_shared := (r->>'stripId')::uuid;
  r := public.k406_create_shared_strip(b, s1, '{"version":1}', array['f7434000-0000-4000-8000-000000000004']::uuid[]);
  if r->>'code' <> 'INVALID_REQUEST' then raise exception 'Shot from another session accepted'; end if;
  r := public.k406_create_shared_strip(b, s1, '{"version":1}',
    array['f7434000-0000-4000-8000-000000000001', 'f7434000-0000-4000-8000-000000000001']::uuid[]);
  if r->>'code' <> 'INVALID_REQUEST' then raise exception 'Duplicate shot accepted'; end if;
  r := public.k406_create_shared_strip(b, s1, '{"version":1}', array[]::uuid[]);
  if r->>'code' <> 'INVALID_REQUEST' then raise exception 'Empty shot list accepted'; end if;
  update public.room_members set kicked_at = now() where room_id = room and user_id = 'f7431000-0000-4000-8000-000000000003';
  r := public.k406_create_shared_strip('f7431000-0000-4000-8000-000000000003', s1, '{"version":1}', array['f7434000-0000-4000-8000-000000000001']::uuid[]);
  if r->>'code' <> 'FORBIDDEN' then raise exception 'Kicked member created a strip'; end if;

  -- Shared strip edit: people in the strip, canonical export path only.
  r := public.k406_update_shared_strip(a, v_shared, '{"version":2}', 'strips/' || v_shared || '.png');
  if r->>'code' <> 'OK' or r->'canvasJson'->>'version' <> '2' or r->>'exportPath' is null then
    raise exception 'Shared strip update failed: %', r;
  end if;
  r := public.k406_update_shared_strip('f7431000-0000-4000-8000-000000000003', v_shared, '{"version":3}', null);
  if r->>'code' <> 'FORBIDDEN' then raise exception 'Someone outside the strip edited it'; end if;
  r := public.k406_update_shared_strip(a, v_shared, null, 'strips/other.png');
  if r->>'code' <> 'INVALID_REQUEST' then raise exception 'Arbitrary export path accepted'; end if;

  -- End session: host only, idempotent, ended_at cannot be cleared, drops START_SHOT selection.
  if public.k407_select_shot_session(a, room, s1)->>'code' <> 'OK' then raise exception 'Select failed'; end if;
  if public.k407_end_session(b, s1)->>'code' <> 'FORBIDDEN' then raise exception 'Member ended session'; end if;
  r := public.k407_end_session(a, s1);
  if r->>'code' <> 'OK' or r->>'endedAt' is null then raise exception 'End session failed: %', r; end if;
  if public.k407_end_session(a, s1)->>'endedAt' <> r->>'endedAt' then raise exception 'End session not idempotent'; end if;
  if (select session_id from public.k407_shot_state where room_id = room) is not null then
    raise exception 'Ended session still selected';
  end if;
  if public.k407_select_shot_session(a, room, s1)->>'code' <> 'CONFLICT' then raise exception 'Ended session selectable'; end if;
  begin
    update public.sessions set ended_at = null where id = s1;
    raise exception 'ended_at cleared';
  exception when object_not_in_prerequisite_state then null;
  end;

  -- Cleanup: only events of sessions that ended more than an hour ago.
  insert into public.k407_shot_events (room_id, session_id, host_id, generation, request_id, round, delay_ms, issued_ms, expires_ms) values
    (room, s1, a, 1, gen_random_uuid(), 0, 0, 0, 0),
    (room, s2, a, 1, gen_random_uuid(), 0, 0, 0, 0);
  if public.k407_cleanup() <> 0 then raise exception 'Cleanup removed a recent event'; end if;
  alter table public.sessions disable trigger k407_session_end_guard;
  update public.sessions set ended_at = now() - interval '2 hours' where id = s1;
  alter table public.sessions enable trigger k407_session_end_guard;
  r := to_jsonb(public.k407_cleanup()); -- call first, then check
  if r <> '1'::jsonb or exists (select 1 from public.k407_shot_events where session_id = s1)
     or not exists (select 1 from public.k407_shot_events where session_id = s2) then
    raise exception 'Cleanup removed the wrong events: %', r;
  end if;

  -- End room: host or webhook (null actor); ends open sessions.
  if public.k407_end_room(b, room)->>'code' <> 'FORBIDDEN' then raise exception 'Member ended room'; end if;
  -- Call first, check after: an IF with several subqueries does not fix evaluation order.
  r := public.k407_end_room(null, room);
  if r->>'code' <> 'OK'
     or (select status from public.rooms where id = room) <> 'ended'
     or exists (select 1 from public.sessions where room_id = room and ended_at is null) then
    raise exception 'End room failed: %', r;
  end if;
  if public.k407_end_room(a, room)->>'code' <> 'OK' then raise exception 'End room not idempotent'; end if;
end $$;
