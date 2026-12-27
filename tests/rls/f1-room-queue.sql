-- F1: places, the order of the line, and who loses their place.
insert into auth.users (id, email)
  select ('f1510000-0000-4000-8000-00000000000' || n)::uuid, 'f1-' || n || '@example.invalid'
  from generate_series(1, 4) n;
-- Asks for a room as user n, with one place in total.
create function pg_temp.ask(n int, p_live uuid[]) returns jsonb language plpgsql as $$
declare pin text;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(0, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  return public.k405_queue_room(('f1510000-0000-4000-8000-00000000000' || n)::uuid, pin, 1, p_live);
end $$;

do $$
declare r jsonb; room1 uuid; room2 uuid;
begin
  -- Rooms left on this machine must not count.
  update public.rooms set status = 'ended' where status <> 'ended';
  set local role service_role;
  r := pg_temp.ask(1, '{}');
  if r->>'code' <> 'OK' or not exists (select 1 from public.room_members where room_id = (r->>'roomId')::uuid)
    then raise exception 'First room: %', r; end if;
  room1 := (r->>'roomId')::uuid;
  if pg_temp.ask(2, '{}') <> '{"code":"QUEUED","position":1}' then raise exception 'Full but let in'; end if;
  if pg_temp.ask(3, '{}') <> '{"code":"QUEUED","position":2}' then raise exception 'Third person'; end if;
  if pg_temp.ask(2, '{}') <> '{"code":"QUEUED","position":1}' then raise exception 'Place lost by asking again'; end if;

  -- An old room counts only while LiveKit has it open.
  update public.rooms set created_at = now() - interval '1 hour' where id = room1;
  if pg_temp.ask(2, array[room1])->>'code' <> 'QUEUED' then raise exception 'Live room not counted'; end if;
  if pg_temp.ask(2, null)->>'code' <> 'QUEUED' then raise exception 'Unknown counts as free'; end if;
  -- No jumping the line.
  if pg_temp.ask(3, '{}')->>'code' <> 'QUEUED' then raise exception 'Jumped the line'; end if;
  r := pg_temp.ask(2, '{}');
  if r->>'code' <> 'OK' then raise exception 'Place not given: %', r; end if;
  room2 := (r->>'roomId')::uuid;
  if pg_temp.ask(3, '{}') <> '{"code":"QUEUED","position":1}' then raise exception 'Line did not move'; end if;

  -- Going quiet loses the place.
  update public.room_queue set seen_at = now() - interval '2 minutes';
  if pg_temp.ask(4, '{}') <> '{"code":"QUEUED","position":1}' then raise exception 'Quiet person still ahead'; end if;
  update public.rooms set status = 'ended' where id = room2;
  if pg_temp.ask(4, '{}')->>'code' <> 'OK' then raise exception 'Ended room still counts'; end if;
  reset role;

  if has_table_privilege('authenticated', 'public.room_queue', 'select')
    or has_function_privilege('authenticated', 'public.k405_queue_room(uuid,text,integer,uuid[],text,jsonb)', 'execute')
    then raise exception 'Open to clients'; end if;
end $$;
