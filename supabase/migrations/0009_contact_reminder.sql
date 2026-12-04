-- ---------------------------------------------------------------------------
-- 0009: stop showing part of another student's contact email, and give students who forgot
-- which email they used a way back in.
--
-- 1. claim_pass() no longer returns a masked hint ("jo...@gmail.com") when a matric number is
--    already set up with another email. Anyone with an inbox could type a classmate's matric
--    number and read part of their email.
-- 2. contact_reminder(): the remind-contact Edge Function (service role only) asks it for the email
--    a matric number uses, at most once per 10 minutes per student, and sends a sign-in code there.
--    The code email says which address it went to, so the student learns it from their own inbox;
--    the screen always says the same thing whether or not the matric number exists.
-- ---------------------------------------------------------------------------

create or replace function public.claim_pass(p_address text, p_device text, p_move boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid   uuid := auth.uid();
  mail  text := lower(auth.jwt() ->> 'email');
  m     text := public.student_matric(p_address);
  h     text;
  held  public.students;
  mine  public.students;
  phone public.students;
  next_move timestamptz;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if m is null then return jsonb_build_object('kind', 'bad-address'); end if;
  if p_device is null or length(p_device) < 16 then return jsonb_build_object('kind', 'bad-device'); end if;
  if exists (select 1 from staff where auth_id = uid) then return jsonb_build_object('kind', 'staff'); end if;
  h := encode(sha256(convert_to(p_device, 'UTF8')), 'hex');

  select * into held from students where auth_id = uid;
  if held.matric is not null and held.matric <> m then return jsonb_build_object('kind', 'contact-taken'); end if;

  select * into mine from students where matric = m for update;
  if mine.matric is not null and mine.auth_id is not null and mine.auth_id <> uid then
    return jsonb_build_object('kind', 'matric-taken'); -- no hint: the screen must not reveal any part of it
  end if;

  select * into phone from students where device_hash = h;
  if phone.matric is not null and phone.matric <> m then return jsonb_build_object('kind', 'phone-taken'); end if;

  if mine.matric is null then
    insert into students (matric, auth_id, email, address, device_hash, bound_at)
    values (m, uid, mail, lower(trim(p_address)), h, now());
    return jsonb_build_object('kind', 'new');
  end if;

  if mine.auth_id is null then
    -- A row imported from the registry before the student first signed in.
    update students set auth_id = uid, email = mail, address = lower(trim(p_address)), device_hash = h, bound_at = now() where matric = m;
    return jsonb_build_object('kind', 'new');
  end if;

  if mine.device_hash = h then return jsonb_build_object('kind', 'ok'); end if;
  if mine.device_hash is null then
    update students set device_hash = h, bound_at = now() where matric = m;
    return jsonb_build_object('kind', 'ok');
  end if;

  next_move := mine.moved_at + interval '7 days';
  if next_move is not null and next_move > now() then return jsonb_build_object('kind', 'other-phone', 'can_move_at', next_move); end if;
  if not p_move then return jsonb_build_object('kind', 'other-phone', 'can_move_at', null); end if;
  update students set device_hash = h, moved_at = now() where matric = m;
  return jsonb_build_object('kind', 'moved');
end $$;

alter table public.students add column if not exists reminded_at timestamptz;

create or replace function public.contact_reminder(p_address text) returns text
language plpgsql security definer set search_path = public as $$
declare
  m    text := public.student_matric(p_address);
  mail text;
begin
  if m is null then return null; end if;
  update students set reminded_at = now()
   where matric = m and email is not null
     and (reminded_at is null or reminded_at < now() - interval '10 minutes')
  returning email into mail;
  return mail;
end $$;

revoke execute on function public.contact_reminder(text) from public, anon, authenticated;
grant execute on function public.contact_reminder(text) to service_role;
