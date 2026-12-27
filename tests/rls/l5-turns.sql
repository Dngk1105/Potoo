-- Lane 5: "turns" mode. One round per slot, one person per round, in the order of the slots.
insert into auth.users (id, email)
  select ('15750000-0000-4000-8000-00000000000' || n)::uuid, 'l5-' || n || '@example.invalid'
  from generate_series(1, 3) n;

create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('15750000-0000-4000-8000-00000000000' || n)::uuid;
$$;
-- Like createDraft in "turns" mode: slot i belongs to member i % n in round i + 1.
create function pg_temp.draft(p_slots int, p_members uuid[]) returns jsonb language sql as $$
  select jsonb_build_object('version', 1, 'mode', 'turns', 'decor', '[]'::jsonb, 'slots', jsonb_agg(
    jsonb_build_object('index', i, 'layers', jsonb_build_array(jsonb_build_object('id', 'l' || i,
      'shot', jsonb_build_object('userId', p_members[i % cardinality(p_members) + 1], 'round', i + 1)))) order by i))
  from generate_series(0, p_slots - 1) i;
$$;
create function pg_temp.shot(p_session uuid, p_user uuid, p_round int, p_attempt int default 1) returns void language sql as $$
  insert into public.shots (session_id, user_id, round, attempt, storage_path)
    values (p_session, p_user, p_round, p_attempt, format('sessions/%s/%s-%s/%s.jpg', p_session, p_round, p_attempt, p_user));
$$;
create function pg_temp.pass_time() returns void language sql as $$
  update public.k407_shot_events set issued_ms = issued_ms - 20000;
$$;

do $$
declare
  a uuid := pg_temp.u(1); b uuid := pg_temp.u(2); late uuid := pg_temp.u(3);
  ab uuid[] := array[a, b];
  pin text; room uuid; frame uuid; ses uuid; r jsonb; v_strip uuid;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(0, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  insert into public.assets (kind, name, storage_path, visibility, manifest) values ('frame', 'F4', 'x', 'public',
    '{"version":1,"slots":[{},{},{},{}]}') returning id into frame;
  room := public.k405_create_room(a, pin, '', '', '{"approveJoins":false}');
  perform public.k405_join_room(b, room, null);
  r := public.k405_patch_room(a, room, jsonb_build_object('frameId', frame, 'mode', 'turns'));
  if r->>'mode' <> 'turns' then raise exception 'Mode turns refused: %', r; end if;
  if public.k405_patch_room(a, room, jsonb_build_object('mode', 'solo'))->>'code' <> 'INVALID_REQUEST' then
    raise exception 'Unknown mode accepted';
  end if;
  perform public.k405_patch_room(a, room, jsonb_build_object('stripDraft', pg_temp.draft(4, ab)));

  -- Draft rules: one round per slot, evenly shared out, one layer per round.
  if public.k407_draft_rounds(pg_temp.draft(4, ab), 'turns', 4, ab) is distinct from 4
     or public.k407_draft_rounds(pg_temp.draft(4, ab), 'per-person', 4, ab) is not null
     or public.k407_draft_rounds(pg_temp.draft(4, ab), 'turns', 4, ab || late) is not null
     or public.k407_draft_rounds(pg_temp.draft(4, array[a, a]), 'turns', 4, ab) is not null
     or public.k407_draft_rounds(jsonb_set(pg_temp.draft(4, ab), '{slots,1,layers,0,shot,round}', '1'), 'turns', 4, ab) is not null then
    raise exception 'Turns draft rules wrong';
  end if;

  r := public.k407_start_session(a, room, 1, ab);
  if r->>'code' <> 'OK' or r->>'rounds' <> '4' then raise exception 'Start: %', r; end if;
  ses := (r->>'sessionId')::uuid;

  -- Round 1 is a's alone: b may not take it, and a's shot completes it.
  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 1, 6000);
  begin
    perform pg_temp.shot(ses, b, 1); raise exception 'Shot out of turn accepted';
  exception when object_not_in_prerequisite_state then null; end;
  if public.k407_round_complete(ses, 1) then raise exception 'Round complete without its shot'; end if;
  perform pg_temp.shot(ses, a, 1);
  if not public.k407_round_complete(ses, 1) then raise exception 'Round not complete with its only shot'; end if;

  -- Taking it again replaces that one shot; somebody joining meanwhile changes nothing.
  perform public.k405_join_room(late, room, null);
  perform pg_temp.pass_time();
  r := public.k407_retry_start_shot(a, room, ses, gen_random_uuid(), 1, 6000);
  if r->>'code' <> 'CONFLICT' then raise exception 'Complete round retried: %', r; end if;

  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 2, 6000);
  begin
    perform pg_temp.shot(ses, a, 2); raise exception 'Shot out of turn accepted (round 2)';
  exception when object_not_in_prerequisite_state then null; end;
  perform pg_temp.pass_time();
  r := public.k407_retry_start_shot(a, room, ses, gen_random_uuid(), 2, 6000);
  if r->>'code' <> 'OK' or r->>'attempt' <> '2' then raise exception 'Retry of round 2: %', r; end if;
  perform pg_temp.shot(ses, b, 2, 2);

  if public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 4, 6000)->>'code' <> 'CONFLICT' then
    raise exception 'Round skipped';
  end if;
  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 3, 6000);
  perform pg_temp.shot(ses, a, 3);
  if exists (select 1 from public.strips where session_id = ses) then raise exception 'Strip too early'; end if;
  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 4, 6000);
  perform pg_temp.shot(ses, b, 4);

  select id into v_strip from public.strips where session_id = ses;
  if v_strip is null or (select status from public.sessions where id = ses) <> 'done'
     or (select count(*) from public.strip_shots where strip_id = v_strip) <> 4
     or (select array_agg(user_id order by user_id) from public.strip_owners where strip_id = v_strip) <> ab then
    raise exception 'Turns session did not complete';
  end if;
  if (select count(*) from jsonb_array_elements((select canvas_json from public.strips where id = v_strip)->'slots') s
      where s #>> '{layers,0,shot,shotId}' is not null) <> 4 then
    raise exception 'Strip slots not filled';
  end if;

  -- A person who leaves in the middle still cancels, as in the other modes.
  perform public.k405_drop_member(room, late);
  r := public.k407_start_session(a, room, 1, ab); ses := (r->>'sessionId')::uuid;
  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 1, 0);
  perform public.k405_leave_room(b, room);
  if (select status from public.sessions where id = ses) <> 'cancelled' then
    raise exception 'Leaving did not cancel the turns session';
  end if;
end $$;
