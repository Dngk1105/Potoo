-- K2-04: fixed sample data. `supabase db reset` loads this file after all migrations.
-- Runs as the database owner, so RLS does not apply here.
-- Do NOT use TRUNCATE: a trigger blocks it on rooms and room_members (k407_no_truncate).
--
-- Id convention (readable, fixed, reused by tests/rls/four-users.sql):
--   5eed0001-...-00000000000N  users     N: 1 An, 2 Binh, 3 Chi, 4 Duy
--   5eed0002-...-00000000000N  rooms     N: 1 R1, 2 R2
--   5eed0003-...-00000000000N  sessions  N: 1 S1 (in R1), 2 S2 (in R2)
--   5eed0005-...-00000000000N  assets    N: 1 F1 frame, 2 ST1 sticker, 3 ST2 sticker of An
--   5eed0006-...-00000000000N  strips    N: 1 T1 .. 5 T5
--
-- Roles in this seed (there is no system role; see docs/design/permissions.md):
--   An   host of R1
--   Binh member of R1 (same room as An)
--   Chi  friend of An, NOT in R1
--   Duy  stranger; host of R2 (a different room); has only a pending request to An
-- Password of every user: Password123!  (local development only)

-- 1. Users. The trigger on auth.users creates the matching profiles row.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('username', u.username, 'display_name', u.display_name),
  now(), now(), '', '', '', ''
from (values
  ('5eed0001-0000-4000-8000-000000000001'::uuid, 'an@potoo.test',   'an_host',      'An (host)'),
  ('5eed0001-0000-4000-8000-000000000002'::uuid, 'binh@potoo.test', 'binh_member',  'Binh (member)'),
  ('5eed0001-0000-4000-8000-000000000003'::uuid, 'chi@potoo.test',  'chi_friend',   'Chi (friend)'),
  ('5eed0001-0000-4000-8000-000000000004'::uuid, 'duy@potoo.test',  'duy_stranger', 'Duy (stranger)')
) as u (id, email, username, display_name);

-- Email/password sign-in needs an identity row too.
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now(), now(), now()
from auth.users u
where u.id in (
  '5eed0001-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000002',
  '5eed0001-0000-4000-8000-000000000003', '5eed0001-0000-4000-8000-000000000004');

-- 1b. Hidden copies of the four for parallel e2e workers: w1-an@potoo.test ... w7-duy@potoo.test.
-- Same display names, none of the rooms, friends or shots below, so each worker starts clean.
-- Not shown on the login page; `/login?sample=<email>` shows one of them (sample sign-in only).
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000',
  ('5eed0002-0000-4000-8000-0000000000' || lpad((w * 10 + r.n)::text, 2, '0'))::uuid,
  'authenticated', 'authenticated', 'w' || w || '-' || r.name || '@potoo.test',
  extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('username', 'w' || w || '_' || r.username, 'display_name', r.display_name),
  now(), now(), '', '', '', ''
from generate_series(1, 7) as w,
  (values (1, 'an', 'an_host', 'An (host)'), (2, 'binh', 'binh_member', 'Binh (member)'),
          (3, 'chi', 'chi_friend', 'Chi (friend)'), (4, 'duy', 'duy_stranger', 'Duy (stranger)'))
    as r (n, name, username, display_name);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now(), now(), now()
from auth.users u
where u.email like 'w_-%@potoo.test';

-- 2. Friendships: An-Chi accepted; Duy -> An still pending (pending is not a friend).
insert into public.friendships (requester_id, addressee_id, status) values
  ('5eed0001-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000003', 'accepted'),
  ('5eed0001-0000-4000-8000-000000000004', '5eed0001-0000-4000-8000-000000000001', 'pending');

-- 3. Assets: two system assets (owner null, public) and one private sticker of An.
insert into public.assets (id, owner_id, kind, name, storage_path, manifest, visibility) values
  ('5eed0005-0000-4000-8000-000000000001', null, 'frame', 'Classic 2-slot',
   'assets/system/5eed0005-0000-4000-8000-000000000001.png',
   '{"version":1,"width":600,"height":1800,"overlay":"assets/system/5eed0005-0000-4000-8000-000000000001.png","slots":[{"x":30,"y":30,"width":540,"height":810,"radius":16},{"x":30,"y":900,"width":540,"height":810,"radius":16}]}'::jsonb,
   'public'),
  ('5eed0005-0000-4000-8000-000000000002', null, 'sticker', 'Star',
   'assets/system/5eed0005-0000-4000-8000-000000000002.png', '{"version":1}'::jsonb, 'public'),
  ('5eed0005-0000-4000-8000-000000000003', '5eed0001-0000-4000-8000-000000000001', 'sticker', 'An private sticker',
   'assets/5eed0001-0000-4000-8000-000000000001/5eed0005-0000-4000-8000-000000000003.png',
   '{"version":1}'::jsonb, 'private');

-- 4. Rooms. The host also has a room_members row (is_room_member relies on it).
insert into public.rooms (id, host_id, pin, status, frame_id) values
  ('5eed0002-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000001', '111111', 'open',
   '5eed0005-0000-4000-8000-000000000001'),
  ('5eed0002-0000-4000-8000-000000000002', '5eed0001-0000-4000-8000-000000000004', '222222', 'open', null);

