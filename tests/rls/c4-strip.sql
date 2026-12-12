-- C4: strips outlive rooms and accounts, saving a personal copy, daily cleanup.
insert into auth.users (id, email)
  select ('c4510000-0000-4000-8000-00000000000' || n)::uuid, 'c4-' || n || '@example.invalid'
  from generate_series(1, 4) n;
create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('c4510000-0000-4000-8000-00000000000' || n)::uuid;
$$;
-- Room n with session n of users 1 and 2, one shot each (file and mask included), and a shared strip.
-- User 3 joins later. Room 1 is the one that gets saved from, room 2 is not.
create function pg_temp.id(kind int, n int) returns uuid language sql immutable as $$
  select ('c45' || kind || '0000-0000-4000-8000-00000000000' || n)::uuid;
$$;
do $$
declare shot_id uuid; path text; r jsonb;
begin
  for n in 1..2 loop
    insert into public.rooms (id, host_id, pin) values (pg_temp.id(2, n), pg_temp.u(1), '9745000' || n);
    insert into public.room_members (room_id, user_id) values (pg_temp.id(2, n), pg_temp.u(1)), (pg_temp.id(2, n), pg_temp.u(2));
    insert into public.sessions (id, room_id, started_at) values (pg_temp.id(3, n), pg_temp.id(2, n), now());
    insert into public.room_members (room_id, user_id) values (pg_temp.id(2, n), pg_temp.u(3));
    insert into public.strips (id, session_id, kind, created_by, canvas_json)
      values (pg_temp.id(6, n), pg_temp.id(3, n), 'shared', pg_temp.u(1), '{"version":1,"n":1}');
    for m in 1..2 loop
      path := format('sessions/%s/1-1/%s', pg_temp.id(3, n), pg_temp.u(m));
      insert into public.shots (session_id, user_id, round, storage_path)
        values (pg_temp.id(3, n), pg_temp.u(m), 1, path || '.jpg') returning id into shot_id;
      insert into public.strip_shots (strip_id, shot_id) values (pg_temp.id(6, n), shot_id);
      insert into public.strip_owners (strip_id, user_id) values (pg_temp.id(6, n), pg_temp.u(m));
      insert into storage.objects (bucket_id, name, created_at) values
        ('media', path || '.jpg', now() - interval '25 hours'), ('media', path || '.mask.png', now() - interval '25 hours');
    end loop;
    insert into storage.objects (bucket_id, name, created_at) values
      ('media', 'strips/' || pg_temp.id(6, n) || '.png', now() - interval '25 hours');
  end loop;
end $$;

-- Act as a user: what they can read of the two rooms.
create function pg_temp.sees(p_user int, p_strips int, p_shots int, p_files int, p_label text)
returns void language plpgsql as $$
declare s int; h int; f int;
begin
  perform set_config('request.jwt.claim.sub', pg_temp.u(p_user)::text, true);
  set local role authenticated;
  select count(*) into s from public.strips where canvas_json ? 'n';
  select count(*) into h from public.shots;
  select count(*) into f from storage.objects where name like 'sessions/' || pg_temp.id(3, 1) || '/%';
  reset role;
  if (s, h, f) is distinct from (p_strips, p_shots, p_files) then
    raise exception '%: user % sees % strips, % shots, % files', p_label, p_user, s, h, f;
  end if;
end $$;
grant execute on function pg_temp.u(int), pg_temp.id(int, int) to authenticated;

