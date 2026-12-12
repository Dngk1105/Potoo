-- C6: looking a room up, asking to join, the host's answer, room settings, system frames.
insert into auth.users (id, email)
  select ('c6510000-0000-4000-8000-00000000000' || n)::uuid, 'c6-' || n || '@example.invalid'
  from generate_series(1, 6) n;
create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('c6510000-0000-4000-8000-00000000000' || n)::uuid;
$$;
-- How many waiting people a user sees, through RLS.
create function pg_temp.waiting(n int) returns bigint language plpgsql as $$
declare c bigint;
begin
  perform set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true);
  set local role authenticated;
  select count(*) into c from public.room_requests;
  reset role;
  return c;
end $$;
grant execute on function pg_temp.u(int) to service_role;

do $$
declare
  pin text; bad_pin text; room uuid; r jsonb; draft jsonb; ses uuid;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(0, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  select lpad(x::text, 6, '0') into bad_pin from generate_series(0, 999999) x
    where lpad(x::text, 6, '0') <> pin
      and not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  set local role service_role;
  room := public.k405_create_room(pg_temp.u(1), pin, 'Tiec', 'An', '{"approveJoins":true,"maxSessions":1}');

  -- Looking does not join, and tells enough for the prejoin screen.
  r := public.k405_peek_room(pg_temp.u(2), null, pin);
  if r->>'roomId' <> room::text or r->>'name' <> 'Tiec' or r->>'hostName' <> 'An' or r->>'membership' <> 'none'
     or r->>'isFull' <> 'false' or coalesce(r->>'displayName', '') = '' then raise exception 'Peek: %', r; end if;
  if public.is_room_member(room, pg_temp.u(2)) then raise exception 'Peek joined'; end if;
  if public.k405_peek_room(pg_temp.u(1), room, null)->>'membership' <> 'member' then raise exception 'Host not a member'; end if;
  if public.k405_peek_room(pg_temp.u(2), gen_random_uuid(), null)->>'code' <> 'NOT_FOUND' then raise exception 'Peek of nothing'; end if;

  -- Wrong PINs count together, whether looking or joining.
  for i in 1..5 loop
    perform public.k405_peek_room(pg_temp.u(6), null, bad_pin);
    perform public.k405_join_room(pg_temp.u(6), null, bad_pin);
  end loop;
  if public.k405_peek_room(pg_temp.u(6), null, pin)->>'code' <> 'RATE_LIMITED'
     or public.k405_join_room(pg_temp.u(6), null, pin)->>'code' <> 'RATE_LIMITED' then raise exception 'PIN guessing not limited'; end if;

  -- Asking to join -------------------------------------------------------------------------
  r := public.k405_join_room(pg_temp.u(2), room, null, 'Binh');
  if r->>'code' is distinct from 'PENDING' or r->>'roomId' <> room::text then raise exception 'Not pending: %', r; end if;
  if public.is_room_member(room, pg_temp.u(2)) then raise exception 'Pending person is a member'; end if;
  if public.k405_peek_room(pg_temp.u(2), room, null)->>'membership' <> 'pending' then raise exception 'Not shown as pending'; end if;
  reset role;
  if pg_temp.waiting(1) <> 1 or pg_temp.waiting(2) <> 0 or pg_temp.waiting(3) <> 0 then raise exception 'Wrong people see the waiting list'; end if;
  update public.room_requests set seen_at = clock_timestamp() - interval '20 seconds';
  if pg_temp.waiting(1) <> 0 then raise exception 'Closed waiting screen still listed'; end if;
  set local role service_role;
  perform public.k405_peek_room(pg_temp.u(2), room, null);
  reset role;
  if pg_temp.waiting(1) <> 1 then raise exception 'Waiting screen did not refresh'; end if;
  set local role service_role;

  if public.k405_answer_request(pg_temp.u(2), room, pg_temp.u(2), true)->>'code' <> 'FORBIDDEN' then raise exception 'Let themselves in'; end if;
  if public.k405_answer_request(pg_temp.u(1), room, pg_temp.u(3), true)->>'code' <> 'NOT_FOUND' then raise exception 'Let in someone who did not ask'; end if;
  if public.k405_answer_request(pg_temp.u(1), room, pg_temp.u(2), false)->>'code' <> 'OK' then raise exception 'Cannot refuse'; end if;
  if public.k405_peek_room(pg_temp.u(2), room, null)->>'membership' <> 'none' then raise exception 'Refused person still pending'; end if;
  perform public.k405_join_room(pg_temp.u(2), room, null, 'Binh');
  r := public.k405_answer_request(pg_temp.u(1), room, pg_temp.u(2), true); -- call first, then check
  if r->>'code' <> 'OK' or not public.is_room_member(room, pg_temp.u(2)) then raise exception 'Cannot let in'; end if;
  if (select display_name from public.room_members where room_id = room and user_id = pg_temp.u(2)) <> 'Binh' then raise exception 'Name lost'; end if;
  -- A member comes back without asking again.
  if public.k405_join_room(pg_temp.u(2), room, null, 'Binh 2')->>'roomId' is null then raise exception 'Member asked again'; end if;

  -- Seats: waiting people take none, and letting in stops at four.
  for i in 3..5 loop perform public.k405_join_room(pg_temp.u(i), room, null, 'U' || i); end loop;
  perform public.k405_answer_request(pg_temp.u(1), room, pg_temp.u(3), true);
  perform public.k405_answer_request(pg_temp.u(1), room, pg_temp.u(4), true);
  if public.k405_answer_request(pg_temp.u(1), room, pg_temp.u(5), true)->>'code' <> 'ROOM_FULL' then raise exception 'Fifth person let in'; end if;
  if public.k405_peek_room(pg_temp.u(5), room, null)->>'isFull' <> 'true'
     or public.k405_peek_room(pg_temp.u(4), room, null)->>'isFull' <> 'false' then raise exception 'isFull wrong'; end if;
  -- Blocking still keeps people out of an approval room.
  perform public.k405_block(pg_temp.u(1), room, pg_temp.u(4));
  if public.k405_join_room(pg_temp.u(4), room, null)->>'code' <> 'FORBIDDEN'
     or public.k405_peek_room(pg_temp.u(4), room, null)->>'membership' <> 'blocked' then raise exception 'Blocked person asked'; end if;
  perform public.k405_kick(pg_temp.u(1), room, pg_temp.u(3));
  perform public.k405_kick(pg_temp.u(1), room, pg_temp.u(2));

  -- maxSessions ----------------------------------------------------------------------------
  perform public.k405_patch_room(pg_temp.u(1), room, '{"frameId":"f4a30000-0000-4000-8000-000000000001"}');
  draft := jsonb_build_object('version', 1, 'mode', 'per-person', 'slots', jsonb_build_array(
    jsonb_build_object('layers', jsonb_build_array(jsonb_build_object('shot', jsonb_build_object('userId', pg_temp.u(1), 'round', 1)))),
    jsonb_build_object('layers', jsonb_build_array(jsonb_build_object('shot', jsonb_build_object('userId', pg_temp.u(1), 'round', 2))))));
  perform public.k405_patch_room(pg_temp.u(1), room, jsonb_build_object('stripDraft', draft));
  r := public.k407_start_session(pg_temp.u(1), room, 1, array[pg_temp.u(1)]);
  if r->>'code' <> 'OK' then raise exception 'First session: %', r; end if;
  perform public.k407_end_session(pg_temp.u(1), (r->>'sessionId')::uuid); -- cancelled: does not count
  r := public.k407_start_session(pg_temp.u(1), room, 1, array[pg_temp.u(1)]);
  if r->>'code' <> 'OK' then raise exception 'After a cancelled session: %', r; end if;
  ses := (r->>'sessionId')::uuid;
  reset role;
  update public.sessions set status = 'done', ended_at = now() where id = ses;
  set local role service_role;
  if public.k407_start_session(pg_temp.u(1), room, 1, array[pg_temp.u(1)])->>'code' <> 'SESSION_LIMIT' then raise exception 'Session limit ignored'; end if;
  reset role;

  if exists (select 1 from unnest(array['anon', 'authenticated']) role_name cross join unnest(array[
      'public.k405_create_room(uuid,text,text,text,jsonb)', 'public.k405_find_room(uuid,uuid,text)',
      'public.k405_peek_room(uuid,uuid,text)', 'public.k405_join_room(uuid,uuid,text,text)',
      'public.k405_answer_request(uuid,uuid,uuid,boolean)', 'public.k407_start_session(uuid,uuid,integer,uuid[])']) fn
      where has_function_privilege(role_name, fn, 'execute')) then raise exception 'Incorrect privileges'; end if;
  if (select array_agg(jsonb_array_length(manifest->'slots') order by id) from public.assets
      where id::text like 'f4a30000-0000-4000-8000-00000000000%' and visibility = 'public') <> array[2, 3, 4, 6, 8] then raise exception 'System frames'; end if;
end $$;
