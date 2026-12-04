-- ---------------------------------------------------------------------------
-- 0008: let students' first code sign-in through.
--
-- 0006 refused any new auth user with a password that wasn't invited. But Supabase gives every new
-- email-code (OTP) user a random hidden password too, so a student's first "Email me a code" failed
-- with a 500 before any email was sent.
--
-- What actually protects staff rows is that nobody is linked or trusted until their email is
-- confirmed (link_auth_user, me_staff in 0006), and confirming needs the inbox. The one way round
-- that is an account created already confirmed. So refuse exactly that: a new user that arrives
-- confirmed without an invite (a password sign-up while "Confirm email" is off, or "Add user" with
-- auto-confirm in the dashboard). Invites, code sign-ins and password sign-ups that still have to
-- confirm their inbox all pass.
-- ---------------------------------------------------------------------------

create or replace function public.refuse_password_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and new.invited_at is null then
    raise exception 'New accounts must confirm their email. Staff are invited by ICT (Invite user); students sign in with a code.';
  end if;
  return new;
end $$;
