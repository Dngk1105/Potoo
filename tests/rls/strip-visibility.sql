-- Run against an isolated or transactional database with the migration applied.
begin;
-- MIGRATION_UNDER_TEST

insert into auth.users (id, email) values
  ('a93d1000-0000-4000-8000-000000000001', 'rls-owner-a@example.invalid'),
  ('a93d1000-0000-4000-8000-000000000002', 'rls-owner-b@example.invalid'),
  ('a93d1000-0000-4000-8000-000000000003', 'rls-friend@example.invalid'),
  ('a93d1000-0000-4000-8000-000000000004', 'rls-stranger@example.invalid'),
  ('a93d1000-0000-4000-8000-000000000005', 'rls-kicked@example.invalid');
insert into public.rooms (id, host_id, pin, status) values
  ('a93d2000-0000-4000-8000-000000000001', 'a93d1000-0000-4000-8000-000000000001', '9001', 'ended');
insert into public.room_members (room_id, user_id, kicked_at) values
  ('a93d2000-0000-4000-8000-000000000001', 'a93d1000-0000-4000-8000-000000000001', null),
  ('a93d2000-0000-4000-8000-000000000001', 'a93d1000-0000-4000-8000-000000000002', null),
  ('a93d2000-0000-4000-8000-000000000001', 'a93d1000-0000-4000-8000-000000000005', now());
insert into public.sessions (id, room_id) values
  ('a93d3000-0000-4000-8000-000000000001', 'a93d2000-0000-4000-8000-000000000001');
insert into public.strips (id, session_id, kind, created_by) values
  ('a93d4000-0000-4000-8000-000000000001', 'a93d3000-0000-4000-8000-000000000001', 'shared', 'a93d1000-0000-4000-8000-000000000001'),
  ('a93d4000-0000-4000-8000-000000000002', 'a93d3000-0000-4000-8000-000000000001', 'personal', 'a93d1000-0000-4000-8000-000000000001');
insert into public.strip_owners (strip_id, user_id, visibility) values
  ('a93d4000-0000-4000-8000-000000000001', 'a93d1000-0000-4000-8000-000000000001', 'session'),
  ('a93d4000-0000-4000-8000-000000000001', 'a93d1000-0000-4000-8000-000000000002', 'private');
insert into public.friendships (requester_id, addressee_id, status) values
  ('a93d1000-0000-4000-8000-000000000001', 'a93d1000-0000-4000-8000-000000000003', 'accepted'),
  ('a93d1000-0000-4000-8000-000000000002', 'a93d1000-0000-4000-8000-000000000003', 'accepted');
insert into storage.objects (bucket_id, name) values
  ('media', 'strips/a93d4000-0000-4000-8000-000000000001.png'),
  ('media', 'strips/a93d4000-0000-4000-8000-000000000002.png');

create function pg_temp.check_strip(p_user uuid, p_strip uuid, expected boolean, label text)
returns void language plpgsql as $$
declare actual boolean; row_visible boolean; object_visible boolean;
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  actual := public.can_view_strip(p_strip);
  select exists (select 1 from public.strips where id = p_strip) into row_visible;
  select exists (select 1 from storage.objects where bucket_id = 'media'
    and name = 'strips/' || p_strip::text || '.png') into object_visible;
  if actual is distinct from expected or row_visible is distinct from expected
     or object_visible is distinct from expected then
    raise exception '%: expected %, helper %, strip %, storage %', label, expected, actual, row_visible, object_visible;
  end if;
end;
$$;

-- An owner sees the strip whatever the other owners chose; nobody else does, at any level.
do $$
declare
  shared uuid := 'a93d4000-0000-4000-8000-000000000001';
  ownerless uuid := 'a93d4000-0000-4000-8000-000000000002';
  level text;
begin
  foreach level in array array['private', 'session', 'friends', 'link'] loop
    update public.strip_owners set visibility = level;
    set local role authenticated;
    perform pg_temp.check_strip('a93d1000-0000-4000-8000-000000000001', shared, true, level || ': owner a');
    perform pg_temp.check_strip('a93d1000-0000-4000-8000-000000000002', shared, true, level || ': owner b');
    perform pg_temp.check_strip('a93d1000-0000-4000-8000-000000000003', shared, false, level || ': friend of both owners');
    perform pg_temp.check_strip('a93d1000-0000-4000-8000-000000000004', shared, false, level || ': stranger');
    perform pg_temp.check_strip('a93d1000-0000-4000-8000-000000000005', shared, false, level || ': in the room, not in the strip');
    perform pg_temp.check_strip(null, shared, false, level || ': signed out');
    perform pg_temp.check_strip('a93d1000-0000-4000-8000-000000000001', ownerless, false, level || ': creator who is not an owner');
    reset role;
  end loop;
end $$;
rollback;
