-- E3: what a person wore when the shot was taken (filter, accessories) and where the face was.
-- Saved with the shot by its owner, then copied into the strip when the session ends.

-- The client writes this, and it ends up in strips other people open.
create function public.k407_valid_look(p_look jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  v_filter jsonb := p_look->'filter';
  v_face jsonb := p_look->'face';
  v_item jsonb;
begin
  if jsonb_typeof(p_look) <> 'object' or octet_length(p_look::text) > 4096
     or not (p_look ?& array['filter', 'face', 'accessories'])
     or p_look - 'filter' - 'face' - 'accessories' <> '{}'::jsonb then return false; end if;

  if v_filter <> 'null'::jsonb and (
    jsonb_typeof(v_filter) <> 'object'
    or v_filter - 'name' <> '{"params": {}}'::jsonb
    or coalesce(v_filter->>'name', '') !~ '^[a-z-]{1,30}$'
  ) then return false; end if;

  if v_face <> 'null'::jsonb then
    if jsonb_typeof(v_face) <> 'object'
       or not (v_face ?& array['x', 'y', 'width', 'height', 'rotation', 'aspect'])
       or exists (select 1 from jsonb_each(v_face) e where jsonb_typeof(e.value) <> 'number')
    then return false; end if;
    if (v_face->>'aspect')::numeric not between 0.2 and 5 then return false; end if;
  end if;

  if jsonb_typeof(p_look->'accessories') <> 'array'
     or jsonb_array_length(p_look->'accessories') > 5 then return false; end if;
  for v_item in select value from jsonb_array_elements(p_look->'accessories') loop
    if jsonb_typeof(v_item) <> 'object'
       or coalesce(v_item->>'id', '') !~ '^[a-z0-9-]{1,40}$'
       -- Only files of the app itself.
       or coalesce(v_item->>'asset', '') !~ '^/effects/[a-z0-9-]+\.svg$'
       or not (v_item ?& array['x', 'y', 'scale', 'rotation'])
       or exists (
         select 1 from jsonb_each(v_item - 'id' - 'asset') e where jsonb_typeof(e.value) <> 'number'
       )
    then return false; end if;
  end loop;
  return true;
end $$;

alter table public.shots add column look jsonb
  constraint shots_look_valid check (look is null or public.k407_valid_look(look));

-- As in C3, plus the look.
create or replace function public.k407_shot_added() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions%rowtype;
  v_canvas jsonb;
  v_strip uuid;
begin
  select * into v_session from public.sessions
    where id = new.session_id and strip_draft is not null and status = 'running';
  if not found or (select count(*) from public.shots where session_id = new.session_id)
      < v_session.rounds * (select count(*) from public.session_members where session_id = new.session_id) then
    return null;
  end if;

  select jsonb_set(v_session.strip_draft, '{slots}', jsonb_agg(
      jsonb_set(slot, '{layers}', (
        select jsonb_agg(
            jsonb_set(layer, '{shot,shotId}', to_jsonb(sh.id)) || coalesce(sh.look, '{}'::jsonb)
            order by l.n)
        from jsonb_array_elements(slot->'layers') with ordinality l(layer, n)
        join public.shots sh on sh.session_id = new.session_id
          and sh.user_id = (layer->'shot'->>'userId')::uuid
          and sh.round = (layer->'shot'->>'round')::integer
      )) order by sl.n))
    into v_canvas
    from jsonb_array_elements(v_session.strip_draft->'slots') with ordinality sl(slot, n);

  insert into public.strips (session_id, kind, created_by, canvas_json)
    select new.session_id, 'shared', r.host_id, v_canvas from public.rooms r where r.id = v_session.room_id
    returning id into v_strip;
  insert into public.strip_shots (strip_id, shot_id)
    select v_strip, id from public.shots where session_id = new.session_id;
  insert into public.strip_owners (strip_id, user_id)
    select v_strip, user_id from public.session_members where session_id = new.session_id;
  update public.sessions set status = 'done', ended_at = clock_timestamp() where id = new.session_id;
  return null;
end $$;
