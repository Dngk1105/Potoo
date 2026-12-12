-- K2-05: RLS test with the 4 sample users of supabase/seed.sql.
-- Precondition: `npx supabase db reset` (migrations + seed). Run with: npm run test:rls
-- The runner wraps this file in a transaction and rolls back, so nothing is kept.
-- Any failed expectation raises an exception, so psql exits non-zero.
--
-- Who is who (see seed.sql): AN host of R1, BINH member of R1, CHI friend of An outside R1,
-- DUY stranger and host of R2. Strips T1..T5, rooms R1..R2, sessions S1..S2, assets F1, ST1, ST2.

begin;

create function pg_temp.id(p text) returns uuid language sql immutable as $$
  select case p
    when 'AN'   then '5eed0001-0000-4000-8000-000000000001'
    when 'BINH' then '5eed0001-0000-4000-8000-000000000002'
    when 'CHI'  then '5eed0001-0000-4000-8000-000000000003'
    when 'DUY'  then '5eed0001-0000-4000-8000-000000000004'
    when 'R1'   then '5eed0002-0000-4000-8000-000000000001'
    when 'R2'   then '5eed0002-0000-4000-8000-000000000002'
    when 'S1'   then '5eed0003-0000-4000-8000-000000000001'
    when 'S2'   then '5eed0003-0000-4000-8000-000000000002'
    when 'F1'   then '5eed0005-0000-4000-8000-000000000001'
    when 'ST1'  then '5eed0005-0000-4000-8000-000000000002'
    when 'ST2'  then '5eed0005-0000-4000-8000-000000000003'
    when 'FR2'  then '5eed0005-0000-4000-8000-0000000000f2'
    when 'FR4'  then '5eed0005-0000-4000-8000-0000000000f4'
    when 'FR5'  then '5eed0005-0000-4000-8000-0000000000f5'
    when 'T1'   then '5eed0006-0000-4000-8000-000000000001'
    when 'T2'   then '5eed0006-0000-4000-8000-000000000002'
    when 'T3'   then '5eed0006-0000-4000-8000-000000000003'
    when 'T4'   then '5eed0006-0000-4000-8000-000000000004'
    when 'T5'   then '5eed0006-0000-4000-8000-000000000005'
  end::uuid;
$$;

-- Storage path and manifest of a private frame that is_valid_frame (E7) accepts.
create function pg_temp.frame_path(p_owner text, p_frame text) returns text language sql immutable as $$
  select 'assets/' || pg_temp.id(p_owner) || '/' || pg_temp.id(p_frame) || '.png';
$$;
create function pg_temp.frame_manifest(p_owner text, p_frame text) returns jsonb language sql immutable as $$
  select jsonb_build_object('version', 1, 'width', 600, 'height', 900, 'overlay', pg_temp.frame_path(p_owner, p_frame),
    'slots', jsonb_build_array(jsonb_build_object('x', 0, 'y', 0, 'width', 600, 'height', 900, 'radius', 0)));
$$;

-- Read check: act as p_user, run a select, compare the row count.
-- p_user = null acts as nobody (auth.uid() is null).
create function pg_temp.check_read(p_label text, p_user text, p_sql text, p_expected bigint)
returns void language plpgsql as $$
declare actual bigint;
begin
  perform set_config('request.jwt.claim.sub', coalesce(pg_temp.id(p_user)::text, ''), true);
  begin
    execute 'select count(*) from (' || p_sql || ') q' into actual;
  exception when insufficient_privilege then
    actual := 0; -- no table privilege (e.g. anon) also means no data is returned
  end;
  if actual is distinct from p_expected then
    raise exception 'FAIL [%] as %: expected % rows, got %', p_label, coalesce(p_user, 'nobody'), p_expected, actual;
  end if;
end $$;

-- Write check: act as p_user, run a statement, compare affected rows.
-- Being blocked by RLS or a missing privilege (SQLSTATE 42501) counts as 0 rows.
create function pg_temp.check_write(p_label text, p_user text, p_sql text, p_expected int)
returns void language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', coalesce(pg_temp.id(p_user)::text, ''), true);
  begin
    execute p_sql;
    get diagnostics n = row_count;
  exception when insufficient_privilege then
    n := 0;
  end;
  if n is distinct from p_expected then
    raise exception 'FAIL [%] as %: expected % rows written, got %', p_label, p_user, p_expected, n;
  end if;
