-- E6: jobs, leases, hand-over between machines, the cap, and that no client can touch any of it.
insert into auth.users (id, email)
  select ('e6600000-0000-4000-8000-00000000000' || n)::uuid, 'e6-' || n || '@example.invalid'
  from generate_series(1, 3) n;
insert into public.rooms (id, host_id, pin)
  values ('e6610000-0000-4000-8000-000000000001', 'e6600000-0000-4000-8000-000000000001', '87654321');
insert into public.room_members (room_id, user_id)
  select 'e6610000-0000-4000-8000-000000000001', ('e6600000-0000-4000-8000-00000000000' || n)::uuid
  from generate_series(1, 2) n;
insert into public.worker_machines (id, name, key_hash) values
  ('e6620000-0000-4000-8000-000000000001', 'A', repeat('a', 64)),
  ('e6620000-0000-4000-8000-000000000002', 'B', repeat('b', 64));

do $$
declare
  room constant uuid := 'e6610000-0000-4000-8000-000000000001';
  u1 constant uuid := 'e6600000-0000-4000-8000-000000000001';
  u2 constant uuid := 'e6600000-0000-4000-8000-000000000002';
  u3 constant uuid := 'e6600000-0000-4000-8000-000000000003';
  a constant uuid := 'e6620000-0000-4000-8000-000000000001';
  b constant uuid := 'e6620000-0000-4000-8000-000000000002';
  r jsonb; job1 uuid; job2 uuid; until timestamptz;
begin
  update public.worker_jobs set machine_id = null; delete from public.worker_jobs;
  set local role service_role;

  -- Only members can ask; the cap counts every job.
  if public.k408_set_processing(room, u3, true, 10)->>'code' <> 'NOT_MEMBER' then
    raise exception 'Outsider got a job'; end if;
  r := public.k408_set_processing(room, u1, true, 1);
  job1 := (r->>'jobId')::uuid;
  if r->>'code' <> 'OK' or job1 is null then raise exception 'No job: %', r; end if;
  if public.k408_set_processing(room, u1, true, 1)->>'jobId' <> job1::text then
    raise exception 'Asking twice made a second job'; end if;
  if public.k408_set_processing(room, u2, true, 1)->>'code' <> 'FULL' then
    raise exception 'Cap ignored'; end if;
  r := public.k408_set_processing(room, u2, true, 5);
  job2 := (r->>'jobId')::uuid;
  -- now() is frozen inside the transaction: without this both jobs tie and the random id decides.
  update public.worker_jobs set created_at = created_at - interval '1 second' where id = job1;

  -- Two machines get two different jobs, and a third ask gets nothing.
  r := public.k408_worker_claim(a, 1);
  if r->>'code' <> 'OK' or r->>'userId' <> u1::text then raise exception 'A: %', r; end if;
  if public.k408_worker_claim(a, 1)->>'code' <> 'NONE' then raise exception 'A over capacity'; end if;
  r := public.k408_worker_claim(b, 2);
  if r->>'code' <> 'OK' or r->>'userId' <> u2::text then raise exception 'B: %', r; end if;
  if public.k408_worker_claim(b, 2)->>'code' <> 'NONE' then raise exception 'Nothing left'; end if;

  -- Renewing keeps the job; someone else's renew does nothing.
  if public.k408_worker_renew(a, job1) is null then raise exception 'Renew failed'; end if;
  if public.k408_worker_renew(b, job1) is not null then raise exception 'Stole by renew'; end if;

  -- A silent machine loses its job to the other one.
  update public.worker_jobs set lease_expires_at = now() - interval '1 second' where id = job1;
  r := public.k408_worker_claim(b, 2);
  if r->>'jobId' <> job1::text then raise exception 'Not handed over: %', r; end if;
  if public.k408_worker_renew(a, job1) is not null then raise exception 'Old owner renewed'; end if;

  -- Release frees a job at once, and only for its owner.
  perform public.k408_worker_release(a, job2);
  if (select machine_id from public.worker_jobs where id = job2) is null then
    raise exception 'Release by non-owner worked'; end if;
  perform public.k408_worker_release(b, job2);
  r := public.k408_worker_claim(a, 1);
  if r->>'jobId' <> job2::text then raise exception 'Released job not free: %', r; end if;

  -- A revoked machine gets nothing and cannot renew.
  update public.worker_machines set revoked_at = now() where id = a;
  if public.k408_worker_renew(a, job2) is not null then raise exception 'Revoked renewed'; end if;
  perform public.k408_worker_release(a, job2);
  if public.k408_worker_claim(a, 1)->>'code' <> 'NONE' then raise exception 'Revoked claimed'; end if;

  -- Switching off, leaving, being kicked and the room ending all remove the job.
  perform public.k408_set_processing(room, u1, false, 5);
  if exists (select 1 from public.worker_jobs where user_id = u1) then raise exception 'Not switched off'; end if;
  perform public.k408_set_processing(room, u1, true, 5);
  update public.room_members set kicked_at = now() where room_id = room and user_id = u1;
  if exists (select 1 from public.worker_jobs where user_id = u1) then raise exception 'Kicked kept job'; end if;
  delete from public.room_members where room_id = room and user_id = u2;
  if exists (select 1 from public.worker_jobs where user_id = u2) then raise exception 'Left kept job'; end if;
  reset role;
  insert into public.room_members (room_id, user_id) values (room, u2);
  set local role service_role;
  perform public.k408_set_processing(room, u2, true, 5);
  update public.rooms set status = 'ended' where id = room;
  if exists (select 1 from public.worker_jobs where room_id = room) then raise exception 'Ended room kept job'; end if;
  reset role;

  if has_table_privilege('authenticated', 'public.worker_machines', 'select')
    or has_table_privilege('authenticated', 'public.worker_jobs', 'select')
    or has_table_privilege('anon', 'public.worker_jobs', 'select')
    or has_function_privilege('authenticated', 'public.k408_worker_claim(uuid,integer)', 'execute')
    or has_function_privilege('authenticated', 'public.k408_set_processing(uuid,uuid,boolean,integer)', 'execute')
    then raise exception 'Open to clients'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.worker_jobs'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.worker_machines'::regclass)
    then raise exception 'RLS off'; end if;
end $$;
