-- E6: a cluster of worker machines that process one person's video each.
-- A job is "process the camera of this person in this room". A machine owns a job only while its
-- lease is fresh (5 seconds, renewed by the machine); when it stops renewing, another one takes over.

create table public.worker_machines (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  -- SHA-256 (hex) of the machine's key. The key itself is never stored.
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  -- Set to cut the machine off; the row stays so the old jobs and the monitor still make sense.
  revoked_at timestamptz,
  last_seen_at timestamptz,
  capacity integer not null default 1 check (capacity between 0 and 64),
  version integer not null default 0
);

create table public.worker_jobs (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  machine_id uuid references public.worker_machines (id) on delete set null,
  lease_expires_at timestamptz,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  -- One job per person; deleting the row is how a job is switched off.
  unique (room_id, user_id)
);
create index worker_jobs_open_idx on public.worker_jobs (created_at) where machine_id is null;
create index worker_jobs_machine_idx on public.worker_jobs (machine_id);

-- Server only: no client can read keys' hashes or see who is processed where.
alter table public.worker_machines enable row level security;
alter table public.worker_jobs enable row level security;
revoke all on public.worker_machines, public.worker_jobs from anon, authenticated;
grant select, insert, update, delete on public.worker_machines, public.worker_jobs to service_role;

-- A job is only alive while its owner is in the room and the room is open.
create function public.k408_drop_jobs_of_member() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' or new.kicked_at is not null then
    delete from public.worker_jobs where room_id = old.room_id and user_id = old.user_id;
  end if;
  return coalesce(new, old);
end $$;
create trigger k408_member_left after delete or update of kicked_at on public.room_members
  for each row execute function public.k408_drop_jobs_of_member();

create function public.k408_drop_jobs_of_room() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.status = 'ended' then delete from public.worker_jobs where room_id = new.id; end if;
  return new;
end $$;
create trigger k408_room_ended after update of status on public.rooms
  for each row execute function public.k408_drop_jobs_of_room();

-- Asks for processing (or switches it off) for one person. Server checks membership first.
-- Codes: OK with jobId; NOT_MEMBER; FULL when the cap on running jobs is reached.
create function public.k408_set_processing(
  p_room uuid, p_user uuid, p_enabled boolean, p_max_jobs integer
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_job uuid; v_busy integer;
begin
  if p_room is null or p_user is null or p_max_jobs is null or p_max_jobs < 0 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  if not p_enabled then
    delete from public.worker_jobs where room_id = p_room and user_id = p_user;
    return jsonb_build_object('code', 'OK');
  end if;
  perform pg_advisory_xact_lock(hashtext('k408_jobs'));
  if not exists (
    select 1 from public.room_members m join public.rooms r on r.id = m.room_id
    where m.room_id = p_room and m.user_id = p_user and m.kicked_at is null and r.status <> 'ended'
  ) then
    return jsonb_build_object('code', 'NOT_MEMBER');
  end if;
  select id into v_job from public.worker_jobs where room_id = p_room and user_id = p_user;
  if v_job is not null then return jsonb_build_object('code', 'OK', 'jobId', v_job); end if;
  select count(*) into v_busy from public.worker_jobs;
  if v_busy >= p_max_jobs then return jsonb_build_object('code', 'FULL'); end if;
  insert into public.worker_jobs (room_id, user_id) values (p_room, p_user) returning id into v_job;
  return jsonb_build_object('code', 'OK', 'jobId', v_job);
end $$;

-- A machine takes one job, or none. Two machines asking at once never get the same job: the row is
-- locked with `for update skip locked`, so the second machine skips to the next job.
-- Codes: OK with the job; NONE.
create function public.k408_worker_claim(p_machine uuid, p_capacity integer) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_now timestamptz := clock_timestamp();
  v_mine integer;
  v_job public.worker_jobs;
begin
  if p_machine is null or p_capacity is null or p_capacity < 0 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  update public.worker_machines set last_seen_at = v_now, capacity = least(p_capacity, 64)
    where id = p_machine and revoked_at is null;
  if not found then return jsonb_build_object('code', 'NONE'); end if;
  select count(*) into v_mine from public.worker_jobs
    where machine_id = p_machine and lease_expires_at > v_now;
  if v_mine >= p_capacity then return jsonb_build_object('code', 'NONE'); end if;
  select * into v_job from public.worker_jobs
    where machine_id is null or lease_expires_at <= v_now
    order by created_at, id
    limit 1 for update skip locked;
  if not found then return jsonb_build_object('code', 'NONE'); end if;
  update public.worker_jobs
    set machine_id = p_machine, lease_expires_at = v_now + interval '5 seconds', claimed_at = v_now
    where id = v_job.id;
  return jsonb_build_object('code', 'OK', 'jobId', v_job.id, 'roomId', v_job.room_id,
    'userId', v_job.user_id);
end $$;

-- Extends a lease by 5 seconds. NONE when the job is gone or belongs to another machine now.
create function public.k408_worker_renew(p_machine uuid, p_job uuid) returns timestamptz
language plpgsql security invoker set search_path = '' as $$
declare v_until timestamptz := clock_timestamp() + interval '5 seconds';
begin
  update public.worker_jobs j set lease_expires_at = v_until
    from public.worker_machines m
    where j.id = p_job and j.machine_id = p_machine and m.id = p_machine and m.revoked_at is null;
  if not found then return null; end if;
  update public.worker_machines set last_seen_at = clock_timestamp() where id = p_machine;
  return v_until;
end $$;

-- The machine gives a job back; it becomes free at once.
create function public.k408_worker_release(p_machine uuid, p_job uuid) returns void
language sql security invoker set search_path = '' as $$
  update public.worker_jobs set machine_id = null, lease_expires_at = null
    where id = p_job and machine_id = p_machine;
$$;

revoke all on function public.k408_drop_jobs_of_member(), public.k408_drop_jobs_of_room(),
  public.k408_set_processing(uuid, uuid, boolean, integer),
  public.k408_worker_claim(uuid, integer), public.k408_worker_renew(uuid, uuid),
  public.k408_worker_release(uuid, uuid) from public, anon, authenticated;
grant execute on function public.k408_set_processing(uuid, uuid, boolean, integer),
  public.k408_worker_claim(uuid, integer), public.k408_worker_renew(uuid, uuid),
  public.k408_worker_release(uuid, uuid) to service_role;
