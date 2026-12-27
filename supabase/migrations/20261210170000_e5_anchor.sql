-- E5: a shot's look may say where the face was when the person pressed READY. It sizes them when the
-- whole group shares a slot.
create or replace function public.k407_valid_look(p_look jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  v_filter jsonb := p_look->'filter';
  v_face jsonb;
  v_item jsonb;
begin
  if jsonb_typeof(p_look) <> 'object' or octet_length(p_look::text) > 4096
     or not (p_look ?& array['filter', 'face', 'accessories'])
     or p_look - 'filter' - 'face' - 'accessories' - 'anchor' <> '{}'::jsonb then return false; end if;

  if v_filter <> 'null'::jsonb and (
    jsonb_typeof(v_filter) <> 'object'
    or v_filter - 'name' <> '{"params": {}}'::jsonb
    or coalesce(v_filter->>'name', '') !~ '^[a-z-]{1,30}$'
  ) then return false; end if;

  foreach v_face in array array[p_look->'face', p_look->'anchor'] loop
    continue when v_face is null or v_face = 'null'::jsonb;
    if jsonb_typeof(v_face) <> 'object'
       or not (v_face ?& array['x', 'y', 'width', 'height', 'rotation', 'aspect'])
       or exists (select 1 from jsonb_each(v_face) e where jsonb_typeof(e.value) <> 'number')
    then return false; end if;
    if (v_face->>'aspect')::numeric not between 0.2 and 5 then return false; end if;
  end loop;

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
