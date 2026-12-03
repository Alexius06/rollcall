-- Starting data for a new RollCall project: staff directory, course catalogue, weekly timetable.
-- Synthetic people. Replace with the HR and registry import before real use.
-- Staff sign in after ICT invites them (Authentication > Users > Invite); the email links the account.

insert into public.staff (id, name, email, role, dept) values
  ('stf-okafor', 'Dr Chidi Okafor', 'c.okafor@veritas.edu.ng', 'host', 'Computer Science'),
  ('stf-bello', 'Dr Amina Bello', 'a.bello@veritas.edu.ng', 'host', 'Software Engineering'),
  ('stf-musa', 'Mr Ibrahim Musa', 'i.musa@veritas.edu.ng', 'host', 'Mathematics'),
  ('stf-eze', 'Dr Ngozi Eze', 'n.eze@veritas.edu.ng', 'host', 'Pure and Applied Chemistry'),
  ('stf-gst', 'Mrs Funmi Alade', 'f.alade@veritas.edu.ng', 'host', 'General Studies'),
  ('stf-ict', 'Kunle Adebayo', 'ict.attendance@veritas.edu.ng', 'ict', 'ICT and Quality Assurance');

insert into public.courses (code, title, enrolled) values
  ('CSC412', 'Distributed Systems', 140),
  ('CSC408', 'Database Systems', 60),
  ('CSC499', 'Final-year project', 30),
  ('CSC309', 'Operating Systems', 96),
  ('SEN405', 'Software Architecture', 45),
  ('SEN401', 'Software Engineering', 118),
  ('MTH301', 'Numerical Analysis', 120),
  ('PCH201', 'Physical Chemistry', 84),
  ('GST212', 'Peace and Conflict Studies', 520),
  ('GST223', 'Technical Writing', 90);

insert into public.course_lecturers (code, staff_id) values
  ('CSC412', 'stf-okafor'),
  ('CSC408', 'stf-okafor'),
  ('CSC499', 'stf-okafor'),
  ('CSC309', 'stf-okafor'),
  ('SEN405', 'stf-bello'),
  ('SEN401', 'stf-bello'),
  ('MTH301', 'stf-musa'),
  ('PCH201', 'stf-eze'),
  ('GST212', 'stf-gst'),
  ('GST223', 'stf-gst');

insert into public.timetable_slots (id, course, day, start_time, end_time, venue) values
  ('csc412-tue', 'CSC412', 2, '09:00', '11:00', 'Lecture Hall 2, Science Block'),
  ('csc412-thu', 'CSC412', 4, '09:00', '10:00', 'Lecture Hall 2, Science Block'),
  ('csc408-mon', 'CSC408', 1, '10:00', '13:00', 'Computer Lab A'),
  ('csc499-wed', 'CSC499', 3, '10:00', '12:00', 'Seminar Room 4'),
  ('csc309-wed', 'CSC309', 3, '14:00', '16:00', 'Lecture Hall 2, Science Block'),
  ('csc309-fri', 'CSC309', 5, '11:00', '12:00', 'Lecture Hall 3'),
  ('sen405-mon', 'SEN405', 1, '11:00', '13:00', 'Computer Lab B'),
  ('sen405-tue', 'SEN405', 2, '11:00', '13:00', 'Computer Lab B'),
  ('sen401-mon', 'SEN401', 1, '13:00', '15:00', 'Lecture Hall 2, Science Block'),
  ('mth301-tue', 'MTH301', 2, '14:00', '16:00', 'Lecture Hall 1'),
  ('pch201-thu', 'PCH201', 4, '08:00', '10:00', 'Chemistry Lab 1'),
  ('gst212-fri', 'GST212', 5, '08:00', '10:00', 'Main Auditorium'),
  ('gst223-thu', 'GST223', 4, '12:00', '14:00', 'Lecture Hall 3');
