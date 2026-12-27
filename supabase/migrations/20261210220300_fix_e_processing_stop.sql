-- G6: return the removed jobId when processing is turned off so the API can kick worker:{jobId}
-- from LiveKit immediately.
create or replace function public.k408_set_processing(
  p_room uuid,
  p_user uuid,
  p_enabled boolean,
  p_max_jobs integer
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare v_job uuid; v_busy integer;
begin
  if p_room is null or p_user is null or p_max_jobs is null or p_max_jobs < 0 then
    raise exception 'Invalid input' using errcode = '22023';
  end if;
  if not p_enabled then
    delete from public.worker_jobs where room_id = p_room and user_id = p_user returning id into v_job;
    return jsonb_build_object('code', 'OK', 'jobId', v_job);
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

revoke all on function public.k408_set_processing(uuid, uuid, boolean, integer) from public, anon, authenticated;
grant execute on function public.k408_set_processing(uuid, uuid, boolean, integer) to service_role;
