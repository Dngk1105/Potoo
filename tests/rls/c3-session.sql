-- C3: start a session, rounds and attempts, automatic strip, cancelling, joining mid-round.
insert into auth.users (id, email)
  select ('c3510000-0000-4000-8000-00000000000' || n)::uuid, 'c3-' || n || '@example.invalid'
  from generate_series(1, 4) n;

create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('c3510000-0000-4000-8000-00000000000' || n)::uuid;
$$;
-- A draft like modules/strip/logic/doc.ts createDraft in per-person mode.
create function pg_temp.draft(p_slots int, p_members uuid[]) returns jsonb language sql as $$
  select jsonb_build_object('version', 1, 'mode', 'per-person', 'decor', '[]'::jsonb, 'slots', jsonb_agg(
    jsonb_build_object('index', i, 'layers', jsonb_build_array(jsonb_build_object('id', 'l' || i, 'filter', 'warm',
      'shot', jsonb_build_object('userId', p_members[i % cardinality(p_members) + 1], 'round', i / cardinality(p_members) + 1)))) order by i))
  from generate_series(0, p_slots - 1) i;
$$;
create function pg_temp.shot(p_session uuid, p_user uuid, p_round int, p_attempt int default 1) returns void language sql as $$
  insert into public.shots (session_id, user_id, round, attempt, storage_path)
    values (p_session, p_user, p_round, p_attempt, format('sessions/%s/%s-%s/%s.jpg', p_session, p_round, p_attempt, p_user));
$$;
-- Pretend the countdown of every issued event is over.
create function pg_temp.pass_time() returns void language sql as $$
  update public.k407_shot_events set issued_ms = issued_ms - 20000;
$$;

do $$
declare
  a uuid := pg_temp.u(1); b uuid := pg_temp.u(2); late uuid := pg_temp.u(3); out uuid := pg_temp.u(4);
  ab uuid[] := array[a, b];
  pin text; room uuid; frame uuid; ses uuid; r jsonb; ev uuid; req uuid; v_strip uuid; v int;
