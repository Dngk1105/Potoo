-- E4: a theme is an asset that points at everything a booth is made of. Choosing one is choosing the
-- booth, so it makes everyone READY again.
alter table public.assets drop constraint assets_kind_check;
alter table public.assets add constraint assets_kind_check
  check (kind in ('frame', 'sticker', 'filter', 'accessory', 'theme'));
alter table public.rooms add column theme_id uuid references public.assets (id) on delete set null;

-- As in C2, plus themeId.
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
     or (p_patch ? 'mode' and p_patch->'mode' not in ('"per-person"'::jsonb, '"shared"'::jsonb))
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

-- Pictures named by a path starting with "/" are files of the app, in public/themes.
insert into public.assets (id, owner_id, kind, name, storage_path, visibility, manifest) values
  ('f4a30000-0000-4000-8000-000000000011', null, 'frame', 'Tuyết 2', '', 'public',
   '{"version":1,"width":900,"height":1400,"overlay":"/themes/winter/frame-2.svg","slots":[{"x":64,"y":80,"width":772,"height":540,"radius":0},{"x":64,"y":664,"width":772,"height":540,"radius":0}]}'),
  ('f4a30000-0000-4000-8000-000000000012', null, 'frame', 'Tuyết 4', '', 'public',
   '{"version":1,"width":1200,"height":1500,"overlay":"/themes/winter/frame-4.svg","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":0},{"x":624,"y":96,"width":504,"height":560,"radius":0},{"x":72,"y":704,"width":504,"height":560,"radius":0},{"x":624,"y":704,"width":504,"height":560,"radius":0}]}'),
  ('74e30000-0000-4000-8000-000000000001', null, 'theme', 'Mùa đông', '', 'public', '{
    "version": 1,
    "pitch": "Tuyết rơi, mũ len và những cái mũi đỏ.",
    "frames": ["f4a30000-0000-4000-8000-000000000011", "f4a30000-0000-4000-8000-000000000012"],
    "scenes": [
      {"background": "/themes/winter/day.svg", "foreground": "/themes/winter/snow.svg"},
      {"background": "/themes/winter/night.svg", "foreground": "/themes/winter/snow.svg"}
    ],
    "filters": ["cool", "bright"],
    "stickers": ["/themes/winter/snowflake.svg", "/themes/winter/snowman.svg", "/themes/winter/mitten.svg"],
    "accessories": ["winter-hat"],
    "colors": {
      "background": "#e8f2fa", "foreground": "#14304a", "card": "#f7fbff", "card-foreground": "#14304a",
      "primary": "#1f5f99", "primary-foreground": "#ffffff", "secondary": "#cfe3f3",
      "secondary-foreground": "#14304a", "muted": "#d8e8f5", "muted-foreground": "#45627c",
      "accent": "#cfe3f3", "accent-foreground": "#14304a", "border": "#b3cfe6", "ring": "#1f5f99"
    },
    "poses": ["Ném tuyết vào camera", "Xoa tay cho đỡ lạnh", "Làm người tuyết đứng im", "Hà hơi ra khói",
      "Ôm nhau cho ấm", "Há miệng hứng tuyết", "Giơ tay khoe găng", "Cười run cầm cập"],
    "sound": {"wave": "sine", "tick": 988, "shot": 1319},
    "text": {"value": "Mùa đông năm ấy", "font": "Georgia, serif", "color": "#1f4e79"},
    "countdown": "bounce"
  }')
on conflict (id) do nothing;