do $$
declare copy1 uuid; copy2 uuid; r jsonb; gone text[];
begin
  perform pg_temp.sees(1, 2, 4, 4, 'start');
  perform pg_temp.sees(3, 0, 0, 0, 'late joiner');

  -- Saving ---------------------------------------------------------------------------------
  if public.k406_save_strip(pg_temp.u(3), pg_temp.id(6, 1))->>'code' <> 'FORBIDDEN' then raise exception 'Late joiner saved'; end if;
  if public.k406_save_strip(pg_temp.u(1), gen_random_uuid())->>'code' <> 'NOT_FOUND' then raise exception 'Saved nothing'; end if;
  -- Leaving the room early does not matter.
  perform public.k405_leave_room(pg_temp.u(2), pg_temp.id(2, 1));
  copy2 := (public.k406_save_strip(pg_temp.u(2), pg_temp.id(6, 1))->>'stripId')::uuid;
  copy1 := (public.k406_save_strip(pg_temp.u(1), pg_temp.id(6, 1))->>'stripId')::uuid;
  if (public.k406_save_strip(pg_temp.u(1), pg_temp.id(6, 1))->>'stripId')::uuid is distinct from copy1
     or copy1 = copy2 or copy1 is null or copy2 is null then raise exception 'Copies wrong'; end if;
  if public.k406_save_strip(pg_temp.u(1), copy1)->>'code' <> 'CONFLICT' then raise exception 'Copied a copy'; end if;
  if public.k406_save_strip(pg_temp.u(2), copy1)->>'code' <> 'FORBIDDEN' then raise exception 'Copied another person''s copy'; end if;
  if (select count(*) from public.strip_shots where strip_id = copy1) <> 2
     or (select count(*) from public.shots where storage_path like 'sessions/c453%') <> 4 then raise exception 'Copy must reuse the shots'; end if;
  perform pg_temp.sees(1, 3, 4, 4, 'after saving');

  -- Cleanup leaves everything of an open room, and of one that ended less than 24 hours ago --
  perform public.k406_cleanup();
  perform public.k407_end_room(null, pg_temp.id(2, 1));
  perform public.k407_end_room(null, pg_temp.id(2, 2));
  if (select ended_at from public.rooms where id = pg_temp.id(2, 1)) is null then raise exception 'ended_at missing'; end if;
  perform public.k406_cleanup();
  if exists (select 1 from public.k406_orphan_files() f where f like '%c45%') then raise exception 'Live file listed as orphan'; end if;
  perform pg_temp.sees(1, 3, 4, 4, 'room just ended');

  -- 24 hours later: unsaved strip 2 and its shots go, strip 1 survives as two copies ----------
  update public.rooms set ended_at = now() - interval '25 hours' where id in (pg_temp.id(2, 1), pg_temp.id(2, 2));
  perform public.k406_cleanup();
  perform pg_temp.sees(1, 1, 2, 4, 'after a day');
  perform pg_temp.sees(2, 1, 2, 4, 'after a day');
  select array_agg(f order by f) into gone from public.k406_orphan_files() f where f like '%c45%';
  if cardinality(gone) is distinct from 6 -- 2 shots and 2 masks of room 2, plus both shared exports
     or exists (select 1 from unnest(gone) g where g like 'sessions/' || pg_temp.id(3, 1) || '/%') then
    raise exception 'Orphan files: %', gone;
  end if;
  insert into storage.objects (bucket_id, name, created_at) values
    ('media', 'sessions/' || pg_temp.id(3, 1) || '/9-1/' || pg_temp.u(1) || '.jpg', now()),
    ('media', 'sessions/odd.jpg', now() - interval '9 days'),
    ('media', 'assets/c4510000-0000-4000-8000-000000000001/x.png', now() - interval '9 days');
  if (select count(*) from public.k406_orphan_files() f where f like '%c45%' or f like '%odd%') <> 6 then
    raise exception 'New, odd or asset file listed as orphan';
  end if;

  -- The room disappears: the copies still open, shots and files included ---------------------
  delete from public.rooms where id = pg_temp.id(2, 1);
  if (select session_id from public.strips where id = copy1) is not null then raise exception 'Session link kept'; end if;
  perform pg_temp.sees(1, 1, 2, 4, 'room deleted');
  perform pg_temp.sees(3, 0, 0, 0, 'room deleted');
  update public.strips set created_at = now() - interval '9 days' where id in (copy1, copy2);
  update public.shots set created_at = now() - interval '9 days';
  perform public.k406_cleanup();
  perform pg_temp.sees(1, 1, 2, 4, 'room deleted, cleaned');

  -- An account disappears: the other person's copy keeps both shots --------------------------
  delete from auth.users where id = pg_temp.u(2);
  perform public.k406_cleanup();
  perform pg_temp.sees(1, 1, 2, 4, 'account deleted');
  if exists (select 1 from public.strips where id = copy2) then raise exception 'Ownerless copy kept'; end if;
  if (select count(*) from public.shots where user_id is null and storage_path like 'sessions/c453%') <> 1 then raise exception 'Shot of a deleted account lost'; end if;

  -- The last copy goes: nothing holds the shots any more -------------------------------------
  delete from public.strips where id = copy1;
  perform public.k406_cleanup();
  if exists (select 1 from public.shots where storage_path like 'sessions/c453%') then raise exception 'Unused shots kept'; end if;

  if exists (select 1 from unnest(array['anon', 'authenticated']) role_name cross join unnest(array['public.k406_save_strip(uuid,uuid)',
      'public.k406_cleanup(interval)', 'public.k406_orphan_files(interval,integer)']) fn where has_function_privilege(role_name, fn, 'execute')) then
    raise exception 'Incorrect privileges';
  end if;
end $$;
