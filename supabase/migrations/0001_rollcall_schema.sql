-- RollCall schema, access rules and server-side actions.
-- Run with the Supabase CLI (`supabase db push`) or paste into the SQL editor of a new project.
--
-- Principles
--   * Every table has row-level security on. The browser only ever holds the anon key.
--   * Lecturers see only courses they teach (and the catalogue's code/title/lecturers, to ask to join).
--   * Students see only their own attendance and excuses. Their check-ins are written by the
--     `check-in` Edge Function (service role), never by the browser.
--   * One attendance record per student per session: both ends read the same row.
--   * Anything that changes more than one row, or needs a rule checked, is a SECURITY DEFINER function.

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------

create table public.staff (
  id         text primary key default ('stf-' || substr(gen_random_uuid()::text, 1, 8)),
  auth_id    uuid unique references auth.users (id) on delete set null,
  name       text not null check (length(trim(name)) > 1),
  email      text not null unique check (email = lower(email) and email like '%@veritas.edu.ng'),
  role       text not null check (role in ('host', 'ict')),
  dept       text not null,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.students (
  matric     text primary key check (matric ~ '^VUG/[A-Z]{3}/[0-9]{2}/[0-9]{3,5}$'),
  auth_id    uuid unique references auth.users (id) on delete set null,
  name       text,
  email      text not null unique check (email ~ '^vug/.*@veritas\.edu\.ng$'),
  created_at timestamptz not null default now()
);

-- Link a new auth user to their staff or student row by email (staff rows are created by ICT first).
create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update staff set auth_id = new.id where email = lower(new.email) and auth_id is null;
  -- Only addresses whose local part is a well-formed matric number become student rows; anything
  -- else signs in with no access instead of blocking the sign-up.
  if upper(split_part(lower(new.email), '@', 1)) ~ '^VUG/[A-Z]{3}/[0-9]{2}/[0-9]{3,5}$' and new.email ~ '^vug/.*@veritas\.edu\.ng$' then
    insert into students (matric, auth_id, email)
    values (upper(split_part(lower(new.email), '@', 1)), new.id, lower(new.email))
    on conflict (matric) do update set auth_id = excluded.auth_id where students.auth_id is null;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.link_auth_user();

-- ---------------------------------------------------------------------------
-- Who is asking (used by every policy)
-- ---------------------------------------------------------------------------

create or replace function public.me_staff() returns text
language sql stable security definer set search_path = public as $$
  select id from staff where auth_id = auth.uid() and active
$$;

create or replace function public.me_matric() returns text
language sql stable security definer set search_path = public as $$
  select matric from students where auth_id = auth.uid()
$$;

create or replace function public.is_ict() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where auth_id = auth.uid() and active and role = 'ict')
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.me_staff() is not null
$$;

-- ---------------------------------------------------------------------------
-- Courses, lecturers, timetable
-- ---------------------------------------------------------------------------

create table public.courses (
  code       text primary key check (code ~ '^[A-Z]{3}[0-9]{3}$'),
  title      text not null check (length(trim(title)) > 1),
  enrolled   integer not null default 0 check (enrolled >= 0),
  created_by text references public.staff (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.course_lecturers (
  code     text not null references public.courses (code) on delete cascade,
  staff_id text not null references public.staff (id) on delete cascade,
  primary key (code, staff_id)
);

create or replace function public.teaches(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from course_lecturers where code = p_code and staff_id = public.me_staff())
$$;

create or replace function public.can_manage(p_code text) returns boolean
language sql stable set search_path = public as $$ select public.is_ict() or public.teaches(p_code) $$;

create table public.timetable_slots (
  id         text primary key default ('slot-' || substr(gen_random_uuid()::text, 1, 8)),
  course     text not null references public.courses (code) on delete cascade,
  day        smallint not null check (day between 0 and 6),
  start_time time not null,
  end_time   time not null,
  venue      text not null,
  check (end_time > start_time)
);

create table public.join_requests (
  id           text primary key default ('jr-' || substr(gen_random_uuid()::text, 1, 8)),
  code         text not null references public.courses (code) on delete cascade,
  staff_id     text not null references public.staff (id) on delete cascade,
  note         text not null default '',
  requested_at timestamptz not null default now(),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decided_by   text,
  decided_at   timestamptz
);
create unique index join_requests_one_open on public.join_requests (code, staff_id) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Sessions and the one shared attendance record
-- ---------------------------------------------------------------------------

create table public.sessions (
  id         text primary key default ('evt-' || substr(gen_random_uuid()::text, 1, 8)),
  code       text not null references public.courses (code) on delete cascade,
  title      text not null,
  venue      text not null,
  date       date not null,
  start_time time not null,
  end_time   time not null,
  slot_id    text references public.timetable_slots (id) on delete set null,
  moved_from text,
  status     text not null default 'scheduled' check (status in ('scheduled', 'live', 'paused', 'closed')),
  capacity   integer not null default 0,
  radius     integer not null default 50 check (radius between 10 and 300),
  lat        double precision,
  lng        double precision,
  ended_at   timestamptz,
  created_by text references public.staff (id) on delete set null,
  check (end_time > start_time)
);

create table public.attendance (
  id                   text primary key default ('l-' || substr(gen_random_uuid()::text, 1, 12)),
  session_id           text not null references public.sessions (id) on delete cascade,
  matric               text not null,
  student_name         text not null,
  checked_in_at        timestamptz not null default now(),
  distance             integer,
  accuracy             real,
  rssi                 integer,
  status               text not null check (status in ('verified', 'approved', 'rejected', 'excused', 'terminated')),
  status_before_excuse text,
  previous_status      text,
  removal              jsonb,
  unique (session_id, matric)
);
create index attendance_by_student on public.attendance (matric);

-- Check-ins the server could not verify on its own (faint beacon, edge of the geofence, poor GPS).
-- They wait for the lecturer in the live room; a decision turns them into an attendance record.
create table public.checkin_flags (
  id         text primary key default ('q-' || substr(gen_random_uuid()::text, 1, 12)),
  session_id text not null references public.sessions (id) on delete cascade,
  matric     text not null,
  student_name text not null,
  reason     text not null check (reason in ('ble-weak', 'out-of-bounds', 'low-accuracy', 'duplicate-device')),
  distance   integer,
  accuracy   real,
  rssi       integer,
  at         timestamptz not null default now(),
  decision   text not null default 'pending' check (decision in ('pending', 'approved', 'rejected'))
);

-- Server-issued rotating room codes. Only a hash is stored; the Edge Functions read and write it.
create table public.room_tokens (
  session_id text primary key references public.sessions (id) on delete cascade,
  token_hash text not null,
  prev_hash  text,
  expires_at timestamptz not null
);

-- ---------------------------------------------------------------------------
-- Excuses
-- ---------------------------------------------------------------------------

create table public.excuses (
  id            text primary key default ('ex-' || substr(gen_random_uuid()::text, 1, 12)),
  session_id    text not null references public.sessions (id) on delete cascade,
  matric        text not null,
  student_name  text not null,
  reason        text not null,
  note          text not null default '',
  leaving_at    time,
  checked_in_at time,
  distance      integer,
  sent_at       timestamptz not null default now(),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  auto          boolean not null default false,
  rule          text,
  decided_by    text,
  decided_at    timestamptz,
  decision_note text
);
create unique index excuses_one_open on public.excuses (session_id, matric) where status = 'pending';

create table public.excuse_rules (
  staff_id text primary key references public.staff (id) on delete cascade,
  rules    jsonb not null default '{}'
);

-- ---------------------------------------------------------------------------
-- Audit log: every change to records that matter, who made it, when
-- ---------------------------------------------------------------------------

create table public.audit_log (
  id       bigserial primary key,
  at       timestamptz not null default now(),
  actor    uuid default auth.uid(),
  tbl      text not null,
  op       text not null,
  row_id   text,
  old_row  jsonb,
  new_row  jsonb
);

create or replace function public.audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (tbl, op, row_id, old_row, new_row)
  values (tg_table_name, tg_op,
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', to_jsonb(new) ->> 'code', to_jsonb(old) ->> 'code'),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create trigger audit_attendance after insert or update or delete on public.attendance for each row execute function public.audit();
create trigger audit_courses after insert or update or delete on public.courses for each row execute function public.audit();
create trigger audit_course_lecturers after insert or delete on public.course_lecturers for each row execute function public.audit();
create trigger audit_staff after insert or update or delete on public.staff for each row execute function public.audit();
create trigger audit_excuses after update on public.excuses for each row execute function public.audit();
create trigger audit_join_requests after update on public.join_requests for each row execute function public.audit();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.staff enable row level security;
alter table public.students enable row level security;
alter table public.courses enable row level security;
alter table public.course_lecturers enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.join_requests enable row level security;
alter table public.sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.checkin_flags enable row level security;
alter table public.room_tokens enable row level security; -- no policies: Edge Functions only
alter table public.excuses enable row level security;
alter table public.excuse_rules enable row level security;
alter table public.audit_log enable row level security;

-- Staff directory: staff can read it (names on courses); ICT manages it.
create policy staff_read on public.staff for select using (public.is_staff());
create policy staff_ict_write on public.staff for all using (public.is_ict()) with check (public.is_ict());

-- Students: a student reads their own row; ICT reads all.
create policy students_read on public.students for select using (matric = public.me_matric() or public.is_ict());
create policy students_name on public.students for update using (matric = public.me_matric()) with check (matric = public.me_matric());

-- Catalogue: any signed-in user may read codes and titles (students see them on their cards;
-- lecturers need them to ask to join). Writes go through the functions below, or ICT.
create policy courses_read on public.courses for select using (auth.uid() is not null);
create policy courses_update on public.courses for update using (public.can_manage(code)) with check (public.can_manage(code));
create policy courses_ict on public.courses for all using (public.is_ict()) with check (public.is_ict());

create policy lecturers_read on public.course_lecturers for select using (auth.uid() is not null);
create policy lecturers_ict on public.course_lecturers for all using (public.is_ict()) with check (public.is_ict());

-- Timetable: readable by staff (room-clash warnings); lecturers edit their own courses' slots.
create policy slots_read on public.timetable_slots for select using (public.is_staff());
create policy slots_write on public.timetable_slots for all using (public.can_manage(course)) with check (public.can_manage(course));

-- Join requests: the requester, the course's lecturers and ICT can see them. Deciding is a function.
create policy joins_read on public.join_requests for select using (staff_id = public.me_staff() or public.can_manage(code));
create policy joins_insert on public.join_requests for insert
  with check (staff_id = public.me_staff() and status = 'pending' and not public.teaches(code));
create policy joins_withdraw on public.join_requests for delete using (staff_id = public.me_staff() and status = 'pending');

-- Sessions: lecturers manage their own; students can read sessions (to find the class now).
create policy sessions_read on public.sessions for select using (public.can_manage(code) or public.me_matric() is not null);
create policy sessions_write on public.sessions for all using (public.can_manage(code)) with check (public.can_manage(code));

-- Attendance: the one shared record. Student reads own; lecturer reads and settles their sessions'.
create policy attendance_read on public.attendance for select using (
  matric = public.me_matric()
  or public.is_ict()
  or exists (select 1 from sessions s where s.id = session_id and public.teaches(s.code))
);
create policy attendance_lecturer_insert on public.attendance for insert with check (
  status in ('approved', 'rejected')
  and exists (select 1 from sessions s where s.id = session_id and public.teaches(s.code) and s.status <> 'scheduled')
);
create policy attendance_lecturer_retract on public.attendance for delete using (
  status in ('approved', 'rejected')
  and exists (select 1 from sessions s where s.id = session_id and public.teaches(s.code))
);

create policy flags_read on public.checkin_flags for select using (
  exists (select 1 from sessions s where s.id = session_id and public.can_manage(s.code))
);

-- Excuses: students send and read their own; lecturers read theirs. Deciding is a function.
create policy excuses_read on public.excuses for select using (
  matric = public.me_matric()
  or exists (select 1 from sessions s where s.id = session_id and public.can_manage(s.code))
);

create policy rules_own on public.excuse_rules for all using (staff_id = public.me_staff()) with check (staff_id = public.me_staff());
create policy audit_ict on public.audit_log for select using (public.is_ict());

-- ---------------------------------------------------------------------------
-- Actions (SECURITY DEFINER: each checks who is asking before it writes)
-- ---------------------------------------------------------------------------

-- A lecturer adds a course they teach, with its weekly slots, in one step. ICT may name the lecturer.
create or replace function public.add_course(p_code text, p_title text, p_enrolled integer, p_lecturer text, p_slots jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare me text := public.me_staff(); who text;
begin
  if me is null then raise exception 'Only staff can add courses'; end if;
  who := case when public.is_ict() then coalesce(p_lecturer, me) else me end;
  insert into courses (code, title, enrolled, created_by) values (p_code, p_title, coalesce(p_enrolled, 0), me);
  insert into course_lecturers (code, staff_id) values (p_code, who);
  insert into timetable_slots (course, day, start_time, end_time, venue)
  select p_code, (s ->> 'day')::smallint, (s ->> 'start')::time, (s ->> 'end')::time, s ->> 'venue'
  from jsonb_array_elements(coalesce(p_slots, '[]'::jsonb)) s;
end $$;

-- Delete a course: ICT, or its only lecturer. Co-lecturers leave instead.
create or replace function public.delete_course(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_ict() or (public.teaches(p_code) and (select count(*) from course_lecturers where code = p_code) = 1)) then
    raise exception 'Only ICT or the course''s only lecturer can delete it';
  end if;
  delete from courses where code = p_code;
end $$;

create or replace function public.leave_course(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.teaches(p_code) then raise exception 'You do not teach this course'; end if;
  if (select count(*) from course_lecturers where code = p_code) < 2 then raise exception 'The last lecturer cannot leave; delete the course instead'; end if;
  delete from course_lecturers where code = p_code and staff_id = public.me_staff();
end $$;

-- Approve or decline a request to co-lecture. The course's lecturers or ICT decide.
create or replace function public.decide_join(p_id text, p_decision text)
returns void language plpgsql security definer set search_path = public as $$
declare r join_requests; me text := public.me_staff();
begin
  select * into r from join_requests where id = p_id for update;
  if r is null or r.status <> 'pending' then raise exception 'Request not found or already decided'; end if;
  if not public.can_manage(r.code) then raise exception 'Only this course''s lecturers or ICT can decide'; end if;
  if p_decision not in ('approved', 'declined') then raise exception 'Bad decision'; end if;
  update join_requests set status = p_decision, decided_by = (select name from staff where id = me), decided_at = now() where id = p_id;
  if p_decision = 'approved' then
    insert into course_lecturers (code, staff_id) values (r.code, r.staff_id) on conflict do nothing;
  end if;
end $$;

-- Open, pause or close a session. Closed is final.
create or replace function public.set_session_status(p_id text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare s sessions;
begin
  select * into s from sessions where id = p_id for update;
  if s is null or not public.can_manage(s.code) then raise exception 'Not your session'; end if;
  if s.status = 'closed' then raise exception 'The session is closed'; end if;
  update sessions set status = p_status, ended_at = case when p_status = 'closed' then now() else ended_at end where id = p_id;
  if p_status = 'closed' then delete from room_tokens where session_id = p_id; end if;
end $$;

-- Settle a flagged check-in from the live room.
create or replace function public.decide_flag(p_id text, p_decision text)
returns void language plpgsql security definer set search_path = public as $$
declare f checkin_flags; s sessions;
begin
  select * into f from checkin_flags where id = p_id for update;
  select * into s from sessions where id = f.session_id;
  if f is null or not public.can_manage(s.code) then raise exception 'Not your session'; end if;
  if p_decision = 'pending' then
    delete from attendance where session_id = f.session_id and matric = f.matric and status in ('approved', 'rejected');
  else
    insert into attendance (session_id, matric, student_name, checked_in_at, distance, accuracy, rssi, status)
    values (f.session_id, f.matric, f.student_name, f.at, f.distance, f.accuracy, f.rssi, p_decision)
    on conflict (session_id, matric) do nothing;
  end if;
  update checkin_flags set decision = p_decision where id = p_id;
end $$;

-- Lecturer asks ICT to remove a record; ICT decides.
create or replace function public.request_removal(p_id text, p_reason text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare a attendance; s sessions;
begin
  select * into a from attendance where id = p_id;
  select * into s from sessions where id = a.session_id;
  if a is null or not public.teaches(s.code) then raise exception 'Not your record'; end if;
  update attendance set removal = jsonb_build_object('reason', p_reason, 'note', p_note, 'by', (select name from staff where id = public.me_staff()), 'at', to_char(now(), 'HH24:MI'), 'status', 'requested') where id = p_id;
end $$;

create or replace function public.decide_removal(p_id text, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare who text := (select name from staff where id = public.me_staff());
begin
  if not public.is_ict() then raise exception 'Only ICT and QA can decide removals'; end if;
  update attendance set
    removal = removal || jsonb_build_object('status', p_decision, 'decidedBy', who, 'decisionNote', p_note),
    previous_status = case when p_decision = 'approved' then status else previous_status end,
    status = case when p_decision = 'approved' then 'terminated' else status end
  where id = p_id and removal ->> 'status' = 'requested';
end $$;

-- A student sends an excuse. The lecturer's standing rules may approve it on arrival.
create or replace function public.submit_excuse(p_session text, p_reason text, p_note text, p_leaving time)
returns text language plpgsql security definer set search_path = public as $$
declare m text := public.me_matric(); s sessions; a attendance; rules jsonb; rule text; new_id text;
begin
  if m is null then raise exception 'Only students send excuses'; end if;
  select * into s from sessions where id = p_session;
  if s is null then raise exception 'Session not found'; end if;
  select * into a from attendance where session_id = p_session and matric = m;
  select er.rules into rules from excuse_rules er join course_lecturers cl on cl.staff_id = er.staff_id where cl.code = s.code limit 1;
  if coalesce((rules ->> 'officialDuty')::boolean, false) and p_reason = 'Official university duty' then rule := 'officialDuty';
  elsif coalesce((rules ->> 'lastMinutes')::boolean, false) and p_leaving is not null and p_leaving >= s.end_time - interval '15 minutes' then rule := 'lastMinutes';
  end if;
  insert into excuses (session_id, matric, student_name, reason, note, leaving_at, checked_in_at, distance, status, auto, rule, decided_by, decided_at)
  values (p_session, m, coalesce((select name from students where matric = m), m), p_reason, coalesce(p_note, ''), p_leaving,
          a.checked_in_at::time, a.distance,
          case when rule is null then 'pending' else 'approved' end, rule is not null, rule,
          case when rule is null then null else 'your lecturer''s standing rule' end,
          case when rule is null then null else now() end)
  returning id into new_id;
  if rule is not null then perform public._mark_excused(array[new_id], 'approved'); end if;
  return new_id;
end $$;

create or replace function public._mark_excused(p_ids text[], p_decision text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update attendance a set
    status_before_excuse = case when p_decision = 'approved' then coalesce(a.status_before_excuse, a.status) else null end,
    status = case when p_decision = 'approved' then 'excused' else coalesce(a.status_before_excuse, a.status) end
  from excuses x
  where x.id = any (p_ids) and a.session_id = x.session_id and a.matric = x.matric and a.status <> 'terminated'
    and (p_decision = 'approved' or a.status_before_excuse is not null);
end $$;

-- The lecturer settles one or many excuses (or moves them back to pending).
create or replace function public.decide_excuses(p_ids text[], p_decision text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare who text := (select name from staff where id = public.me_staff());
begin
  if exists (select 1 from excuses x join sessions s on s.id = x.session_id where x.id = any (p_ids) and not public.can_manage(s.code)) then
    raise exception 'Not your students';
  end if;
  update excuses set status = p_decision, auto = false,
    decided_by = case when p_decision = 'pending' then null else who end,
    decided_at = case when p_decision = 'pending' then null else now() end,
    decision_note = case when p_decision = 'pending' then null else p_note end
  where id = any (p_ids);
  perform public._mark_excused(p_ids, p_decision);
end $$;

-- Internal helpers skip the permission checks, so nobody may call them through the API.
revoke execute on function public._mark_excused(text[], text) from public, anon, authenticated;
revoke execute on function public.audit() from public, anon, authenticated;
revoke execute on function public.link_auth_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: the live room, the console and the student app follow these tables
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.attendance, public.checkin_flags, public.sessions, public.excuses, public.join_requests, public.course_lecturers;
