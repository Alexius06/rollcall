-- ---------------------------------------------------------------------------
-- 0010: ICT resets a student pass.
--
-- For a student who can no longer open the contact email their pass uses (and so can't get a code,
-- even from "Forgot which email you used?"). ICT checks the student's ID in person, then resets:
-- the pass lets go of its email, its sign-in account and its phone. Name, enrolments, attendance
-- and excuses stay with the matric number. The student's next sign-in claims the pass again, with
-- a new contact email, on the phone they use then (claim_pass() treats it like a registry row that
-- was never claimed).
--
-- reset_at / reset_by record who did it and when; they stay after the student claims again.
-- ---------------------------------------------------------------------------

-- A reset pass has no contact email until the student claims it again.
alter table public.students alter column email drop not null;
alter table public.students add column if not exists reset_at timestamptz;
alter table public.students add column if not exists reset_by text;

create or replace function public.reset_pass(p_matric text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  who  text;
  done public.students;
begin
  if not public.is_ict() then raise exception 'Only ICT can reset a student pass'; end if;
  select id into who from staff where auth_id = auth.uid();
  update students
     set auth_id = null, email = null, device_hash = null, bound_at = null, moved_at = null,
         reminded_at = null, reset_at = now(), reset_by = who
   where matric = upper(trim(p_matric))
  returning * into done;
  if done.matric is null then return jsonb_build_object('kind', 'none'); end if;
  return jsonb_build_object('kind', 'reset', 'matric', done.matric);
end $$;

revoke execute on function public.reset_pass(text) from public, anon;
grant execute on function public.reset_pass(text) to authenticated;
