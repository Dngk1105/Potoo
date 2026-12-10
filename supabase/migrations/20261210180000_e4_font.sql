-- Georgia has no Vietnamese letters with two marks, such as the one in this theme's words.
update public.assets
  set manifest = jsonb_set(manifest, '{text,font}', '"''Times New Roman'', serif"')
  where id = '74e30000-0000-4000-8000-000000000001';
