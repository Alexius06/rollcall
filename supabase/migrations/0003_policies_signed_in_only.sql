-- Every access rule applies to signed-in users only. Signed-out visitors match no rule, so they
-- see nothing (instead of hitting the role helpers they are not allowed to call).
alter policy staff_read on public.staff to authenticated;
alter policy staff_ict_write on public.staff to authenticated;
alter policy students_read on public.students to authenticated;
alter policy students_name on public.students to authenticated;
alter policy courses_read on public.courses to authenticated;
alter policy courses_update on public.courses to authenticated;
alter policy courses_ict on public.courses to authenticated;
alter policy lecturers_read on public.course_lecturers to authenticated;
alter policy lecturers_ict on public.course_lecturers to authenticated;
alter policy slots_read on public.timetable_slots to authenticated;
alter policy slots_write on public.timetable_slots to authenticated;
alter policy joins_read on public.join_requests to authenticated;
alter policy joins_insert on public.join_requests to authenticated;
alter policy joins_withdraw on public.join_requests to authenticated;
alter policy sessions_read on public.sessions to authenticated;
alter policy sessions_write on public.sessions to authenticated;
alter policy attendance_read on public.attendance to authenticated;
alter policy attendance_lecturer_insert on public.attendance to authenticated;
alter policy attendance_lecturer_retract on public.attendance to authenticated;
alter policy flags_read on public.checkin_flags to authenticated;
alter policy excuses_read on public.excuses to authenticated;
alter policy rules_own on public.excuse_rules to authenticated;
alter policy audit_ict on public.audit_log to authenticated;
