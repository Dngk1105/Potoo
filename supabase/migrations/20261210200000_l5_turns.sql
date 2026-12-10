-- Lane 5: a third mode, "turns". Like per-person, but each round one person takes one slot, in the
-- order of the slots, so a session has as many rounds as the frame has slots.
alter table public.rooms drop constraint rooms_mode_check;
alter table public.rooms add constraint rooms_mode_check check (mode in ('per-person', 'turns', 'shared'));
alter table public.sessions drop constraint sessions_mode_check;
alter table public.sessions add constraint sessions_mode_check check (mode in ('per-person', 'turns', 'shared'));

-- As in E4, but mode may also be "turns".
create or replace function public.k405_patch_room(p_actor uuid, p_room_id uuid, p_patch jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_room public.rooms%rowtype;
  v_frame uuid;
  v_theme uuid;
  v_mode text;
  v_booth_changed boolean;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then return jsonb_build_object('code', 'NOT_FOUND'); end if;
  if v_room.host_id is distinct from p_actor or not exists (
    select 1 from public.room_members where room_id = p_room_id
      and user_id = p_actor and kicked_at is null
  ) then return jsonb_build_object('code', 'FORBIDDEN'); end if;
  if v_room.status not in ('open', 'locked') then
    return jsonb_build_object('code', 'CONFLICT');
  end if;
  if jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb
     or (p_patch - 'locked' - 'frameId' - 'settings' - 'name' - 'mode' - 'stripDraft' - 'themeId') <> '{}'::jsonb
     or (p_patch ? 'locked' and jsonb_typeof(p_patch->'locked') <> 'boolean')
     or (p_patch ? 'settings' and (
       jsonb_typeof(p_patch->'settings') <> 'object'
       or octet_length((p_patch->'settings')::text) > 32768
     ))
     or (p_patch ? 'frameId' and jsonb_typeof(p_patch->'frameId') not in ('string', 'null'))
     or (p_patch ? 'themeId' and jsonb_typeof(p_patch->'themeId') not in ('string', 'null'))
     or (p_patch ? 'name' and (
       jsonb_typeof(p_patch->'name') <> 'string'
       or char_length(btrim(p_patch->>'name')) > 60
     ))
     or (p_patch ? 'mode' and p_patch->'mode' not in ('"per-person"'::jsonb, '"turns"'::jsonb, '"shared"'::jsonb))
     or (p_patch ? 'stripDraft' and p_patch->'stripDraft' <> 'null'::jsonb and (
       jsonb_typeof(p_patch->'stripDraft') <> 'object'
       or not (p_patch->'stripDraft' ? 'version')
       or octet_length((p_patch->'stripDraft')::text) > 65536
     )) then
    return jsonb_build_object('code', 'INVALID_REQUEST');
  end if;
  v_frame := v_room.frame_id;
  if p_patch ? 'frameId' then
    begin
      v_frame := (p_patch->>'frameId')::uuid;
    exception when invalid_text_representation then
      return jsonb_build_object('code', 'INVALID_REQUEST');
    end;
    if v_frame is not null and not exists (
      select 1 from public.assets where id = v_frame and kind = 'frame'
        and deleted_at is null and (visibility = 'public' or owner_id = p_actor)
    ) then return jsonb_build_object('code', 'CONFLICT'); end if;
    if v_frame is distinct from v_room.frame_id then
      update public.room_members set slot_index = null where room_id = p_room_id;
    end if;
  end if;
  v_theme := v_room.theme_id;
  if p_patch ? 'themeId' then
    v_theme := public.try_uuid(p_patch->>'themeId');
    if p_patch->'themeId' <> 'null'::jsonb and not exists (
      select 1 from public.assets where id = v_theme and kind = 'theme'
        and deleted_at is null and visibility = 'public'
    ) then return jsonb_build_object('code', 'CONFLICT'); end if;
  end if;
  v_mode := coalesce(p_patch->>'mode', v_room.mode);
  v_booth_changed := v_frame is distinct from v_room.frame_id or v_mode <> v_room.mode
    or v_theme is distinct from v_room.theme_id;
  update public.rooms set
    status = case when p_patch ? 'locked' then
      case when (p_patch->>'locked')::boolean then 'locked' else 'open' end
      else status end,
    frame_id = v_frame,
    theme_id = v_theme,
    mode = v_mode,
    name = case when p_patch ? 'name' then btrim(p_patch->>'name') else name end,
    booth_version = booth_version + v_booth_changed::integer,
    -- A draft made for another frame, mode or theme is useless, so it goes unless a new one comes along.
    strip_draft = case
      when p_patch ? 'stripDraft' then nullif(p_patch->'stripDraft', 'null'::jsonb)
      when v_booth_changed then null
      else strip_draft end,
    settings = case when p_patch ? 'settings' then p_patch->'settings' else settings end
    where id = p_room_id returning * into v_room;
  return jsonb_build_object('roomId', v_room.id, 'status', v_room.status,
    'frameId', v_room.frame_id, 'settings', v_room.settings,
    'name', v_room.name, 'mode', v_room.mode, 'themeId', v_room.theme_id, 'boothVersion', v_room.booth_version,
    'stripDraft', v_room.strip_draft);
end $$;

-- As in C3. "turns": one round per slot; the slots must be shared out evenly, and each round has
-- exactly one layer, so that the person of that round is the only one the round waits for.
create or replace function public.k407_draft_rounds(p_draft jsonb, p_mode text, p_slots integer, p_members uuid[])
returns integer language plpgsql immutable set search_path = '' as $$
declare
  n integer := cardinality(p_members);
  v_rounds integer;
  v_layers integer;
  v_pairs integer;
begin
  if n is null or n = 0 or p_slots is null or p_slots < 1 then return null; end if;
  if p_mode = 'shared' or p_mode = 'turns' then
    v_rounds := p_slots;
  elsif p_slots % n = 0 then
    v_rounds := p_slots / n;
  else
    return null;
  end if;
  if p_mode = 'turns' and p_slots % n <> 0 then return null; end if;
  if p_draft->>'mode' is distinct from p_mode
     or jsonb_array_length(p_draft->'slots') is distinct from p_slots then
    return null;
  end if;
  if p_mode = 'turns' then
    select count(*), count(distinct (shot->>'round'))
        filter (where (shot->>'userId')::uuid = any(p_members)
          and (shot->>'round')::integer between 1 and v_rounds)
      into v_layers, v_pairs
      from jsonb_array_elements(p_draft->'slots') slot,
           jsonb_array_elements(slot->'layers') layer,
           lateral (select layer->'shot') x(shot);
    if v_layers <> p_slots or v_pairs <> p_slots then return null; end if;
    -- Evenly: everybody takes the same number of slots.
    if exists (
      select 1 from unnest(p_members) m
      where (select count(*) from jsonb_array_elements(p_draft->'slots') slot,
                  jsonb_array_elements(slot->'layers') layer
             where (layer->'shot'->>'userId')::uuid = m) <> p_slots / n
    ) then return null; end if;
    return v_rounds;
  end if;
  select count(*), count(distinct (shot->>'userId', shot->>'round'))
      filter (where (shot->>'userId')::uuid = any(p_members)
        and (shot->>'round')::integer between 1 and v_rounds)
    into v_layers, v_pairs
    from jsonb_array_elements(p_draft->'slots') slot,
         jsonb_array_elements(slot->'layers') layer,
         lateral (select layer->'shot') x(shot);
  if v_layers <> n * v_rounds or v_pairs <> n * v_rounds then return null; end if;
  return v_rounds;
exception when others then
  return null; -- the draft is free-form JSON; anything unreadable does not fit
end $$;

-- A round of "turns" is complete with the one shot it waits for.
create or replace function public.k407_round_complete(p_session uuid, p_round integer)
returns boolean language sql stable set search_path = '' as $$
  select case when (select mode from public.sessions where id = p_session) = 'turns'
    then exists (select 1 from public.shots where session_id = p_session and round = p_round)
    else (select count(*) from public.shots where session_id = p_session and round = p_round)
      >= (select count(*) from public.session_members where session_id = p_session)
  end;
$$;

-- As in C3, plus: in "turns" only the person of that round may take its shot.
create or replace function public.k407_shot_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_room uuid;
  v_session public.sessions%rowtype;
begin
  select room_id into v_room from public.sessions where id = new.session_id and strip_draft is not null;
  if not found then return new; end if;
  perform 1 from public.rooms where id = v_room for update;
  select * into v_session from public.sessions where id = new.session_id;
  if v_session.status is distinct from 'running'
     or not public.is_session_member(new.session_id, new.user_id)
     or new.attempt is distinct from (
       select max(attempt) from public.k407_shot_events
       where session_id = new.session_id and round = new.round
     ) then
    raise exception 'Shot does not belong to the current attempt' using errcode = '55000';
  end if;
  if v_session.mode = 'turns' and not exists (
    select 1 from jsonb_array_elements(v_session.strip_draft->'slots') slot,
         jsonb_array_elements(slot->'layers') layer
    where layer->'shot'->>'userId' = new.user_id::text
      and (layer->'shot'->>'round')::integer = new.round
  ) then
    raise exception 'It is not this person''s turn' using errcode = '55000';
  end if;
  return new;
end $$;

-- As in E3. The strip is done when every shot the session waits for is in: one per person per
-- round, or in "turns" one per round.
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
      < v_session.rounds * (
        case when v_session.mode = 'turns' then 1
          else (select count(*) from public.session_members where session_id = new.session_id) end
      ) then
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