end $$;

create function pg_temp.check_true(p_label text, p_actual boolean, p_expected boolean)
returns void language plpgsql as $$
begin
  if p_actual is distinct from p_expected then
    raise exception 'FAIL [%]: expected %, got %', p_label, p_expected, p_actual;
  end if;
end $$;

-- Sanity: the seed is loaded.
do $$
begin
  if (select count(*) from public.profiles where id::text like '5eed0001-%') <> 4
     or (select count(*) from public.strips where id::text like '5eed0006-%') <> 5 then
    raise exception 'Seed not loaded. Run: npx supabase db reset';
  end if;
end $$;

-- Storage rows used by the Storage cases (the seed has no files, only table rows).
insert into storage.objects (bucket_id, name) values
  ('media', 'sessions/' || pg_temp.id('S1') || '/0/' || pg_temp.id('AN') || '.jpg'),
  ('media', 'sessions/' || pg_temp.id('S2') || '/0/' || pg_temp.id('DUY') || '.jpg'),
  ('media', 'strips/' || pg_temp.id('T1') || '.png'),
  ('media', 'strips/' || pg_temp.id('T5') || '.png'),
  ('media', 'assets/' || pg_temp.id('AN') || '/' || pg_temp.id('ST2') || '.png'),
  ('media', 'assets/system/' || pg_temp.id('F1') || '.png');

-- ---------------------------------------------------------------------------------------
-- A. Helper functions (run as the owner, explicit user argument)
-- ---------------------------------------------------------------------------------------
select pg_temp.check_true('A01 host is host', public.is_room_host(pg_temp.id('R1'), pg_temp.id('AN')), true);
select pg_temp.check_true('A02 member is not host', public.is_room_host(pg_temp.id('R1'), pg_temp.id('BINH')), false);
select pg_temp.check_true('A03 member in room', public.is_room_member(pg_temp.id('R1'), pg_temp.id('BINH')), true);
select pg_temp.check_true('A04 friend not in room', public.is_room_member(pg_temp.id('R1'), pg_temp.id('CHI')), false);
select pg_temp.check_true('A05 stranger not in room', public.is_room_member(pg_temp.id('R1'), pg_temp.id('DUY')), false);
select pg_temp.check_true('A06 friends (a,b)', public.are_friends(pg_temp.id('AN'), pg_temp.id('CHI')), true);
select pg_temp.check_true('A07 friends (b,a)', public.are_friends(pg_temp.id('CHI'), pg_temp.id('AN')), true);
select pg_temp.check_true('A08 pending is not friend', public.are_friends(pg_temp.id('AN'), pg_temp.id('DUY')), false);
select pg_temp.check_true('A09 session member', public.is_session_member(pg_temp.id('S1'), pg_temp.id('BINH')), true);
select pg_temp.check_true('A10 not session member', public.is_session_member(pg_temp.id('S1'), pg_temp.id('DUY')), false);
select pg_temp.check_true('A11 no identity sees nothing', public.can_view_strip(pg_temp.id('T1'), null), false);

-- ---------------------------------------------------------------------------------------
-- B. Strip visibility matrix: owners only, whatever strip_owners.visibility says
-- ---------------------------------------------------------------------------------------
set local role authenticated;

do $$
declare r record;
begin
  for r in select * from (values
    ('T1','AN',1),('T1','BINH',1),('T1','CHI',0),('T1','DUY',0),
    ('T2','AN',1),('T2','BINH',0),('T2','CHI',0),('T2','DUY',0),
    ('T3','AN',1),('T3','BINH',1),('T3','CHI',0),('T3','DUY',0),
    ('T4','AN',0),('T4','BINH',0),('T4','CHI',0),('T4','DUY',1),
    ('T5','AN',1),('T5','BINH',0),('T5','CHI',0),('T5','DUY',0)
  ) as v (strip, usr, expected)
  loop
    perform pg_temp.check_read('B strip ' || r.strip, r.usr,
      format('select 1 from public.strips where id = pg_temp.id(%L)', r.strip), r.expected);
    perform pg_temp.check_read('B strip_owners of ' || r.strip, r.usr,
      format('select 1 from public.strip_owners where strip_id = pg_temp.id(%L)', r.strip),
      -- T1 and T3 have two owner rows, the others one; a viewer who cannot see the strip sees none.
      case when r.expected = 1 then (case r.strip when 'T1' then 2 when 'T3' then 2 else 1 end) else 0 end);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------
