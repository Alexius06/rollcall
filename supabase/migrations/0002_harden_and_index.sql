-- Follow-up from Supabase's security and performance advisors.

-- Signed-out visitors may not call any RollCall function. Signed-in users may call the actions;
-- each one checks the caller's role before it writes.
revoke execute on function
  public.add_course(text, text, integer, text, jsonb),
  public.delete_course(text),
  public.leave_course(text),
  public.decide_join(text, text),
  public.set_session_status(text, text),
  public.decide_flag(text, text),
  public.request_removal(text, text, text),
  public.decide_removal(text, text, text),
  public.submit_excuse(text, text, text, time),
  public.decide_excuses(text[], text, text),
  public.me_staff(),
  public.me_matric(),
  public.is_ict(),
  public.is_staff(),
  public.teaches(text),
  public.can_manage(text)
from public, anon;

grant execute on function
  public.add_course(text, text, integer, text, jsonb),
  public.delete_course(text),
  public.leave_course(text),
  public.decide_join(text, text),
  public.set_session_status(text, text),
  public.decide_flag(text, text),
  public.request_removal(text, text, text),
  public.decide_removal(text, text, text),
  public.submit_excuse(text, text, text, time),
  public.decide_excuses(text[], text, text),
  public.me_staff(),
  public.me_matric(),
  public.is_ict(),
  public.is_staff(),
  public.teaches(text),
  public.can_manage(text)
to authenticated;

-- Evaluate auth.uid() once per query, not once per row.
drop policy courses_read on public.courses;
create policy courses_read on public.courses for select using ((select auth.uid()) is not null);
drop policy lecturers_read on public.course_lecturers;
create policy lecturers_read on public.course_lecturers for select using ((select auth.uid()) is not null);

-- Indexes for the foreign keys the app filters and joins on.
create index if not exists checkin_flags_session on public.checkin_flags (session_id);
create index if not exists course_lecturers_staff on public.course_lecturers (staff_id);
create index if not exists courses_created_by on public.courses (created_by);
create index if not exists join_requests_staff on public.join_requests (staff_id);
create index if not exists sessions_code on public.sessions (code);
create index if not exists sessions_created_by on public.sessions (created_by);
create index if not exists sessions_slot on public.sessions (slot_id);
create index if not exists timetable_slots_course on public.timetable_slots (course);
