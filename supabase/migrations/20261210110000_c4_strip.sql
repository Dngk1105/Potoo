-- C4: strips and shots outlive rooms and accounts, only people in a strip see it, personal copies
-- share the original shots, sharing links are closed, unsaved things go after 24 hours.

-- ---------------------------------------------------------------------------------------
-- Deleting a room, session or account keeps the strips and shots
-- ---------------------------------------------------------------------------------------
alter table public.strips alter column session_id drop not null;
alter table public.strips drop constraint strips_session_id_fkey,
  add constraint strips_session_id_fkey foreign key (session_id)
    references public.sessions (id) on delete set null;
alter table public.shots alter column session_id drop not null, alter column user_id drop not null;
alter table public.shots drop constraint shots_session_id_fkey, drop constraint shots_user_id_fkey,
  add constraint shots_session_id_fkey foreign key (session_id)
    references public.sessions (id) on delete set null,
  add constraint shots_user_id_fkey foreign key (user_id)
    references public.profiles (id) on delete set null;
create index shots_user_idx on public.shots (user_id);
create index shots_storage_path_idx on public.shots (storage_path);

-- ---------------------------------------------------------------------------------------
-- Who sees what: only the owners of a strip, that is, the people in it (or who saved it)
-- ---------------------------------------------------------------------------------------
-- strip_owners.visibility no longer widens access; it waits for the sharing feature.
create or replace function public.can_view_strip(p_strip_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user_id is not null and public.is_strip_owner(p_strip_id, p_user_id);
$$;

-- A saved strip still needs its shots after the session is gone.
create function public.can_view_shot(p_shot_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.strip_shots ss
    where ss.shot_id = p_shot_id and public.can_view_strip(ss.strip_id, p_user_id)
  );
$$;

-- The shot a file under sessions/ belongs to: {user}.jpg itself, or its mask {user}.mask.png.
create function public.shot_path_of_file(p_name text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(p_name, '\.mask\.png$', '.jpg');
$$;

create function public.can_view_shot_file(p_name text, p_user_id uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.shots s
    where s.storage_path = public.shot_path_of_file(p_name) and public.can_view_shot(s.id, p_user_id)
  );
$$;

alter policy shots_select on public.shots
  using (public.is_session_member(session_id) or public.can_view_shot(id));

alter policy media_select on storage.objects using (
  bucket_id = 'media'
  and case (storage.foldername(name))[1]
    when 'sessions' then
      public.is_session_member(public.try_uuid((storage.foldername(name))[2]))
      or public.can_view_shot_file(name)
    when 'strips' then public.can_view_strip(public.try_uuid(split_part(storage.filename(name), '.', 1)))
    when 'assets' then
      public.try_uuid((storage.foldername(name))[2]) = auth.uid()
      or public.can_use_asset(public.try_uuid(split_part(storage.filename(name), '.', 1)))
    else false
  end
);
alter policy media_insert on storage.objects with check (
  bucket_id = 'media'
  and case (storage.foldername(name))[1]
    when 'sessions' then
      split_part(storage.filename(name), '.', 1) = auth.uid()::text
      and public.can_upload_shot(public.try_uuid((storage.foldername(name))[2]))
    when 'strips' then public.is_strip_owner(public.try_uuid(split_part(storage.filename(name), '.', 1)))
    when 'assets' then public.try_uuid((storage.foldername(name))[2]) = auth.uid()
    else false
  end
);
alter policy media_update on storage.objects using (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = 'strips'
  and public.is_strip_owner(public.try_uuid(split_part(storage.filename(name), '.', 1)))
);

-- Same as 20261129120000, but the editor must be in the strip, not just in the room.
create or replace function public.k406_update_shared_strip(
  p_actor uuid, p_strip uuid, p_canvas jsonb, p_export_path text
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_strip public.strips%rowtype;
begin
  if p_actor is null or p_strip is null or (p_canvas is null and p_export_path is null)
     or (p_canvas is not null and (jsonb_typeof(p_canvas) <> 'object' or not (p_canvas ? 'version')))
     or (p_export_path is not null and p_export_path <> 'strips/' || p_strip::text || '.png') then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  select * into v_strip from public.strips where id = p_strip for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_strip.kind <> 'shared' then return jsonb_build_object('code', 'CONFLICT'); end if;
  if not public.is_strip_owner(p_strip, p_actor) then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  update public.strips set
    canvas_json = coalesce(p_canvas, canvas_json),
    export_path = coalesce(p_export_path, export_path)
  where id = p_strip returning * into v_strip;
  return jsonb_build_object('code', 'OK', 'stripId', v_strip.id,
    'canvasJson', v_strip.canvas_json, 'exportPath', v_strip.export_path);
end $$;

-- ---------------------------------------------------------------------------------------
-- Save a personal copy. No image is copied: the copy points at the same shots.
-- ---------------------------------------------------------------------------------------
alter table public.strips add column source_strip_id uuid references public.strips (id) on delete set null;
-- One copy per person, so saving twice is harmless.
create unique index strips_saved_copy_key on public.strips (source_strip_id, created_by)
  where kind = 'personal';

-- Codes: OK, INVALID_REQUEST, NOT_FOUND, FORBIDDEN (not in the strip), CONFLICT (already a personal strip).
create function public.k406_save_strip(p_actor uuid, p_strip uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_source public.strips%rowtype;
  v_copy uuid;
begin
  if p_actor is null or p_strip is null then return jsonb_build_object('code', 'INVALID_REQUEST'); end if;
  -- The lock makes a concurrent cleanup wait, so it sees that the shots are now in use.
  select * into v_source from public.strips where id = p_strip for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if not public.is_strip_owner(p_strip, p_actor) then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  if v_source.kind <> 'shared' then return jsonb_build_object('code', 'CONFLICT'); end if;
  select id into v_copy from public.strips
    where source_strip_id = p_strip and created_by = p_actor and kind = 'personal';
  if not found then
    insert into public.strips (session_id, kind, created_by, canvas_json, source_strip_id)
      values (v_source.session_id, 'personal', p_actor, v_source.canvas_json, p_strip)
      returning id into v_copy;
    insert into public.strip_shots (strip_id, shot_id)
      select v_copy, shot_id from public.strip_shots where strip_id = p_strip;
    insert into public.strip_owners (strip_id, user_id, visibility) values (v_copy, p_actor, 'private');
  end if;
  return jsonb_build_object('code', 'OK', 'stripId', v_copy);
end $$;

-- ---------------------------------------------------------------------------------------
-- Sharing links are closed until everyone in a strip can agree to one
-- ---------------------------------------------------------------------------------------
revoke execute on function public.k406_share_strip(uuid, uuid, text) from service_role;

-- ---------------------------------------------------------------------------------------
-- Daily cleanup
-- ---------------------------------------------------------------------------------------
-- The 24 hours count from the end of the room. Rooms that ended before this migration start now.
alter table public.rooms add column ended_at timestamptz;
update public.rooms set ended_at = now() where status = 'ended';
create function public.k405_room_ended() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'ended' and new.ended_at is null then new.ended_at := clock_timestamp(); end if;
  return new;
end $$;
create trigger k405_room_ended before insert or update of status on public.rooms
for each row execute function public.k405_room_ended();

-- Deletes rows only; the files follow through k406_orphan_files.
create function public.k406_cleanup(p_after interval default interval '24 hours')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_before timestamptz := clock_timestamp() - p_after;
  v_strips integer;
  v_shots integer;
begin
  -- Shared strips are the unsaved ones: saving makes a personal copy. Strips come first, as a
  -- separate statement, so a save that held us up is visible when we look at the shots.
  delete from public.strips st
  where (st.kind = 'shared' and (
      (st.session_id is null and st.created_at < v_before)
      or exists (select 1 from public.sessions s join public.rooms r on r.id = s.room_id
                 where s.id = st.session_id and r.status = 'ended' and r.ended_at < v_before)))
    -- Nobody can open it any more: its only owner deleted their account.
    or (st.created_at < v_before
      and not exists (select 1 from public.strip_owners o where o.strip_id = st.id));
  get diagnostics v_strips = row_count;

  delete from public.shots sh
  where not exists (select 1 from public.strip_shots ss where ss.shot_id = sh.id)
    and ((sh.session_id is null and sh.created_at < v_before)
      or exists (select 1 from public.sessions s join public.rooms r on r.id = s.room_id
                 where s.id = sh.session_id and r.status = 'ended' and r.ended_at < v_before))
    -- Personal strips from the old screens do not say which shots they use: keep them all.
    and not exists (
      select 1 from public.strips p
      where p.session_id = sh.session_id and p.kind = 'personal'
        and not exists (select 1 from public.strip_shots ss where ss.strip_id = p.id));
  get diagnostics v_shots = row_count;

  delete from public.k405_pin_failures where created_at < v_before;
  return jsonb_build_object('strips', v_strips, 'shots', v_shots);
end $$;

-- Files with no row behind them: deleted strips and shots, retaken rounds, cancelled sessions,
-- uploads never registered. scripts/cleanup-files.mjs removes them through the Storage API,
-- because Storage refuses SQL deletes. Paths of an unknown shape are never returned.
create function public.k406_orphan_files(
  p_after interval default interval '24 hours', p_limit integer default 500
) returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'media' and o.created_at < clock_timestamp() - p_after
    and case (storage.foldername(o.name))[1]
      when 'sessions' then
        public.try_uuid((storage.foldername(o.name))[2]) is not null
        and not exists (select 1 from public.shots s
          where s.storage_path = public.shot_path_of_file(o.name))
      when 'strips' then
        public.try_uuid(split_part(storage.filename(o.name), '.', 1)) is not null
        and not exists (select 1 from public.strips s
          where s.id = public.try_uuid(split_part(storage.filename(o.name), '.', 1)))
      else false
    end
  order by o.created_at
  limit p_limit;
$$;

revoke all on function public.k406_save_strip(uuid, uuid), public.k405_room_ended(),
  public.k406_cleanup(interval), public.k406_orphan_files(interval, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.k406_save_strip(uuid, uuid),
  public.k406_cleanup(interval), public.k406_orphan_files(interval, integer) to service_role;
