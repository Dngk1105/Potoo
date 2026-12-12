-- E7: uploaded frames stay private, and only their owner can pick them for a room they host.
insert into auth.users (id, email)
  select ('e7510000-0000-4000-8000-00000000000' || n)::uuid, 'e7-' || n || '@example.invalid'
  from generate_series(1, 3) n;
create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('e7510000-0000-4000-8000-00000000000' || n)::uuid;
$$;
create function pg_temp.frame_path(n int) returns text language sql immutable as $$
  select 'assets/' || pg_temp.u(n) || '/e7f00000-0000-4000-8000-00000000000' || n || '.png';
$$;
-- Adds user n's frame as user n, through RLS. False when refused.
create function pg_temp.add_frame(n int, p_change jsonb) returns boolean language plpgsql as $$
declare
  row jsonb := jsonb_build_object(
    'id', 'e7f00000-0000-4000-8000-00000000000' || n, 'owner_id', pg_temp.u(n), 'kind', 'frame',
    'name', 'Frame', 'storage_path', pg_temp.frame_path(n), 'visibility', 'private',
    'manifest', jsonb_build_object('version', 1, 'width', 600, 'height', 900,
      'overlay', pg_temp.frame_path(n),
      'slots', '[{"x":10,"y":10,"width":100,"height":100,"radius":0},{"x":10,"y":200,"width":100,"height":100,"radius":0}]'::jsonb))
    || p_change;
begin
  perform set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true);
  set local role authenticated;
  insert into public.assets (id, owner_id, kind, name, storage_path, visibility, manifest)
    values ((row->>'id')::uuid, (row->>'owner_id')::uuid, row->>'kind', row->>'name',
      row->>'storage_path', row->>'visibility', row->'manifest');
  reset role;
  return true;
exception when insufficient_privilege then
  return false;
end $$;
create function pg_temp.sees(n int, p_asset uuid) returns boolean language plpgsql as $$
declare found_it boolean;
begin
  perform set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true);
  set local role authenticated;
  found_it := exists (select 1 from public.assets where id = p_asset);
  reset role;
  return found_it;
end $$;
grant execute on function pg_temp.u(int) to authenticated, service_role;

do $$
declare
  f uuid := 'e7f00000-0000-4000-8000-000000000001';
  m jsonb; pin1 text; pin2 text; mine uuid; theirs uuid;
begin
  m := jsonb_build_object('version', 1, 'width', 600, 'height', 900, 'overlay', pg_temp.frame_path(1));
  if pg_temp.add_frame(1, '{"visibility":"public"}') then raise exception 'Public frame'; end if;
  if pg_temp.add_frame(1, jsonb_build_object('owner_id', pg_temp.u(2))) then raise exception 'For somebody else'; end if;
  if pg_temp.add_frame(1, jsonb_build_object('storage_path', pg_temp.frame_path(2))) then raise exception 'Somebody else''s picture'; end if;
  if pg_temp.add_frame(1, jsonb_build_object('manifest', m || '{"slots":[]}')) then raise exception 'No slots'; end if;
  if pg_temp.add_frame(1, jsonb_build_object('manifest', m || '{"slots":[{"x":"a","y":0,"width":9,"height":9,"radius":0}]}')) then raise exception 'Text as number'; end if;
  if pg_temp.add_frame(1, jsonb_build_object('manifest', m || '{"slots":[{"x":599,"y":0,"width":9,"height":9,"radius":0}]}')) then raise exception 'Outside the frame'; end if;
  if pg_temp.add_frame(1, jsonb_build_object('manifest', m || '{"slots":[{"x":1,"y":0,"width":9,"height":9}]}')) then raise exception 'Missing number'; end if;
  if pg_temp.add_frame(1, jsonb_build_object('manifest', m || '{"overlay":"sessions/a/1/b.jpg","slots":[{"x":0,"y":0,"width":9,"height":9,"radius":0}]}')) then raise exception 'Foreign overlay'; end if;
  if not pg_temp.add_frame(1, '{}') then raise exception 'Normal frame refused'; end if;

  perform set_config('request.jwt.claim.sub', pg_temp.u(1)::text, true);
  set local role authenticated;
  begin
    update public.assets set visibility = 'public' where id = f;
    raise exception 'Published';
  exception when insufficient_privilege then null;
  end;
  reset role;

  select min(x), max(x) into pin1, pin2 from (
    select lpad(x::text, 6, '0') x from generate_series(0, 999999) x
    where not exists (select 1 from public.rooms where rooms.pin = lpad(x::text, 6, '0')) limit 2) free;
  set local role service_role;
  mine := public.k405_create_room(pg_temp.u(1), pin1, '', '', '{"approveJoins":false}');
  theirs := public.k405_create_room(pg_temp.u(2), pin2, '', '', '{"approveJoins":false}');
  perform public.k405_join_room(pg_temp.u(1), theirs, null, '');
  perform public.k405_join_room(pg_temp.u(3), mine, null, '');
  if public.k405_patch_room(pg_temp.u(2), theirs, jsonb_build_object('frameId', f))->>'code' is distinct from 'CONFLICT' then raise exception 'Another host used it'; end if;
  reset role;
  if pg_temp.sees(2, f) or pg_temp.sees(3, f) then raise exception 'Seen before use'; end if;
  set local role service_role;
  if public.k405_patch_room(pg_temp.u(1), mine, jsonb_build_object('frameId', f))->>'frameId' <> f::text then raise exception 'Owner could not use it'; end if;
  reset role;
  if not pg_temp.sees(3, f) then raise exception 'Member cannot see it'; end if;
  if pg_temp.sees(2, f) then raise exception 'Stranger sees it'; end if;
end $$;