begin
  select lpad(x::text, 6, '0') into pin from generate_series(0, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 1;
  insert into public.assets (kind, name, storage_path, visibility, manifest) values ('frame', 'F4', 'x', 'public',
    '{"version":1,"slots":[{},{},{},{}]}') returning id into frame;
  room := public.k405_create_room(a, pin, '', '', '{"approveJoins":false}');
  perform public.k405_join_room(b, room, null);
  perform public.k405_patch_room(a, room, jsonb_build_object('frameId', frame));

  -- Starting -----------------------------------------------------------------------------
  if public.k407_start_session(a, room, 1, ab)->>'code' <> 'INVALID_DRAFT' then raise exception 'Started without a draft'; end if;
  perform public.k405_patch_room(a, room, jsonb_build_object('stripDraft', pg_temp.draft(4, ab)));
  if public.k407_start_session(b, room, 1, ab)->>'code' <> 'FORBIDDEN' then raise exception 'Member started'; end if;
  if public.k407_start_session(a, room, 0, ab)->>'code' <> 'STALE' then raise exception 'Old booth version accepted'; end if;
  if public.k407_start_session(a, room, 1, array[a])->>'code' <> 'STALE' then raise exception 'Wrong people accepted'; end if;
  r := public.k407_start_session(a, room, 1, ab);
  if r->>'code' <> 'OK' or r->>'rounds' <> '2' or jsonb_array_length(r->'memberIds') <> 2 then raise exception 'Start: %', r; end if;
  ses := (r->>'sessionId')::uuid;
  if public.k407_start_session(a, room, 1, ab)->>'code' <> 'CONFLICT' then raise exception 'Two sessions at once'; end if;
  if (select array_agg(user_id order by user_id) from public.session_members where session_id = ses) <> ab then raise exception 'Session members'; end if;

  -- Draft rules: 3 people do not fit 4 slots; a duplicate, a stranger or junk is refused.
  if public.k407_draft_rounds(pg_temp.draft(4, ab), 'per-person', 4, ab || late) is not null
     or public.k407_draft_rounds(pg_temp.draft(4, array[a, late]), 'per-person', 4, ab) is not null
     or public.k407_draft_rounds(pg_temp.draft(2, ab), 'per-person', 4, ab) is not null
     or public.k407_draft_rounds(jsonb_set(pg_temp.draft(4, ab), '{slots,0,layers,0,shot,round}', '2'), 'per-person', 4, ab) is not null
     or public.k407_draft_rounds(jsonb_set(pg_temp.draft(4, ab), '{slots,0,layers,0,shot}', 'null'), 'per-person', 4, ab) is not null
     or public.k407_draft_rounds('{"mode":"per-person","slots":"x"}', 'per-person', 4, ab) is not null
     or public.k407_draft_rounds(pg_temp.draft(4, ab), 'shared', 4, ab) is not null
     or public.k407_draft_rounds(null, 'per-person', 4, ab) is not null
     or public.k407_draft_rounds('{"mode":"shared","slots":[{"layers":[
          {"shot":{"userId":"c3510000-0000-4000-8000-000000000001","round":1}},
          {"shot":{"userId":"c3510000-0000-4000-8000-000000000002","round":1}}]}]}', 'shared', 1, ab) is distinct from 1 then
    raise exception 'Draft rules wrong';
  end if;

  -- Round 1, and someone joins in the middle ----------------------------------------------
  if public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 0, 6000)->>'code' <> 'INVALID_REQUEST'
     or public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 3, 6000)->>'code' <> 'INVALID_REQUEST'
     or public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 2, 6000)->>'code' <> 'CONFLICT' then
    raise exception 'Wrong round accepted';
  end if;
  r := public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 1, 6000);
  if r->>'code' <> 'OK' or r->>'attempt' <> '1' then raise exception 'Issue: %', r; end if;
  ev := (r->>'eventId')::uuid;
  perform public.k405_join_room(late, room, null, 'Den muon');
  perform public.k405_join_room(late, room, null, 'Doi ten');
  if public.k407_claim_start_shot_v2(b, room, ev, gen_random_uuid())->>'code' <> 'OK' then raise exception 'Join broke the round'; end if;
  if public.k407_claim_start_shot_v2(late, room, ev, gen_random_uuid())->>'code' <> 'FORBIDDEN'
     or public.k407_claim_start_shot(late, room, ev)->>'code' <> 'FORBIDDEN' then raise exception 'Late joiner took part'; end if;
  if public.k405_drop_member(room, late)->>'code' <> 'OK'
     or public.k407_claim_start_shot_v2(a, room, ev, gen_random_uuid())->>'code' <> 'OK' then raise exception 'Outsider leaving broke the round'; end if;
  perform public.k405_join_room(late, room, null);
  begin
    perform pg_temp.shot(ses, late, 1); raise exception 'Outsider shot accepted';
  exception when object_not_in_prerequisite_state then null; end;
  begin
    perform pg_temp.shot(ses, a, 2); raise exception 'Shot of a round not started accepted';
  exception when object_not_in_prerequisite_state then null; end;
  perform pg_temp.shot(ses, a, 1);

  -- Taking a round again -------------------------------------------------------------------
  if public.k407_retry_start_shot(a, room, ses, gen_random_uuid(), 1, 6000)->>'code' <> 'CONFLICT' then raise exception 'Retry during countdown'; end if;
  perform pg_temp.pass_time();
  if public.k407_retry_start_shot(b, room, ses, gen_random_uuid(), 1, 6000)->>'code' <> 'FORBIDDEN' then raise exception 'Member retried'; end if;
  if public.k407_retry_start_shot(a, room, ses, gen_random_uuid(), 2, 6000)->>'code' <> 'CONFLICT' then raise exception 'Retry of a round not started'; end if;
  req := gen_random_uuid();
  r := public.k407_retry_start_shot(a, room, ses, req, 1, 6000);
  if r->>'code' <> 'OK' or r->>'attempt' <> '2' then raise exception 'Retry: %', r; end if;
  if public.k407_retry_start_shot(a, room, ses, req, 1, 6000) <> r then raise exception 'Retry not idempotent'; end if;
  if exists (select 1 from public.shots where session_id = ses) then raise exception 'Old shots kept'; end if;
  if public.k407_claim_start_shot_v2(b, room, ev, gen_random_uuid())->>'code' <> 'STALE' then raise exception 'Old attempt claimed'; end if;
  begin
    perform pg_temp.shot(ses, b, 1, 1); raise exception 'Late shot of the old attempt accepted';
  exception when object_not_in_prerequisite_state then null; end;

  -- All shots arrive: one strip, in the same transaction -----------------------------------
  perform pg_temp.shot(ses, a, 1, 2); perform pg_temp.shot(ses, b, 1, 2);
  if public.k407_retry_start_shot(a, room, ses, gen_random_uuid(), 1, 0)->>'code' <> 'CONFLICT' then raise exception 'Complete round retried'; end if;
  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 2, 6000);
  perform pg_temp.shot(ses, a, 2);
  if exists (select 1 from public.strips where session_id = ses) then raise exception 'Strip too early'; end if;
  perform pg_temp.shot(ses, b, 2);
  select count(*) into v from public.strips where session_id = ses and kind = 'shared' and created_by = a;
  select id into v_strip from public.strips where session_id = ses;
  if v <> 1 or (select status from public.sessions where id = ses) <> 'done'
     or (select ended_at from public.sessions where id = ses) is null
     or (select count(*) from public.strip_shots where strip_id = v_strip) <> 4
     or (select array_agg(user_id order by user_id) from public.strip_owners where strip_id = v_strip) <> ab then
    raise exception 'Session did not complete';
  end if;
  select canvas_json into r from public.strips where id = v_strip;
  if r #- '{slots}' <> pg_temp.draft(4, ab) #- '{slots}'
     or (select count(*) from jsonb_array_elements(r->'slots') with ordinality s(slot, n)
         join public.shots sh on sh.id = (slot #>> '{layers,0,shot,shotId}')::uuid
           and sh.user_id = (slot #>> '{layers,0,shot,userId}')::uuid
           and sh.round = (slot #>> '{layers,0,shot,round}')::int
         where (slot->>'index')::int = n - 1 and slot #>> '{layers,0,filter}' = 'warm') <> 4 then
    raise exception 'Canvas wrong: %', r;
  end if;
  begin
    update public.sessions set status = 'running' where id = ses; raise exception 'Session reopened';
  exception when object_not_in_prerequisite_state then null; end;

  -- The 4th retake of a round cancels the session; earlier strips stay ----------------------
  perform public.k405_drop_member(room, late);
  r := public.k407_start_session(a, room, 1, ab); ses := (r->>'sessionId')::uuid;
  if r->>'code' <> 'OK' then raise exception 'Second session: %', r; end if;
  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 1, 0);
  for i in 1..3 loop
    perform pg_temp.pass_time();
    r := public.k407_retry_start_shot(a, room, ses, gen_random_uuid(), 1, 0);
    if r->>'code' <> 'OK' or r->>'attempt' <> (i + 1)::text then raise exception 'Retake %: %', i, r; end if;
  end loop;
  perform pg_temp.shot(ses, a, 1, 4);
  r := public.k407_retry_start_shot(a, room, ses, gen_random_uuid(), 1, 0);
  if r->>'code' <> 'CANCELLED' or (select status from public.sessions where id = ses) <> 'cancelled'
     or exists (select 1 from public.shots where session_id = ses)
     or exists (select 1 from public.strips where session_id = ses)
     or not exists (select 1 from public.strips where id = v_strip) then
    raise exception 'Fourth retake: %', r;
  end if;

  -- An event nobody picked up is reissued without counting as a failure ---------------------
  ses := (public.k407_start_session(a, room, 1, ab)->>'sessionId')::uuid;
  perform public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 1, 0);
  update public.k407_shot_events set expires_ms = 0 where session_id = ses;
  r := public.k407_issue_start_shot(a, room, ses, gen_random_uuid(), 1, 0);
  if r->>'code' <> 'OK' or r->>'attempt' <> '1' then raise exception 'Reissue: %', r; end if;

  -- Someone in the session leaves, or the host ends it: cancelled ----------------------------
  perform pg_temp.shot(ses, a, 1);
  r := public.k405_leave_room(b, room); -- call first, then check: one statement sees one snapshot
  if r->>'left' is distinct from 'true' or (select status from public.sessions where id = ses) <> 'cancelled'
     or exists (select 1 from public.shots where session_id = ses) then raise exception 'Leaving did not cancel'; end if;
  perform public.k405_join_room(b, room, null);
  ses := (public.k407_start_session(a, room, 1, ab)->>'sessionId')::uuid;
  perform public.k405_block(a, room, b);
  if (select status from public.sessions where id = ses) <> 'cancelled' then raise exception 'Block did not cancel'; end if;
  perform public.k405_join_room(late, room, null);
  perform public.k405_patch_room(a, room, jsonb_build_object('stripDraft', pg_temp.draft(4, array[a, late])));
  ses := (public.k407_start_session(a, room, 1, array[late, a])->>'sessionId')::uuid;
  perform public.k407_end_session(a, ses);
  if (select status from public.sessions where id = ses) <> 'cancelled' then raise exception 'End did not cancel'; end if;
  ses := (public.k407_start_session(a, room, 1, array[a, late])->>'sessionId')::uuid;
  delete from auth.users where id = late;
  if (select status from public.sessions where id = ses) <> 'cancelled' then raise exception 'Deleted account did not cancel'; end if;

  if exists (select 1 from unnest(array['anon', 'authenticated']) role_name cross join unnest(array[
      'public.k407_start_session(uuid,uuid,integer,uuid[])', 'public.k407_retry_start_shot(uuid,uuid,uuid,uuid,integer,integer)']) fn
      where has_function_privilege(role_name, fn, 'execute'))
     or has_column_privilege('authenticated', 'public.sessions', 'strip_draft', 'insert')
     or has_column_privilege('authenticated', 'public.sessions', 'started_at', 'insert') then
    raise exception 'Incorrect privileges';
  end if;
end $$;
