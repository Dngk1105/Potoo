-- G10: track when a member left LiveKit so an older 20s grace timer cannot drop someone who
-- returned and only just started a fresh F5.
alter table public.room_members
  add column if not exists disconnected_at timestamptz;
