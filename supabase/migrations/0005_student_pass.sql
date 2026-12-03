-- Student pass: one matric number, one contact email, one phone.
--
-- Every student has a portal address (vug/sen/22/7311@nas.veritas.edu.ng, the subdomain is their
-- faculty) but it receives no mail; only some have an inbox (vugsen227311@veritas.edu.ng). So a
-- student signs in with a code sent to a contact email they read (that is their auth account), and
-- claim_pass() reads the matric from the university address they type and ties the three together.
--
-- - The first claim of a matric locks it to that contact email. A contact email holds one matric.
-- - A phone (its key's SHA-256 hash) holds one matric. The check-in function refuses other phones.
-- - Moving the pass to a new phone is allowed at most once every 7 days. No staff step is involved.

alter table public.students drop constraint if exists students_email_check;
alter table public.students add constraint students_email_check check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
alter table public.students
  add column if not exists address     text unique check (address = lower(address)),
  add column if not exists device_hash text unique check (device_hash ~ '^[0-9a-f]{64}$'),
  add column if not exists bound_at    timestamptz,
  add column if not exists moved_at    timestamptz;

-- Students only change their own display name, never the pass columns.
revoke update on public.students from authenticated;
grant update (name) on public.students to authenticated;

-- Sign-ups no longer create student rows (the auth email is now a contact email); claim_pass() does.
create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update staff set auth_id = new.id where email = lower(new.email) and auth_id is null;
  return new;
end $$;

-- "vug/sen/22/7311@nas.veritas.edu.ng" or "vugsen227311@veritas.edu.ng" -> 'VUG/SEN/22/7311', else null.
create or replace function public.student_matric(p_address text) returns text
language sql immutable set search_path = public as $$
  with a as (select lower(trim(p_address)) as v)
  select case
    when v ~ '^vug/[a-z]{3}/[0-9]{2}/[0-9]{3,5}@([a-z]+\.)?veritas\.edu\.ng$' then upper(split_part(v, '@', 1))
    when v ~ '^vug[a-z]{3}[0-9]{2}[0-9]{3,5}@veritas\.edu\.ng$' then
      (select 'VUG/' || upper(m[1]) || '/' || m[2] || '/' || m[3] from regexp_match(v, '^vug([a-z]{3})([0-9]{2})([0-9]{3,5})@') m)
  end from a
$$;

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
    return jsonb_build_object('kind', 'matric-taken', 'hint', regexp_replace(mine.email, '^(.{1,2}).*(@.*)$', '\1•••\2'));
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

revoke execute on function public.claim_pass(text, text, boolean), public.student_matric(text) from public, anon;
grant execute on function public.claim_pass(text, text, boolean) to authenticated;