-- C. Whole-table reads per user
-- ---------------------------------------------------------------------------------------
-- profiles: everybody signed in sees the 4 sample users (friend search).
select pg_temp.check_read('C01 profiles', u, $q$select 1 from public.profiles where id::text like '5eed0001-%'$q$, 4)
  from unnest(array['AN','BINH','CHI','DUY']) u;

-- rooms, members, sessions, shots: only rooms you belong to.
select pg_temp.check_read('C02 rooms ' || u, u, 'select 1 from public.rooms', e)
  from (values ('AN',1),('BINH',1),('CHI',0),('DUY',1)) v(u,e);
select pg_temp.check_read('C03 room_members ' || u, u, 'select 1 from public.room_members', e)
  from (values ('AN',2),('BINH',2),('CHI',0),('DUY',1)) v(u,e);
select pg_temp.check_read('C04 sessions ' || u, u, 'select 1 from public.sessions', e)
  from (values ('AN',1),('BINH',1),('CHI',0),('DUY',1)) v(u,e);
select pg_temp.check_read('C05 shots ' || u, u, 'select 1 from public.shots', e)
  from (values ('AN',4),('BINH',4),('CHI',0),('DUY',1)) v(u,e);
select pg_temp.check_read('C06 R1 hidden from stranger', 'DUY', $q$select 1 from public.rooms where id = pg_temp.id('R1')$q$, 0);

select pg_temp.check_read('C06b session_members ' || u, u, 'select 1 from public.session_members', e)
  from (values ('AN',2),('BINH',2),('CHI',0),('DUY',1)) v(u,e);

-- strips, strip_owners, reactions, comments follow can_view_strip.
select pg_temp.check_read('C07 strips ' || u, u, 'select 1 from public.strips', e)
  from (values ('AN',4),('BINH',2),('CHI',0),('DUY',1)) v(u,e);
select pg_temp.check_read('C08 reactions ' || u, u, 'select 1 from public.reactions', e)
  from (values ('AN',2),('BINH',1),('CHI',0),('DUY',0)) v(u,e);
select pg_temp.check_read('C09 comments ' || u, u, 'select 1 from public.comments', e)
  from (values ('AN',2),('BINH',1),('CHI',0),('DUY',0)) v(u,e);

-- friendships: only your own rows. assets: public ones plus your own private ones.
select pg_temp.check_read('C10 friendships ' || u, u, 'select 1 from public.friendships', e)
  from (values ('AN',2),('BINH',0),('CHI',1),('DUY',1)) v(u,e);
select pg_temp.check_read('C11 assets ' || u, u, $q$select 1 from public.assets where id::text like '5eed%'$q$, e)
  from (values ('AN',3),('BINH',2),('CHI',2),('DUY',2)) v(u,e);
select pg_temp.check_read('C12 private asset hidden', 'BINH', $q$select 1 from public.assets where id = pg_temp.id('ST2')$q$, 0);

-- ---------------------------------------------------------------------------------------
-- D. Storage (bucket media): read through the same helper functions
-- ---------------------------------------------------------------------------------------
select pg_temp.check_read('D01 shot in S1', u, format($q$select 1 from storage.objects where bucket_id = 'media'
    and name = 'sessions/%s/0/%s.jpg'$q$, pg_temp.id('S1'), pg_temp.id('AN')), e)
  from (values ('AN',1),('BINH',1),('CHI',0),('DUY',0)) v(u,e);
select pg_temp.check_read('D02 shot in S2', u, format($q$select 1 from storage.objects where bucket_id = 'media'
    and name = 'sessions/%s/0/%s.jpg'$q$, pg_temp.id('S2'), pg_temp.id('DUY')), e)
  from (values ('AN',0),('BINH',0),('CHI',0),('DUY',1)) v(u,e);
select pg_temp.check_read('D03 export of T1', u, format($q$select 1 from storage.objects where bucket_id = 'media'
    and name = 'strips/%s.png'$q$, pg_temp.id('T1')), e)
  from (values ('AN',1),('BINH',1),('CHI',0),('DUY',0)) v(u,e);
