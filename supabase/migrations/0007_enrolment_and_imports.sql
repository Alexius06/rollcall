-- Course enrolment (who is expected at which course's classes) and ICT bulk imports.
--
-- One row per student per course. Sources, weakest to strongest:
--   form     : the student's own course form (read on their phone; only the codes are sent)
--   lecturer : added by one of the course's lecturers
--   registry : imported by ICT from the official registration list
-- The code need not be in the catalogue yet: a student enrolled on a course no lecturer has added
-- sees its classes the day the lecturer adds it. "Missed" is worked out from these rows, the
-- course's closed sessions and the student's attendance; nothing about absence is stored.

create table public.enrolments (
  matric   text not null check (matric ~ '^VUG/[A-Z]{3}/[0-9]{2}/[0-9]{3,5}$'),
  code     text not null check (code ~ '^[A-Z]{3}[0-9]{3}$'),
  source   text not null check (source in ('form', 'lecturer', 'registry')),
  added_at timestamptz not null default now(),
  added_by text,
  primary key (matric, code)
);
create index enrolments_by_code on public.enrolments (code);

alter table public.enrolments enable row level security;
-- A student reads their own list; a course's lecturers and ICT read the course's list. Writes are functions.
create policy enrolments_read on public.enrolments for select to authenticated
  using (matric = public.me_matric() or public.can_manage(code));

create trigger audit_enrolments after insert or update or delete on public.enrolments for each row execute function public.audit();

-- The student's own course form: replaces their 'form' rows, never a lecturer's or the registry's.
create or replace function public.set_my_courses(p_codes text[])
returns integer language plpgsql security definer set search_path = public as $$
declare m text := public.me_matric(); n integer;
begin
  if m is null then raise exception 'Only students set their courses'; end if;
  if coalesce(array_length(p_codes, 1), 0) > 40 then raise exception 'Too many courses on one form'; end if;
  delete from enrolments where matric = m and source = 'form';
  insert into enrolments (matric, code, source, added_by)
  select distinct m, c, 'form', m from unnest(p_codes) c where c ~ '^[A-Z]{3}[0-9]{3}$'
  on conflict (matric, code) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- A course's lecturer (or ICT) adds students by matric number.
create or replace function public.enrol_students(p_code text, p_matrics text[])
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.can_manage(p_code) then raise exception 'Only this course''s lecturers or ICT can add students'; end if;
  if coalesce(array_length(p_matrics, 1), 0) > 2000 then raise exception 'Add at most 2000 students at a time'; end if;
  insert into enrolments (matric, code, source, added_by)
  select distinct upper(trim(x)), p_code, case when public.is_ict() then 'registry' else 'lecturer' end, public.me_staff()
  from unnest(p_matrics) x where upper(trim(x)) ~ '^VUG/[A-Z]{3}/[0-9]{2}/[0-9]{3,5}$'
  on conflict (matric, code) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.unenrol(p_code text, p_matric text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_manage(p_code) then raise exception 'Only this course''s lecturers or ICT can remove students'; end if;
  delete from enrolments where code = p_code and matric = p_matric;
end $$;

-- ICT imports the registry list: [{ "matric": "VUG/SEN/22/7311", "code": "SEN401" }, ...].
-- Registry rows replace any other source for the same student and course.
create or replace function public.import_enrolments(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_ict() then raise exception 'Only ICT and QA import the registry'; end if;
  if jsonb_array_length(p_rows) > 50000 then raise exception 'Import at most 50000 rows at a time'; end if;
  insert into enrolments (matric, code, source, added_by)
  select distinct on (m, c) m, c, 'registry', public.me_staff()
  from (select upper(trim(r ->> 'matric')) m, upper(trim(r ->> 'code')) c from jsonb_array_elements(p_rows) r) t
  where m ~ '^VUG/[A-Z]{3}/[0-9]{2}/[0-9]{3,5}$' and c ~ '^[A-Z]{3}[0-9]{3}$'
  on conflict (matric, code) do update set source = 'registry', added_by = excluded.added_by, added_at = now();
  get diagnostics n = row_count;
  return n;
end $$;

-- ICT imports courses with their lecturers in one go:
-- [{ "code": "CSC412", "title": "Distributed Systems", "lecturers": [{ "name": "...", "email": "...", "dept": "..." }] }]
-- New addresses join the staff directory as lecturers; new codes join the catalogue; existing courses
-- gain any listed lecturer they don't have yet. Nothing is removed.
create or replace function public.import_catalogue(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; p jsonb; sid text; new_staff int := 0; new_courses int := 0; links int := 0; k int; me text := public.me_staff();
begin
  if not public.is_ict() then raise exception 'Only ICT and QA import the catalogue'; end if;
  if jsonb_array_length(p_rows) > 5000 then raise exception 'Import at most 5000 courses at a time'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    continue when coalesce(r ->> 'code', '') !~ '^[A-Z]{3}[0-9]{3}$';
    insert into courses (code, title, created_by)
    values (r ->> 'code', coalesce(nullif(trim(r ->> 'title'), ''), r ->> 'code'), me)
    on conflict (code) do nothing;
    get diagnostics k = row_count; new_courses := new_courses + k;
    for p in select * from jsonb_array_elements(coalesce(r -> 'lecturers', '[]'::jsonb)) loop
      continue when lower(trim(coalesce(p ->> 'email', ''))) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$';
      sid := null;
      select id into sid from staff where email = lower(trim(p ->> 'email'));
      if sid is null then
        insert into staff (name, email, role, dept)
        values (coalesce(nullif(trim(p ->> 'name'), ''), lower(trim(p ->> 'email'))), lower(trim(p ->> 'email')), 'host', coalesce(nullif(trim(p ->> 'dept'), ''), 'Unassigned'))
        returning id into sid;
        new_staff := new_staff + 1;
      end if;
      insert into course_lecturers (code, staff_id) values (r ->> 'code', sid) on conflict do nothing;
      get diagnostics k = row_count; links := links + k;
    end loop;
  end loop;
  return jsonb_build_object('staff', new_staff, 'courses', new_courses, 'links', links);
end $$;

revoke execute on function public.set_my_courses(text[]), public.enrol_students(text, text[]), public.unenrol(text, text),
  public.import_enrolments(jsonb), public.import_catalogue(jsonb) from public, anon;
grant execute on function public.set_my_courses(text[]), public.enrol_students(text, text[]), public.unenrol(text, text),
  public.import_enrolments(jsonb), public.import_catalogue(jsonb) to authenticated;

alter publication supabase_realtime add table public.enrolments;
