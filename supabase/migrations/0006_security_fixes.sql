-- Security fixes from the December 2026 audit.

-- ---------------------------------------------------------------------------
-- 1. Staff accounts: only a proven inbox becomes staff.
--    Before: the sign-up trigger linked a new auth user to the staff row with the same email the
--    moment the user was created, before the email was confirmed. Anyone could sign up with the ICT
--    address and a password of their choosing and hold that staff row.
--    Now: linking happens only once the email is confirmed (invite accepted, code or link used), the
--    role helpers ignore unconfirmed users, and self sign-ups with a password are refused (staff are
--    invited by ICT; students sign in with an emailed code and never set a password).
-- ---------------------------------------------------------------------------

create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null then
    update staff set auth_id = new.id where email = lower(new.email) and auth_id is null;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.link_auth_user();
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.link_auth_user();

create or replace function public.refuse_password_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.encrypted_password, '') <> '' and new.invited_at is null and new.email_confirmed_at is null then
    raise exception 'Sign-ups with a password are closed. Staff are invited by ICT; students sign in with a code.';
  end if;
  return new;
end $$;

create trigger refuse_password_signup before insert on auth.users
  for each row execute function public.refuse_password_signup();

create or replace function public.me_staff() returns text
language sql stable security definer set search_path = public as $$
  select s.id from staff s join auth.users u on u.id = s.auth_id
  where s.auth_id = auth.uid() and s.active and u.email_confirmed_at is not null
$$;

create or replace function public.is_ict() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff s where s.id = public.me_staff() and s.role = 'ict')
$$;

revoke execute on function public.link_auth_user(), public.refuse_password_signup() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Sessions: lecturers could write the table directly and skip the rules in set_session_status().
--    A closed session stays closed, and a session that already holds attendance can only be
--    deleted by ICT (deleting it would delete the records with it).
-- ---------------------------------------------------------------------------

create or replace function public.guard_session() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'closed' and (new.status <> 'closed' or new.date <> old.date or new.start_time <> old.start_time
        or new.end_time <> old.end_time or new.code <> old.code) then
      raise exception 'The session is closed';
    end if;
    return new;
  end if;
  -- DELETE
  if exists (select 1 from attendance where session_id = old.id) and not public.is_ict() then
    raise exception 'This session has attendance records. Ask ICT to remove it.';
  end if;
  return old;
end $$;

create trigger guard_session before update or delete on public.sessions
  for each row execute function public.guard_session();
revoke execute on function public.guard_session() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Lengths and shapes of text people type, checked by the server, not just the form.
-- ---------------------------------------------------------------------------

alter table public.students add constraint students_name_shape
  check (name is null or (length(name) between 3 and 60 and name ~ '^[[:alpha:]]' and name !~ '[[:digit:][:cntrl:]=+@<>"\\/;:|{}()!?#$%^&*_~`,\[\]]'));
-- (Written as "starts with a letter, holds no digits or symbols" so Yoruba and Igbo names with
-- combining tone marks, such as "Adébáyọ̀", pass; a leading = + - @ can never reach a spreadsheet.)
alter table public.excuses add constraint excuses_reason_len check (length(reason) between 1 and 80);
alter table public.excuses add constraint excuses_note_len check (length(note) <= 500);
alter table public.excuses add constraint excuses_decision_note_len check (decision_note is null or length(decision_note) <= 500);
alter table public.join_requests add constraint join_requests_note_len check (length(note) <= 500);

-- ---------------------------------------------------------------------------
-- 4. One open review per student per session (the check-in function used to add a new flag on every
--    retry, so one student could flood a lecturer's review queue).
-- ---------------------------------------------------------------------------

create unique index if not exists checkin_flags_one_open on public.checkin_flags (session_id, matric) where decision = 'pending';

-- ---------------------------------------------------------------------------
-- 5. A helper Supabase created in this project (not part of RollCall) was callable by anyone.
--    Event triggers still run without EXECUTE, so this changes nothing for the database itself.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;