select pg_temp.check_read('D04 export of T5 (private)', u, format($q$select 1 from storage.objects where bucket_id = 'media'
    and name = 'strips/%s.png'$q$, pg_temp.id('T5')), e)
  from (values ('AN',1),('BINH',0),('CHI',0),('DUY',0)) v(u,e);
select pg_temp.check_read('D05 private asset file', u, format($q$select 1 from storage.objects where bucket_id = 'media'
    and name = 'assets/%s/%s.png'$q$, pg_temp.id('AN'), pg_temp.id('ST2')), e)
  from (values ('AN',1),('BINH',0),('CHI',0),('DUY',0)) v(u,e);
select pg_temp.check_read('D06 system asset file', u, format($q$select 1 from storage.objects where bucket_id = 'media'
    and name = 'assets/system/%s.png'$q$, pg_temp.id('F1')), 1)
  from unnest(array['AN','BINH','CHI','DUY']) u;

-- ---------------------------------------------------------------------------------------
-- E. Unauthorized writes must change 0 rows; legitimate writes must change 1 row
-- ---------------------------------------------------------------------------------------
-- rooms and room_members: clients cannot update, join or leave directly (server RPC only).
select pg_temp.check_write('E01 host cannot update room directly', 'AN', $q$update public.rooms set status = 'locked' where id = pg_temp.id('R1')$q$, 0);
select pg_temp.check_write('E02 member cannot lock room', 'BINH', $q$update public.rooms set status = 'locked' where id = pg_temp.id('R1')$q$, 0);
select pg_temp.check_write('E03 stranger cannot join R1', 'DUY', format($q$insert into public.room_members (room_id, user_id) values (%L, %L)$q$, pg_temp.id('R1'), pg_temp.id('DUY')), 0);
select pg_temp.check_write('E04 cannot add someone else', 'CHI', format($q$insert into public.room_members (room_id, user_id) values (%L, %L)$q$, pg_temp.id('R2'), pg_temp.id('BINH')), 0);
select pg_temp.check_write('E05 host cannot kick directly', 'AN', $q$update public.room_members set kicked_at = now() where user_id = pg_temp.id('BINH')$q$, 0);
select pg_temp.check_write('E06 cannot leave directly', 'BINH', $q$delete from public.room_members where user_id = pg_temp.id('BINH')$q$, 0);
select pg_temp.check_write('E07 cannot create room directly', 'CHI', format($q$insert into public.rooms (host_id, pin) values (%L, '333333')$q$, pg_temp.id('CHI')), 0);
select pg_temp.check_write('E08 create room as someone else', 'CHI', format($q$insert into public.rooms (host_id, pin) values (%L, '444444')$q$, pg_temp.id('AN')), 0);

-- friendships
select pg_temp.check_write('E10 send request', 'DUY', format($q$insert into public.friendships (requester_id, addressee_id) values (%L, %L)$q$, pg_temp.id('DUY'), pg_temp.id('BINH')), 1);
select pg_temp.check_write('E11 forged accepted request', 'DUY', format($q$insert into public.friendships (requester_id, addressee_id, status) values (%L, %L, 'accepted')$q$, pg_temp.id('DUY'), pg_temp.id('CHI')), 0);
select pg_temp.check_write('E12 forged requester', 'BINH', format($q$insert into public.friendships (requester_id, addressee_id) values (%L, %L)$q$, pg_temp.id('CHI'), pg_temp.id('BINH')), 0);
select pg_temp.check_write('E13 requester cannot self-accept', 'DUY', $q$update public.friendships set status = 'accepted' where requester_id = pg_temp.id('DUY') and addressee_id = pg_temp.id('AN')$q$, 0);
select pg_temp.check_write('E14 addressee accepts', 'AN', $q$update public.friendships set status = 'accepted' where requester_id = pg_temp.id('DUY') and addressee_id = pg_temp.id('AN')$q$, 1);

