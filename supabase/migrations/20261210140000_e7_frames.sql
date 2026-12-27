-- E7: people upload frames of their own. They are always private: k405_patch_room lets a host pick a
-- private frame only when it is theirs, and members see it through can_use_asset.

-- True when `p_manifest` is a frame whose picture is `p_path`, with 1 to 24 sane slots.
create function public.is_valid_frame(p_manifest jsonb, p_path text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    jsonb_path_match(p_manifest, '
      $.version == 1
      && $.width.type() == "number" && $.width >= 100 && $.width <= 4000
      && $.height.type() == "number" && $.height >= 100 && $.height <= 4000
      && $.slots.type() == "array" && $.slots.size() >= 1 && $.slots.size() <= 24
      && !(exists($.slots[*] ? (
        !(@.x.type() == "number" && @.x >= 0)
        || !(@.y.type() == "number" && @.y >= 0)
        || !(@.width.type() == "number" && @.width >= 1)
        || !(@.height.type() == "number" && @.height >= 1)
        || !(@.radius.type() == "number" && @.radius >= 0)
        || !(@.x + @.width <= $.width)
        || !(@.y + @.height <= $.height))))', '{}', true)
    and p_manifest->>'overlay' = p_path
    and octet_length(p_manifest::text) <= 8192, false);
$$;

-- Both policies used to let anyone publish an asset for everyone.
alter policy assets_insert on public.assets
  with check (
    owner_id = auth.uid() and visibility = 'private' and kind = 'frame'
    and char_length(name) between 1 and 60
    and storage_path = 'assets/' || auth.uid() || '/' || id || '.png'
    and public.is_valid_frame(manifest, storage_path)
  );
alter policy assets_update on public.assets
  using (owner_id = auth.uid() and visibility = 'private' and kind = 'frame')
  with check (
    owner_id = auth.uid() and visibility = 'private' and kind = 'frame'
    and char_length(name) between 1 and 60
    and storage_path = 'assets/' || auth.uid() || '/' || id || '.png'
    and public.is_valid_frame(manifest, storage_path)
  );
