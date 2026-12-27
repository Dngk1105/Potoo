-- The look saved with a shot is checked: it ends up in strips other people open.
begin;
do $$
declare
  ok jsonb := '{"filter": {"name": "bw", "params": {}},
    "face": {"x": 0.4, "y": 0.3, "width": 0.2, "height": 0.3, "rotation": -4.5, "aspect": 1.77},
    "accessories": [{"id": "cat-ears", "asset": "/effects/cat-ears.svg", "x": 0, "y": -0.7, "scale": 1.4, "rotation": 0}]}';
begin
  assert public.k407_valid_look(ok), 'a normal look';
  assert public.k407_valid_look('{"filter": null, "face": null, "accessories": []}'), 'nothing worn';
  assert public.k407_valid_look(ok || jsonb_build_object('anchor', ok->'face')), 'face at READY';
  assert not public.k407_valid_look(ok || '{"anchor": {"x": 1}}'), 'half a face';
  assert not public.k407_valid_look('{}'), 'empty';
  assert not public.k407_valid_look(ok || '{"placement": {}}'), 'other layer fields';
  assert not public.k407_valid_look(jsonb_set(ok, '{accessories,0,asset}', '"//evil.test/x.svg"')), 'foreign image';
  assert not public.k407_valid_look(jsonb_set(ok, '{filter,params}', '{"brightness": "1) url(x"}')), 'css';
  assert not public.k407_valid_look(jsonb_set(ok, '{face,x}', '"0"')), 'text in the face';
  assert not public.k407_valid_look(jsonb_set(ok, '{face,aspect}', '0')), 'aspect';
end $$;
rollback;
