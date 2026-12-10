-- C2: 4-person limit, kick vs block, dropped members, PIN guessing limit, booth state.
insert into auth.users (id, email)
  select ('c2510000-0000-4000-8000-00000000000' || n)::uuid, 'c2-' || n || '@example.invalid'
  from generate_series(1, 6) n;
-- The server runs these functions as service_role, so missing grants must fail here too.
set local role service_role;
do $$
declare
  u uuid[] := array(select ('c2510000-0000-4000-8000-00000000000' || n)::uuid from generate_series(1, 6) n);
  pin text; bad_pin text; room uuid; r jsonb; frame uuid := '5eed0005-0000-4000-8000-000000000001'; n int;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(0, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  select lpad(x::text, 6, '0') into bad_pin from generate_series(0, 999999) x
    where lpad(x::text, 6, '0') <> pin
      and not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;

  -- Old two-argument call still works; new arguments are stored trimmed.
  room := public.k405_create_room(p_actor => u[1], p_pin => pin, p_name => ' Sinh nhat ', p_display_name => 'An', p_settings => '{"approveJoins":false}');
  if (select name from public.rooms where id = room) <> 'Sinh nhat'
     or (select display_name from public.room_members where room_id = room) <> 'An' then
    raise exception 'Names not stored';
  end if;

  -- Limit of 4; someone already inside can always come back.
  for i in 2..4 loop
    r := public.k405_join_room(u[i], null, pin, 'M' || i);
    if (r->>'roomId')::uuid is distinct from room then raise exception 'Join % failed: %', i, r; end if;
  end loop;
  r := public.k405_join_room(u[5], room, null);
  if r->>'code' is distinct from 'ROOM_FULL' then raise exception 'Fifth person accepted: %', r; end if;
  r := public.k405_join_room(u[4], null, pin, 'Doi ten');
  if r->>'roomId' is null or (select display_name from public.room_members where room_id = room and user_id = u[4]) <> 'Doi ten' then
    raise exception 'Rejoin failed: %', r;
  end if;
  r := public.k405_join_room(u[4], null, pin);
  if (select display_name from public.room_members where room_id = room and user_id = u[4]) <> 'Doi ten' then
    raise exception 'Joining without a name erased it';
  end if;

  -- Kick frees the seat and can be undone by joining; repeating it is fine.
  if public.k405_kick(u[2], room, u[4])->>'code' is distinct from 'FORBIDDEN' then raise exception 'Member kicked'; end if;
  if (public.k405_kick(u[1], room, u[4])->>'kicked')::boolean is distinct from true
     or (public.k405_kick(u[1], room, u[4])->>'kicked')::boolean is distinct from true then
    raise exception 'Kick failed';
  end if;
  if public.k405_join_room(u[5], room, null)->>'roomId' is null then raise exception 'Freed seat not usable'; end if;

  -- Block keeps the person out, does not use a seat, and a later kick does not lift it.
  if (public.k405_block(u[1], room, u[5])->>'blocked')::boolean is distinct from true then raise exception 'Block failed'; end if;
  perform public.k405_kick(u[1], room, u[5]);
  if public.k405_drop_member(room, u[5])->>'code' <> 'OK' then raise exception 'Drop of blocked failed'; end if;
  if public.k405_join_room(u[5], room, null)->>'code' is distinct from 'FORBIDDEN' then raise exception 'Blocked person joined'; end if;
  if public.k405_join_room(u[4], room, null)->>'roomId' is null then raise exception 'Kicked person cannot rejoin'; end if;

  -- Dropping the host hands over to the earliest member; dropping everyone ends the room.
  update public.room_members set created_at = now() - interval '1 hour' where room_id = room and user_id = u[3];
  r := public.k405_drop_member(room, u[1]);
  if r->>'hostId' is distinct from u[3]::text then raise exception 'Wrong next host: %', r; end if;
  if public.k405_drop_member(room, u[1])->>'code' <> 'OK' then raise exception 'Drop not idempotent'; end if;

  -- Booth state: frame or mode change bumps the version and clears the draft; others do not.
  r := public.k405_patch_room(u[3], room, '{"stripDraft":{"version":1},"name":"Ten moi"}');
  if r->>'boothVersion' <> '0' or r->'stripDraft' <> '{"version":1}' or r->>'name' <> 'Ten moi' then
    raise exception 'Draft patch: %', r;
  end if;
  r := public.k405_patch_room(u[3], room, '{"settings":{"approve":true}}');
  if r->>'boothVersion' <> '0' or r->'stripDraft' <> '{"version":1}' then raise exception 'Settings touched booth: %', r; end if;
  r := public.k405_patch_room(u[3], room, jsonb_build_object('frameId', frame));
  if r->>'boothVersion' <> '1' or r->'stripDraft' <> 'null' then raise exception 'Frame patch: %', r; end if;
  r := public.k405_patch_room(u[3], room, jsonb_build_object('frameId', frame, 'mode', 'per-person'));
  if r->>'boothVersion' <> '1' then raise exception 'Unchanged booth bumped: %', r; end if;
  r := public.k405_patch_room(u[3], room, '{"mode":"shared","stripDraft":{"version":1}}');
  if r->>'boothVersion' <> '2' or r->>'mode' <> 'shared' or r->'stripDraft' <> '{"version":1}' then raise exception 'Mode patch: %', r; end if;
  if public.k405_patch_room(u[3], room, '{"mode":"solo"}')->>'code' is distinct from 'INVALID_REQUEST'
     or public.k405_patch_room(u[3], room, '{"mode":null}')->>'code' is distinct from 'INVALID_REQUEST'
     or public.k405_patch_room(u[3], room, '{"stripDraft":{}}')->>'code' is distinct from 'INVALID_REQUEST'
     or public.k405_patch_room(u[3], room, jsonb_build_object('name', repeat('x', 61)))->>'code' is distinct from 'INVALID_REQUEST' then
    raise exception 'Bad patch accepted';
  end if;

  perform public.k405_drop_member(room, u[2]);
  perform public.k405_drop_member(room, u[4]);
  r := public.k405_drop_member(room, u[3]);
  if (r->>'ended')::boolean is distinct from true or (select status from public.rooms where id = room) <> 'ended' then
    raise exception 'Empty room not ended: %', r;
  end if;

  -- Ten wrong PINs in a minute block the next try, for that user only and only for PINs.
  for i in 1..10 loop
    if public.k405_join_room(u[6], null, bad_pin)->>'code' is distinct from 'NOT_FOUND' then raise exception 'Wrong PIN %', i; end if;
  end loop;
  if public.k405_join_room(u[6], null, '111111')->>'code' is distinct from 'RATE_LIMITED' then raise exception 'PIN guesses not limited'; end if;
  if public.k405_join_room(u[6], '5eed0002-0000-4000-8000-000000000001', null)->>'roomId' is null then raise exception 'Link blocked by the PIN limit'; end if;
  if public.k405_join_room(u[2], null, bad_pin)->>'code' is distinct from 'NOT_FOUND' then raise exception 'Limit leaked to another user'; end if;
end $$;
reset role;
update public.k405_pin_failures set created_at = now() - interval '61 seconds';
do $$
begin
  if public.k405_join_room('c2510000-0000-4000-8000-000000000006', null, '111111')->>'roomId' is null then
    raise exception 'Limit did not expire';
  end if;
  if exists (
    select 1 from unnest(array['anon', 'authenticated']) role_name
    cross join unnest(array['public.k405_create_room(uuid,text,text,text,jsonb)', 'public.k405_join_room(uuid,uuid,text,text)',
      'public.k405_kick(uuid,uuid,uuid)', 'public.k405_block(uuid,uuid,uuid)', 'public.k405_drop_member(uuid,uuid)']) fn
    where has_function_privilege(role_name, fn, 'execute')
  ) or has_table_privilege('authenticated', 'public.k405_pin_failures', 'select') then
    raise exception 'Incorrect privileges';
  end if;
end $$;
