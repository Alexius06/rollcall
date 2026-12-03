-- Staff may use any address ICT puts in the directory (some staff have no working university inbox).
-- The directory itself is the gate: an address that isn't listed gets no staff access.
alter table public.staff drop constraint if exists staff_email_check;
alter table public.staff add constraint staff_email_check check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