-- created_at is the join time; An joins first.
insert into public.room_members (room_id, user_id, slot_index, created_at) values
  ('5eed0002-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000001', 0, now() - interval '50 minutes'),
  ('5eed0002-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000002', 1, now() - interval '49 minutes'),
  ('5eed0002-0000-4000-8000-000000000002', '5eed0001-0000-4000-8000-000000000004', 0, now() - interval '30 minutes');

insert into public.sessions (id, room_id, frame_id, started_at) values
  ('5eed0003-0000-4000-8000-000000000001', '5eed0002-0000-4000-8000-000000000001',
   '5eed0005-0000-4000-8000-000000000001', now() - interval '45 minutes'),
  ('5eed0003-0000-4000-8000-000000000002', '5eed0002-0000-4000-8000-000000000002', null, now() - interval '25 minutes');

-- 5. Five sample shots (paths follow database.md section 4).
insert into public.shots (session_id, user_id, round, storage_path) values
  ('5eed0003-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000001', 0,
   'sessions/5eed0003-0000-4000-8000-000000000001/0/5eed0001-0000-4000-8000-000000000001.jpg'),
  ('5eed0003-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000002', 0,
   'sessions/5eed0003-0000-4000-8000-000000000001/0/5eed0001-0000-4000-8000-000000000002.jpg'),
  ('5eed0003-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000001', 1,
   'sessions/5eed0003-0000-4000-8000-000000000001/1/5eed0001-0000-4000-8000-000000000001.jpg'),
  ('5eed0003-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000002', 1,
   'sessions/5eed0003-0000-4000-8000-000000000001/1/5eed0001-0000-4000-8000-000000000002.jpg'),
  ('5eed0003-0000-4000-8000-000000000002', '5eed0001-0000-4000-8000-000000000004', 0,
   'sessions/5eed0003-0000-4000-8000-000000000002/0/5eed0001-0000-4000-8000-000000000004.jpg');

-- 6. Strips. Only owners see a strip (C4); the visibility levels below no longer widen access.
--   T1, T3 shared, owners An and Binh
--   T2, T5 personal, owner An
--   T4     personal, owner Duy (room R2)
insert into public.strips (id, session_id, kind, created_by, canvas_json, export_path, share_token) values
  ('5eed0006-0000-4000-8000-000000000001', '5eed0003-0000-4000-8000-000000000001', 'shared',
   '5eed0001-0000-4000-8000-000000000001', '{"version":1}'::jsonb,
   'strips/5eed0006-0000-4000-8000-000000000001.png', null),
  ('5eed0006-0000-4000-8000-000000000002', '5eed0003-0000-4000-8000-000000000001', 'personal',
   '5eed0001-0000-4000-8000-000000000001', '{"version":1}'::jsonb,
   'strips/5eed0006-0000-4000-8000-000000000002.png', null),
  ('5eed0006-0000-4000-8000-000000000003', '5eed0003-0000-4000-8000-000000000001', 'shared',
   '5eed0001-0000-4000-8000-000000000002', '{"version":1}'::jsonb,
   'strips/5eed0006-0000-4000-8000-000000000003.png', repeat('ab', 32)),
  ('5eed0006-0000-4000-8000-000000000004', '5eed0003-0000-4000-8000-000000000002', 'personal',
   '5eed0001-0000-4000-8000-000000000004', '{"version":1}'::jsonb,
   'strips/5eed0006-0000-4000-8000-000000000004.png', null),
  ('5eed0006-0000-4000-8000-000000000005', '5eed0003-0000-4000-8000-000000000001', 'personal',
   '5eed0001-0000-4000-8000-000000000001', '{"version":1}'::jsonb,
   'strips/5eed0006-0000-4000-8000-000000000005.png', null);

insert into public.strip_owners (strip_id, user_id, visibility) values
  ('5eed0006-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000001', 'friends'),
  ('5eed0006-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000002', 'session'),
  ('5eed0006-0000-4000-8000-000000000002', '5eed0001-0000-4000-8000-000000000001', 'friends'),
  ('5eed0006-0000-4000-8000-000000000003', '5eed0001-0000-4000-8000-000000000001', 'link'),
  ('5eed0006-0000-4000-8000-000000000003', '5eed0001-0000-4000-8000-000000000002', 'link'),
  ('5eed0006-0000-4000-8000-000000000004', '5eed0001-0000-4000-8000-000000000004', 'session'),
  ('5eed0006-0000-4000-8000-000000000005', '5eed0001-0000-4000-8000-000000000001', 'private');

-- 7. Social: Binh hearts and comments on T1; Chi (friend) hearts and comments on T2.
insert into public.reactions (strip_id, user_id, type) values
  ('5eed0006-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000002', 'heart'),
  ('5eed0006-0000-4000-8000-000000000002', '5eed0001-0000-4000-8000-000000000003', 'heart');

insert into public.comments (strip_id, user_id, body) values
  ('5eed0006-0000-4000-8000-000000000001', '5eed0001-0000-4000-8000-000000000002', 'Dep qua!'),
  ('5eed0006-0000-4000-8000-000000000002', '5eed0001-0000-4000-8000-000000000003', 'Xinh the!');