-- shots
select pg_temp.check_write('E20 member uploads own shot row', 'BINH', format($q$insert into public.shots (session_id, user_id, round, storage_path) values (%1$L, %2$L, 2, 'sessions/%1$s/2/%2$s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('BINH')), 1);
select pg_temp.check_write('E20b row pointing at another file', 'BINH', format($q$insert into public.shots (session_id, user_id, round, storage_path) values (%1$L, %2$L, 3, 'sessions/%1$s/0/%3$s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('BINH'), pg_temp.id('AN')), 0);
select pg_temp.check_write('E20c path without the attempt', 'BINH', format($q$insert into public.shots (session_id, user_id, round, attempt, storage_path) values (%1$L, %2$L, 3, 2, 'sessions/%1$s/3/%2$s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('BINH')), 0);
select pg_temp.check_write('E20d path with the attempt', 'BINH', format($q$insert into public.shots (session_id, user_id, round, attempt, storage_path) values (%1$L, %2$L, 3, 2, 'sessions/%1$s/3-2/%2$s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('BINH')), 1);
select pg_temp.check_write('E23 host cannot create a running server session', 'AN', format($q$insert into public.sessions (room_id, started_at, strip_draft) values (%L, now(), '{}')$q$, pg_temp.id('R1')), 0);
select pg_temp.check_write('E24 host cannot change a session', 'AN', $q$update public.sessions set status = 'done' where id = pg_temp.id('S1')$q$, 0);
select pg_temp.check_write('E25 nobody adds a session member', 'DUY', format($q$insert into public.session_members (session_id, user_id) values (%L, %L)$q$, pg_temp.id('S1'), pg_temp.id('DUY')), 0);
select pg_temp.check_write('E21 shot as someone else', 'BINH', format($q$insert into public.shots (session_id, user_id, round, storage_path) values (%L, %L, 3, 'sessions/x/3/y.jpg')$q$, pg_temp.id('S1'), pg_temp.id('AN')), 0);
select pg_temp.check_write('E22 non-member shot', 'DUY', format($q$insert into public.shots (session_id, user_id, round, storage_path) values (%L, %L, 4, 'sessions/x/4/y.jpg')$q$, pg_temp.id('S1'), pg_temp.id('DUY')), 0);

-- strips and strip_owners: clients write only visibility / hidden_at of their own row.
select pg_temp.check_write('E30 no direct strip insert', 'AN', format($q$insert into public.strips (session_id, kind, created_by) values (%L, 'shared', %L)$q$, pg_temp.id('S1'), pg_temp.id('AN')), 0);
select pg_temp.check_write('E31 no direct strip update', 'AN', $q$update public.strips set share_token = 'x' where id = pg_temp.id('T1')$q$, 0);
select pg_temp.check_write('E32 owner changes own visibility', 'BINH', $q$update public.strip_owners set visibility = 'friends' where strip_id = pg_temp.id('T1') and user_id = pg_temp.id('BINH')$q$, 1);
select pg_temp.check_write('E33 cannot change other owner', 'BINH', $q$update public.strip_owners set visibility = 'link' where strip_id = pg_temp.id('T1') and user_id = pg_temp.id('AN')$q$, 0);
select pg_temp.check_write('E34 cannot change user_id column', 'BINH', $q$update public.strip_owners set user_id = pg_temp.id('DUY') where strip_id = pg_temp.id('T3') and user_id = pg_temp.id('BINH')$q$, 0);
select pg_temp.check_write('E35 stranger cannot change visibility', 'DUY', $q$update public.strip_owners set visibility = 'link' where strip_id = pg_temp.id('T1')$q$, 0);
select pg_temp.check_write('E36 no direct owner insert', 'BINH', format($q$insert into public.strip_owners (strip_id, user_id) values (%L, %L)$q$, pg_temp.id('T1'), pg_temp.id('DUY')), 0);

-- reactions and comments
select pg_temp.check_write('E40 viewer hearts', 'BINH', format($q$insert into public.reactions (strip_id, user_id, type) values (%L, %L, 'heart')$q$, pg_temp.id('T3'), pg_temp.id('BINH')), 1);
select pg_temp.check_write('E41 non-viewer hearts', 'DUY', format($q$insert into public.reactions (strip_id, user_id, type) values (%L, %L, 'heart')$q$, pg_temp.id('T1'), pg_temp.id('DUY')), 0);
select pg_temp.check_write('E42 delete others reaction', 'BINH', $q$delete from public.reactions where user_id = pg_temp.id('CHI')$q$, 0);
select pg_temp.check_write('E43 viewer comments', 'BINH', format($q$insert into public.comments (strip_id, user_id, body) values (%L, %L, 'hi')$q$, pg_temp.id('T1'), pg_temp.id('BINH')), 1);
select pg_temp.check_write('E44 non-viewer comments', 'DUY', format($q$insert into public.comments (strip_id, user_id, body) values (%L, %L, 'hi')$q$, pg_temp.id('T1'), pg_temp.id('DUY')), 0);
select pg_temp.check_write('E45 comment as someone else', 'BINH', format($q$insert into public.comments (strip_id, user_id, body) values (%L, %L, 'hi')$q$, pg_temp.id('T1'), pg_temp.id('AN')), 0);
select pg_temp.check_write('E46 non-owner deletes comment', 'BINH', $q$delete from public.comments where user_id = pg_temp.id('CHI')$q$, 0);
select pg_temp.check_write('E47 comment on a strip one cannot see', 'CHI', $q$delete from public.comments where user_id = pg_temp.id('CHI')$q$, 0);
select pg_temp.check_write('E48 strip owner deletes comment', 'AN', $q$delete from public.comments where user_id = pg_temp.id('BINH') and strip_id = pg_temp.id('T1')$q$, 2);

-- assets: soft delete only; only the owner edits.
-- FR2: a private frame of An, added after the read cases so C11 counts stay as seeded.
-- Since E7 an owner may only edit own private frames, not stickers.
reset role;
insert into public.assets (id, owner_id, kind, name, storage_path, manifest, visibility) values
  (pg_temp.id('FR2'), pg_temp.id('AN'), 'frame', 'An private frame',
   pg_temp.frame_path('AN', 'FR2'), pg_temp.frame_manifest('AN', 'FR2'), 'private');
set local role authenticated;
select pg_temp.check_write('E50 owner edits own frame', 'AN', $q$update public.assets set name = 'renamed' where id = pg_temp.id('FR2')$q$, 1);
select pg_temp.check_write('E50b owner cannot edit own sticker', 'AN', $q$update public.assets set name = 'renamed' where id = pg_temp.id('ST2')$q$, 0);
select pg_temp.check_write('E51 other edits asset', 'BINH', $q$update public.assets set name = 'hack' where id = pg_temp.id('FR2')$q$, 0);
select pg_temp.check_write('E52 nobody edits system asset', 'AN', $q$update public.assets set name = 'hack' where id = pg_temp.id('F1')$q$, 0);
select pg_temp.check_write('E53 hard delete not allowed', 'AN', $q$delete from public.assets where id = pg_temp.id('ST2')$q$, 0);
-- Since E7 people upload only valid private frames stored under their own folder.
select pg_temp.check_write('E54 upload own frame', 'DUY', format(
  $q$insert into public.assets (id, owner_id, kind, name, storage_path, manifest) values (%L, %L, 'frame', 'mine', %L, %L)$q$,
  pg_temp.id('FR4'), pg_temp.id('DUY'), pg_temp.frame_path('DUY', 'FR4'), pg_temp.frame_manifest('DUY', 'FR4')), 1);
select pg_temp.check_write('E54b upload own sticker', 'DUY', format(
  $q$insert into public.assets (owner_id, kind, name, storage_path) values (%L, 'sticker', 'mine', 'assets/x/y.png')$q$, pg_temp.id('DUY')), 0);
select pg_temp.check_write('E55 upload as someone else', 'DUY', format(
  $q$insert into public.assets (id, owner_id, kind, name, storage_path, manifest) values (%L, %L, 'frame', 'fake', %L, %L)$q$,
  pg_temp.id('FR5'), pg_temp.id('AN'), pg_temp.frame_path('AN', 'FR5'), pg_temp.frame_manifest('AN', 'FR5')), 0);

-- profiles
select pg_temp.check_write('E60 edit own profile', 'AN', $q$update public.profiles set display_name = 'An A' where id = pg_temp.id('AN')$q$, 1);
select pg_temp.check_write('E61 edit other profile', 'AN', $q$update public.profiles set display_name = 'x' where id = pg_temp.id('BINH')$q$, 0);

select pg_temp.check_write('E15 third party cannot unfriend', 'BINH', $q$delete from public.friendships where requester_id = pg_temp.id('AN') and addressee_id = pg_temp.id('CHI')$q$, 0);
select pg_temp.check_write('E16 friend can unfriend', 'CHI', $q$delete from public.friendships where requester_id = pg_temp.id('AN') and addressee_id = pg_temp.id('CHI')$q$, 1);

-- Storage writes
select pg_temp.check_write('E70 upload own shot', 'BINH', format($q$insert into storage.objects (bucket_id, name) values ('media', 'sessions/%s/1/%s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('BINH')), 1);
select pg_temp.check_write('E71 upload shot as someone else', 'BINH', format($q$insert into storage.objects (bucket_id, name) values ('media', 'sessions/%s/1/%s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('AN')), 0);
select pg_temp.check_write('E72 non-member uploads shot', 'DUY', format($q$insert into storage.objects (bucket_id, name) values ('media', 'sessions/%s/1/%s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('DUY')), 0);
select pg_temp.check_write('E75 export of a strip one is in', 'BINH', format($q$insert into storage.objects (bucket_id, name) values ('media', 'strips/%s.png')$q$, pg_temp.id('T3')), 1);
select pg_temp.check_write('E76 export of somebody else''s strip', 'BINH', format($q$insert into storage.objects (bucket_id, name) values ('media', 'strips/%s.png')$q$, pg_temp.id('T2')), 0);
select pg_temp.check_write('E73 upload to own asset folder', 'AN', format($q$insert into storage.objects (bucket_id, name) values ('media', 'assets/%s/%s.png')$q$, pg_temp.id('AN'), gen_random_uuid()), 1);
select pg_temp.check_write('E74 upload to other asset folder', 'CHI', format($q$insert into storage.objects (bucket_id, name) values ('media', 'assets/%s/%s.png')$q$, pg_temp.id('AN'), gen_random_uuid()), 0);

-- ---------------------------------------------------------------------------------------
-- F. Anonymous (not signed in) sees nothing
-- ---------------------------------------------------------------------------------------
reset role;
set local role anon;
select pg_temp.check_read('F01 anon ' || t, null, 'select 1 from public.' || t, 0)
  from unnest(array['profiles','friendships','assets','rooms','room_members','sessions','shots',
                    'strips','strip_owners','reactions','comments']) t;
reset role;

-- ---------------------------------------------------------------------------------------
-- G. Kicked member loses access (changes the data as the owner, then re-checks)
-- ---------------------------------------------------------------------------------------
update public.room_members set kicked_at = now()
  where room_id = pg_temp.id('R1') and user_id = pg_temp.id('BINH');
select pg_temp.check_true('G01 kicked is no member', public.is_room_member(pg_temp.id('R1'), pg_temp.id('BINH')), false);
set local role authenticated;
select pg_temp.check_read('G02 kicked cannot see room', 'BINH', 'select 1 from public.rooms', 0);
-- Binh was in session S1, so he keeps its shots and strips, but can no longer add to it.
select pg_temp.check_read('G03 kicked keeps own session shots', 'BINH', $q$select 1 from public.shots where round < 2$q$, 4);
select pg_temp.check_read('G04 kicked keeps the strips they are in', 'BINH', 'select 1 from public.strips', 2);
select pg_temp.check_write('G05 kicked cannot upload', 'BINH', format($q$insert into public.shots (session_id, user_id, round, storage_path) values (%1$L, %2$L, 9, 'sessions/%1$s/9/%2$s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('BINH')), 0);
reset role;

-- ---------------------------------------------------------------------------------------
-- H. Someone who joins the room after a session sees the session but not its shots
-- ---------------------------------------------------------------------------------------
insert into public.room_members (room_id, user_id) values (pg_temp.id('R1'), pg_temp.id('CHI'));
set local role authenticated;
select pg_temp.check_read('H01 late joiner sees the session', 'CHI', 'select 1 from public.sessions', 1);
select pg_temp.check_read('H02 late joiner sees no shots', 'CHI', 'select 1 from public.shots', 0);
select pg_temp.check_read('H03 late joiner sees no shot files', 'CHI', $q$select 1 from storage.objects where name like 'sessions/%'$q$, 0);
select pg_temp.check_read('H05 late joiner sees no strips', 'CHI', 'select 1 from public.strips', 0);
select pg_temp.check_read('H06 late joiner sees no strip files', 'CHI', $q$select 1 from storage.objects where name like 'strips/%'$q$, 0);
select pg_temp.check_write('H04 late joiner cannot upload', 'CHI', format($q$insert into storage.objects (bucket_id, name) values ('media', 'sessions/%s/1/%s.jpg')$q$, pg_temp.id('S1'), pg_temp.id('CHI')), 0);
reset role;

select 'RLS 4-user tests: all passed' as result;
rollback;
