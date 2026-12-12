-- Effects and dark colors for the four themes (manifest version 2), and the theme a strip was
-- shot with, so the personal studio can show it after the room is gone.

alter table public.strips add column theme_id uuid references public.assets (id) on delete set null;

-- Always the room's theme at the time, whatever the insert says. A personal copy keeps the
-- theme of the strip it was copied from, even if the room changed theme since.
create or replace function public.strip_theme()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.source_strip_id is not null then
    select theme_id into new.theme_id from public.strips where id = new.source_strip_id;
    return new;
  end if;
  select r.theme_id into new.theme_id
  from public.sessions s
  join public.rooms r on r.id = s.room_id
  where s.id = new.session_id;
  return new;
end;
$$;

revoke execute on function public.strip_theme() from public, anon, authenticated;

create trigger strips_theme
before insert on public.strips
for each row execute function public.strip_theme();

update public.strips st
set theme_id = r.theme_id
from public.sessions s
join public.rooms r on r.id = s.room_id
where s.id = st.session_id and r.theme_id is not null;

-- Mùa đông
update public.assets set manifest = manifest || '{
  "version": 2,
  "colorsDark": {
    "background": "#0e1729", "foreground": "#f3f4fa", "card": "#162238", "card-foreground": "#f3f4fa",
    "primary": "#60a5fa", "primary-foreground": "#0e1729", "secondary": "#1f2e4a",
    "secondary-foreground": "#f3f4fa", "muted": "#1f2e4a", "muted-foreground": "#a8b4cf",
    "accent": "#1f2e4a", "accent-foreground": "#f3f4fa", "border": "#2c3d5e", "ring": "#60a5fa"
  },
  "fx": {
    "look": { "shapes": ["snow", "diamond", "star"], "colors": ["#93c5fd", "#60a5fa", "#ffffff"] },
    "ambient": 10, "burst": 32
  }
}'::jsonb
where id = '74e30000-0000-4000-8000-000000000001';

-- Sinh nhật
update public.assets set manifest = manifest || '{
  "version": 2,
  "colorsDark": {
    "background": "#1e1126", "foreground": "#fbeaf3", "card": "#2a1936", "card-foreground": "#fbeaf3",
    "primary": "#f472b6", "primary-foreground": "#1e1126", "secondary": "#3a2347",
    "secondary-foreground": "#fbeaf3", "muted": "#3a2347", "muted-foreground": "#d3b3c8",
    "accent": "#3a2347", "accent-foreground": "#fbeaf3", "border": "#4a2e5a", "ring": "#f472b6"
  },
  "fx": {
    "look": { "shapes": ["balloon", "heart", "star", "ribbon"], "colors": ["#f472b6", "#facc15", "#38bdf8", "#a78bfa"] },
    "ambient": 8, "burst": 32
  }
}'::jsonb
where id = '74e30000-0000-4000-8000-000000000002';

-- Biển hè
update public.assets set manifest = manifest || '{
  "version": 2,
  "colorsDark": {
    "background": "#0d1d24", "foreground": "#eefafc", "card": "#142a33", "card-foreground": "#eefafc",
    "primary": "#38bdf8", "primary-foreground": "#0d1d24", "secondary": "#1c3842",
    "secondary-foreground": "#eefafc", "muted": "#1c3842", "muted-foreground": "#a6c4cc",
    "accent": "#1c3842", "accent-foreground": "#eefafc", "border": "#284a56", "ring": "#38bdf8"
  },
  "fx": {
    "look": { "shapes": ["sun", "bubble", "star"], "colors": ["#fbbf24", "#38bdf8", "#5eead4"] },
    "ambient": 8, "burst": 28
  }
}'::jsonb
where id = '74e30000-0000-4000-8000-000000000003';

-- Tết
update public.assets set manifest = manifest || '{
  "version": 2,
  "colorsDark": {
    "background": "#221214", "foreground": "#fdf0e6", "card": "#301a1d", "card-foreground": "#fdf0e6",
    "primary": "#ff786e", "primary-foreground": "#221214", "secondary": "#42242a",
    "secondary-foreground": "#fdf0e6", "muted": "#42242a", "muted-foreground": "#d8b9ae",
    "accent": "#42242a", "accent-foreground": "#fdf0e6", "border": "#563038", "ring": "#ff786e"
  },
  "fx": {
    "look": { "shapes": ["petal", "star"], "colors": ["#facc15", "#f87171", "#fb923c"] },
    "ambient": 10, "burst": 32
  }
}'::jsonb
where id = '74e30000-0000-4000-8000-000000000004';
