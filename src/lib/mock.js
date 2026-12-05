/** Fixture data. Replace with Supabase / API calls. */

export const HOST_EVENTS = [
  { id: 'evt-csc412-w7', title: 'Distributed Systems, week 7', code: 'CSC412', venue: 'Lecture Hall 2, Science Block', date: '2026-10-13', time: '09:00', end: '11:00', slotId: 'csc412-tue', status: 'live', checkedIn: 96, capacity: 140, radius: 50 },
  { id: 'evt-sen405-studio', title: 'Software Architecture studio', code: 'SEN405', venue: 'Computer Lab B', date: '2026-10-13', time: '11:00', end: '13:00', slotId: 'sen405-tue', status: 'live', checkedIn: 31, capacity: 45, radius: 25 },
  { id: 'evt-mth301-w7', title: 'Numerical Analysis', code: 'MTH301', venue: 'Lecture Hall 1', date: '2026-10-13', time: '14:00', end: '16:00', slotId: 'mth301-tue', status: 'scheduled', checkedIn: 0, capacity: 120, radius: 50 },
  { id: 'evt-csc499-clinic', title: 'Final-year project clinic', code: 'CSC499', venue: 'Seminar Room 4', date: '2026-10-14', time: '10:00', end: '12:00', slotId: 'csc499-wed', status: 'scheduled', checkedIn: 0, capacity: 30, radius: 25 },
  { id: 'evt-csc408-lab', title: 'Database Systems lab', code: 'CSC408', venue: 'Computer Lab A', date: '2026-10-12', time: '10:00', end: '13:00', slotId: 'csc408-mon', status: 'closed', checkedIn: 58, capacity: 60, radius: 25 },
  { id: 'evt-sen401-w6', title: 'Software Engineering, week 6', code: 'SEN401', venue: 'Lecture Hall 2, Science Block', date: '2026-10-12', time: '13:00', end: '15:00', slotId: 'sen401-mon', status: 'closed', checkedIn: 104, capacity: 118, radius: 50 },
  { id: 'evt-gst212', title: 'Peace and conflict studies', code: 'GST212', venue: 'Main Auditorium', date: '2026-10-09', time: '08:00', end: '10:00', slotId: 'gst212-fri', status: 'closed', checkedIn: 412, capacity: 520, radius: 100 },
  { id: 'evt-gst223', title: 'Technical writing workshop', code: 'GST223', venue: 'Lecture Hall 3', date: '2026-10-08', time: '12:00', end: '14:00', slotId: 'gst223-thu', status: 'closed', checkedIn: 74, capacity: 90, radius: 50 },
  { id: 'evt-csc412-w6', title: 'Distributed Systems, week 6', code: 'CSC412', venue: 'Lecture Hall 2, Science Block', date: '2026-10-06', time: '09:00', end: '11:00', slotId: 'csc412-tue', status: 'closed', checkedIn: 128, capacity: 140, radius: 50 },
  { id: 'evt-sen405-w5', title: 'Software Architecture studio', code: 'SEN405', venue: 'Computer Lab B', date: '2026-10-05', time: '11:00', end: '13:00', slotId: 'sen405-mon', status: 'closed', checkedIn: 43, capacity: 45, radius: 25 },
];

export const getEvent = (id) => HOST_EVENTS.find((e) => e.id === id);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatDay(date) {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export const HOST_LOGS = [
  { id: 'l01', student: 'Adaeze Okonkwo', matric: 'VUG/CSC/22/1043', eventId: 'evt-csc412-w7', time: '09:02', distance: 11, rssi: -57, status: 'verified' },
  { id: 'l02', student: 'Tunde Bakare', matric: 'VUG/CSC/22/1187', eventId: 'evt-csc412-w7', time: '09:03', distance: 18, rssi: -61, status: 'verified' },
  { id: 'l03', student: 'Ifeoma Nwosu', matric: 'VUG/SEN/22/0562', eventId: 'evt-csc412-w7', time: '09:06', distance: 41, rssi: -91, status: 'rejected' },
  { id: 'l04', student: 'Emeka Eze', matric: 'VUG/CSC/21/0891', eventId: 'evt-csc412-w7', time: '09:07', distance: 27, rssi: -66, status: 'verified' },
  { id: 'l05', student: 'Hauwa Abdullahi', matric: 'VUG/CSC/22/0304', eventId: 'evt-csc412-w7', time: '09:11', distance: 62, rssi: -74, status: 'approved' },
  { id: 'l06', student: 'Chinedu Obi', matric: 'VUG/SEN/21/0775', eventId: 'evt-sen405-studio', time: '11:01', distance: 8, rssi: -52, status: 'verified' },
  { id: 'l07', student: 'Blessing Etim', matric: 'VUG/SEN/21/0219', eventId: 'evt-sen405-studio', time: '11:02', distance: 12, rssi: -55, status: 'verified' },
  { id: 'l08', student: 'Musa Danjuma', matric: 'VUG/CSC/22/1301', eventId: 'evt-csc408-lab', time: '10:04', distance: 9, rssi: -54, status: 'verified' },
  { id: 'l09', student: 'Folake Adeyemi', matric: 'VUG/CSC/22/0448', eventId: 'evt-csc408-lab', time: '10:21', distance: 14, rssi: -58, status: 'excused' },
  { id: 'l10', student: 'Ngozi Okafor', matric: 'VUG/SEN/22/0990', eventId: 'evt-sen401-w6', time: '13:05', distance: 22, rssi: -63, status: 'verified' },
  { id: 'l11', student: 'Ibrahim Sani', matric: 'VUG/CSC/21/0633', eventId: 'evt-sen401-w6', time: '13:09', distance: 55, rssi: -88, status: 'rejected' },
  { id: 'l12', student: 'Osas Igbinedion', matric: 'VUG/CSC/22/1215', eventId: 'evt-gst212', time: '08:12', distance: 64, rssi: -70, status: 'verified' },
  { id: 'l13', student: 'Kelechi Anene', matric: 'VUG/SEN/22/0147', eventId: 'evt-gst212', time: '08:15', distance: 71, rssi: -73, status: 'verified' },
  { id: 'l14', student: 'Zainab Yusuf', matric: 'VUG/CSC/21/0512', eventId: 'evt-csc412-w6', time: '09:01', distance: 16, rssi: -59, status: 'verified' },
  { id: 'l15', student: 'Tobenna Madu', matric: 'VUG/CSC/22/0826', eventId: 'evt-csc412-w6', time: '09:14', distance: 33, rssi: -69, status: 'verified' },
  { id: 'l16', student: 'Adaeze Okonkwo', matric: 'VUG/CSC/22/1043', eventId: 'evt-gst223', time: '12:02', distance: 19, rssi: -60, status: 'verified' },
];

export const ATTENDEE_HISTORY = [
  { id: 'h01', title: 'Software Engineering, week 6', code: 'SEN401', venue: 'Lecture Hall 2', date: '2026-10-12', time: '13:04', status: 'verified', distance: 14, accuracy: 3.8, rssi: -59 },
  { id: 'h02', title: 'Database Systems lab', code: 'CSC408', venue: 'Computer Lab A', date: '2026-10-12', time: '10:03', status: 'verified', distance: 9, accuracy: 2.9, rssi: -53 },
  { id: 'h03', title: 'Peace and conflict studies', code: 'GST212', venue: 'Main Auditorium', date: '2026-10-09', time: '08:21', status: 'verified', distance: 58, accuracy: 6.1, rssi: -72 },
  { id: 'h04', title: 'Technical writing workshop', code: 'GST223', venue: 'Lecture Hall 3', date: '2026-10-08', time: '12:06', status: 'rejected', distance: 52, accuracy: 4.4, rssi: -92, note: 'Bluetooth beacon not detected. The host rejected this check-in.' },
  { id: 'h05', title: 'Distributed Systems, week 6', code: 'CSC412', venue: 'Lecture Hall 2', date: '2026-10-06', time: '09:02', status: 'verified', distance: 17, accuracy: 3.1, rssi: -60 },
  { id: 'h06', title: 'Software Architecture studio', code: 'SEN405', venue: 'Computer Lab B', date: '2026-10-05', time: '11:08', status: 'excused', distance: 11, accuracy: 3.3, rssi: -56, note: 'Left at 11:50 for a medical appointment. Approved by host.' },
  { id: 'h07', title: 'Numerical Analysis', code: 'MTH301', venue: 'Lecture Hall 1', date: '2026-10-05', time: '14:02', status: 'verified', distance: 21, accuracy: 4.0, rssi: -64 },
  { id: 'h08', title: 'Peace and conflict studies', code: 'GST212', venue: 'Main Auditorium', date: '2026-10-02', time: '08:09', status: 'verified', distance: 44, accuracy: 5.2, rssi: -69 },
  { id: 'h09', title: 'Distributed Systems, week 5', code: 'CSC412', venue: 'Lecture Hall 2', date: '2026-09-29', time: '09:05', status: 'verified', distance: 13, accuracy: 3.5, rssi: -58 },
  { id: 'h10', title: 'Software Engineering, week 5', code: 'SEN401', venue: 'Lecture Hall 2', date: '2026-09-28', time: '13:01', status: 'verified', distance: 19, accuracy: 3.7, rssi: -61 },
];

/** The signed-in student in the attendee demo (synthetic). */
export const ATTENDEE = { name: 'Adaeze Okonkwo', first: 'Adaeze', matric: 'VUG/CSC/22/1043', streak: 14 };

/* ------------------------------------------------------------------ */
/* Staff directory, course catalogue and weekly timetable               */
/* ------------------------------------------------------------------ */

/**
 * Staff directory (synthetic). In production this is synced from HR / the registry; a staff
 * account can only sign in if its address is in this list. `role` decides which pages open:
 *   host -> host console + live room       ict -> oversight (courses, removal requests)
 */
export const STAFF = [
  { id: 'stf-okafor', name: 'Dr Chidi Okafor', email: 'c.okafor@veritas.edu.ng', role: 'host', dept: 'Computer Science' },
  { id: 'stf-bello', name: 'Dr Amina Bello', email: 'a.bello@veritas.edu.ng', role: 'host', dept: 'Software Engineering' },
  { id: 'stf-musa', name: 'Mr Ibrahim Musa', email: 'i.musa@veritas.edu.ng', role: 'host', dept: 'Mathematics' },
  { id: 'stf-eze', name: 'Dr Ngozi Eze', email: 'n.eze@veritas.edu.ng', role: 'host', dept: 'Pure and Applied Chemistry' },
  { id: 'stf-gst', name: 'Mrs Funmi Alade', email: 'f.alade@veritas.edu.ng', role: 'host', dept: 'General Studies' },
  { id: 'stf-ict', name: 'Kunle Adebayo', email: 'ict.attendance@veritas.edu.ng', role: 'ict', dept: 'ICT and Quality Assurance' },
];

/**
 * Local demo only: the password shared by the synthetic staff accounts above. It lives in
 * .env.local (VITE_DEMO_STAFF_PASSWORD), never in the code. Unset = demo staff sign-in is off.
 */
export const DEMO_STAFF_PASSWORD = import.meta.env.VITE_DEMO_STAFF_PASSWORD || '';

/** Course catalogue. One row per canonical code; `enrolled` comes from course registration. */
export const COURSES = [
  { code: 'CSC412', title: 'Distributed Systems', lecturers: ['stf-okafor'], enrolled: 140 },
  { code: 'CSC408', title: 'Database Systems', lecturers: ['stf-okafor'], enrolled: 60 },
  { code: 'CSC499', title: 'Final-year project', lecturers: ['stf-okafor'], enrolled: 30 },
  { code: 'CSC309', title: 'Operating Systems', lecturers: ['stf-okafor'], enrolled: 96 },
  { code: 'SEN405', title: 'Software Architecture', lecturers: ['stf-bello'], enrolled: 45 },
  { code: 'SEN401', title: 'Software Engineering', lecturers: ['stf-bello'], enrolled: 118 },
  { code: 'MTH301', title: 'Numerical Analysis', lecturers: ['stf-musa'], enrolled: 120 },
  { code: 'PCH201', title: 'Physical Chemistry', lecturers: ['stf-eze'], enrolled: 84 },
  { code: 'GST212', title: 'Peace and Conflict Studies', lecturers: ['stf-gst'], enrolled: 520 },
  { code: 'GST223', title: 'Technical Writing', lecturers: ['stf-gst'], enrolled: 90 },
];

/**
 * Weekly timetable (day: 0 = Sunday … 6 = Saturday). In production this is imported from the
 * academic planning unit's published timetable and is read-only to hosts. A course can have at
 * most one session per slot per week.
 */
export const TIMETABLE = [
  { id: 'csc412-tue', course: 'CSC412', day: 2, start: '09:00', end: '11:00', venue: 'Lecture Hall 2, Science Block' },
  { id: 'csc412-thu', course: 'CSC412', day: 4, start: '09:00', end: '10:00', venue: 'Lecture Hall 2, Science Block' },
  { id: 'csc408-mon', course: 'CSC408', day: 1, start: '10:00', end: '13:00', venue: 'Computer Lab A' },
  { id: 'csc499-wed', course: 'CSC499', day: 3, start: '10:00', end: '12:00', venue: 'Seminar Room 4' },
  { id: 'csc309-wed', course: 'CSC309', day: 3, start: '14:00', end: '16:00', venue: 'Lecture Hall 2, Science Block' },
  { id: 'csc309-fri', course: 'CSC309', day: 5, start: '11:00', end: '12:00', venue: 'Lecture Hall 3' },
  { id: 'sen405-mon', course: 'SEN405', day: 1, start: '11:00', end: '13:00', venue: 'Computer Lab B' },
  { id: 'sen405-tue', course: 'SEN405', day: 2, start: '11:00', end: '13:00', venue: 'Computer Lab B' },
  { id: 'sen401-mon', course: 'SEN401', day: 1, start: '13:00', end: '15:00', venue: 'Lecture Hall 2, Science Block' },
  { id: 'mth301-tue', course: 'MTH301', day: 2, start: '14:00', end: '16:00', venue: 'Lecture Hall 1' },
  { id: 'pch201-thu', course: 'PCH201', day: 4, start: '08:00', end: '10:00', venue: 'Chemistry Lab 1' },
  { id: 'gst212-fri', course: 'GST212', day: 5, start: '08:00', end: '10:00', venue: 'Main Auditorium' },
  { id: 'gst223-thu', course: 'GST223', day: 4, start: '12:00', end: '14:00', venue: 'Lecture Hall 3' },
];

/**
 * Class excuse requests (synthetic). A student sends one when they must leave early or miss a class;
 * the lecturer of that session approves or declines it. Approved = counted as excused.
 */
export const EXCUSES = [
  { id: 'ex-01', eventId: 'evt-csc412-w7', student: 'Tunde Bakare', matric: 'VUG/CSC/22/1187', reason: 'Medical appointment', note: 'Clinic appointment at 10:15. The card is at the faculty office.', checkedInAt: '09:03', distance: 18, leavingAt: '09:55', sentAt: '09:41', status: 'pending' },
  { id: 'ex-02', eventId: 'evt-csc412-w7', student: 'Emeka Eze', matric: 'VUG/CSC/21/0891', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:07', distance: 27, leavingAt: '10:20', sentAt: '09:48', status: 'pending' },
  { id: 'ex-03', eventId: 'evt-csc408-lab', student: 'Musa Danjuma', matric: 'VUG/CSC/22/1301', reason: 'Family emergency', note: '', checkedInAt: '10:04', distance: 9, leavingAt: '11:30', sentAt: '11:26', status: 'pending' },
  { id: 'ex-s1', eventId: 'evt-csc412-w7', student: 'Zainab Yusuf', matric: 'VUG/CSC/21/0512', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:01', distance: 15, leavingAt: '10:20', sentAt: '09:42', status: 'pending' },
  { id: 'ex-s2', eventId: 'evt-csc412-w7', student: 'Tobenna Madu', matric: 'VUG/CSC/22/0826', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:02', distance: 18, leavingAt: '10:20', sentAt: '09:43', status: 'pending' },
  { id: 'ex-s3', eventId: 'evt-csc412-w7', student: 'Amaka Nnadi', matric: 'VUG/CSC/22/0711', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:03', distance: 21, leavingAt: '10:20', sentAt: '09:44', status: 'pending' },
  { id: 'ex-s4', eventId: 'evt-csc412-w7', student: 'Yusuf Garba', matric: 'VUG/CSC/22/0932', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:04', distance: 24, leavingAt: '10:20', sentAt: '09:44', status: 'pending' },
  { id: 'ex-s5', eventId: 'evt-csc412-w7', student: 'Chiamaka Ude', matric: 'VUG/CSC/22/0158', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:05', distance: 27, leavingAt: '10:20', sentAt: '09:46', status: 'pending' },
  { id: 'ex-s6', eventId: 'evt-csc412-w7', student: 'Segun Oladipo', matric: 'VUG/CSC/21/0377', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:06', distance: 30, leavingAt: '10:20', sentAt: '09:47', status: 'pending' },
  { id: 'ex-s7', eventId: 'evt-csc412-w7', student: 'Rukayat Lawal', matric: 'VUG/CSC/22/1120', reason: 'Official university duty', note: 'Convocation choir rehearsal called by the chaplaincy.', checkedInAt: '09:07', distance: 33, leavingAt: '10:20', sentAt: '09:49', status: 'pending' },
  { id: 'ex-h1', eventId: 'evt-csc412-w6', student: 'Tunde Bakare', matric: 'VUG/CSC/22/1187', reason: 'Medical appointment', note: '', checkedInAt: '09:02', distance: 15, leavingAt: '10:00', sentAt: '09:30', status: 'approved', decidedBy: 'Dr Chidi Okafor', decidedAt: '09:35' },
  { id: 'ex-h2', eventId: 'evt-csc408-lab', student: 'Tunde Bakare', matric: 'VUG/CSC/22/1187', reason: 'Something else', note: 'Need to see my adviser.', checkedInAt: '10:03', distance: 11, leavingAt: '11:00', sentAt: '10:40', status: 'declined', decidedBy: 'Dr Chidi Okafor', decidedAt: '10:45', decisionNote: 'Please see your adviser after the lab.' },
  { id: 'ex-04', eventId: 'evt-csc408-lab', student: 'Folake Adeyemi', matric: 'VUG/CSC/22/0448', reason: 'Medical appointment', note: 'Dental check-up at the university clinic.', checkedInAt: '10:21', distance: 14, leavingAt: '12:00', sentAt: '11:40', status: 'approved', decidedBy: 'Dr Chidi Okafor', decidedAt: '11:52' },
];
