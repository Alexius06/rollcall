import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './backend.js';
import { SCHEMA_VERSION } from './seed.js';
import { deviceHash, deviceId } from '../device.js';

/**
 * Supabase adapter. Loaded only when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set, so it
 * stays out of the main bundle. It maps database rows to the app's shapes, and the app's actions
 * (see reducer.js) to table writes and the SQL functions in supabase/migrations.
 *
 * Row-level security decides what each user can load or change; this file never relies on the
 * browser to enforce a rule.
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

const hm = (t) => (t ? String(t).slice(0, 5) : null);
const clockOf = (ts) => (ts ? new Date(ts).toTimeString().slice(0, 5) : null);
const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/* ------------------------------------------------------------------ */
/* Sign-in                                                             */
/* ------------------------------------------------------------------ */

async function profile(user) {
  const { data: staff } = await supabase.from('staff').select('*').eq('auth_id', user.id).maybeSingle();
  if (staff) {
    if (!staff.active) throw new Error('This account is switched off. Ask ICT to turn it back on.');
    return { role: staff.role, user: staff };
  }
  const { data: student } = await supabase.from('students').select('*').maybeSingle();
  if (student) {
    // The pass lives on one phone. The check-in function refuses other phones too; this just signs them out early.
    if (student.device_hash && student.device_hash !== (await deviceHash())) {
      await supabase.auth.signOut();
      throw new Error('Your pass was moved to another phone, so this one was signed out.');
    }
    return { role: 'student', user: studentUser(student) };
  }
  throw new Error('This account is not in the staff directory or the student list.');
}

const studentUser = (s) => ({ id: s.matric, matric: s.matric, name: s.name ?? s.matric, first: s.name?.split(' ')[0] ?? null, address: s.address, email: s.email });

export async function staffSignIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Email or password is wrong.');
  const p = await profile(data.user);
  if (p.role === 'student') throw new Error('Use the Student tab to sign in.');
  return p.user;
}

export async function studentSendCode(email) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw new Error(error.status === 429 ? 'Too many codes asked for. Wait a minute and try again.' : 'Couldn’t send the code. Try again.');
}

/** Proves the student reads the contact email. They are not a student until studentClaim() succeeds. */
export async function studentVerifyCode(email, token) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error('That code didn’t work. Check it, or send a new one.');
}

/**
 * Tie the university address's matric, the signed-in contact email and this phone (claim_pass in
 * 0005_student_pass.sql). Returns { kind, user } on success, or { kind, ... } explaining the refusal.
 */
export async function studentClaim(address, move = false) {
  const r = await rpc('claim_pass', { p_address: address, p_device: deviceId(), p_move: move });
  if (r.kind === 'other-phone') return { ...r, canMoveAt: r.can_move_at ? new Date(r.can_move_at).getTime() : 0 };
  if (!['new', 'ok', 'moved'].includes(r.kind)) {
    await supabase.auth.signOut(); // a contact email that isn't a student stays signed out
    return r;
  }
  const { data: student } = await supabase.from('students').select('*').maybeSingle();
  return { kind: r.kind, user: studentUser(student) };
}

/** "Forgot which email?": the server sends a code to the email this matric number uses, if any. Always resolves. */
export async function studentRemind(address) {
  await supabase.functions.invoke('remind-contact', { body: { address } }).catch(() => {});
}

export async function studentSetName(matric, name) {
  must(await supabase.from('students').update({ name }).eq('matric', matric));
}

export async function staffSendReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
  if (error) throw new Error('Couldn’t send the reset link. Try again.');
}

/** The session already on this device, if any (used on reload). */
export async function currentSession() {
  const { data } = await supabase.auth.getUser();
  return data.user ? profile(data.user) : null;
}

export const signOut = () => supabase.auth.signOut();

/** An invite or reset link signs the person in as the client starts. True once that session exists. */
export async function linkSignedIn() {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.code === 'same_password' ? 'That’s your current password. Pick a new one.' : error.code === 'weak_password' ? 'That password is too easy to guess. Try a longer one.' : 'Couldn’t save the password. Try again.');
}

/* ------------------------------------------------------------------ */
/* Load: everything this user may see, in the app's shapes             */
/* ------------------------------------------------------------------ */

export async function loadState(session) {
  const isStudent = session.role === 'student';
  const [courses, lecturers, slots, sessions, attendance, excuses, joins, staff, rules, flags, enrolments] = await Promise.all([
    supabase.from('courses').select('*'),
    supabase.from('course_lecturers').select('*'),
    isStudent ? { data: [] } : supabase.from('timetable_slots').select('*'),
    supabase.from('sessions').select('*'),
    supabase.from('attendance').select('*'),
    supabase.from('excuses').select('*'),
    isStudent ? { data: [] } : supabase.from('join_requests').select('*'),
    isStudent ? { data: [] } : supabase.from('staff').select('id, name, email, role, dept, active'),
    isStudent ? { data: [] } : supabase.from('excuse_rules').select('*'),
    isStudent ? { data: [] } : supabase.from('checkin_flags').select('*'),
    supabase.from('enrolments').select('matric, code, source, added_at'),
  ]).then((all) => all.map(must));

  const byCode = {};
  for (const l of lecturers) (byCode[l.code] ??= []).push(l.staff_id);

  return {
    version: SCHEMA_VERSION,
    staff,
    courses: courses.map((c) => ({ code: c.code, title: c.title, enrolled: c.enrolled, lecturers: byCode[c.code] ?? [], createdBy: c.created_by })),
    timetable: slots.map((t) => ({ id: t.id, course: t.course, day: t.day, start: hm(t.start_time), end: hm(t.end_time), venue: t.venue })),
    events: sessions.map((e) => ({ id: e.id, code: e.code, title: e.title, venue: e.venue, date: e.date, time: hm(e.start_time), end: hm(e.end_time), slotId: e.slot_id, movedFrom: e.moved_from, status: e.status, capacity: e.capacity, radius: e.radius, lat: e.lat, lng: e.lng, endedAt: clockOf(e.ended_at) })),
    logs: attendance.map((l) => ({ id: l.id, eventId: l.session_id, student: l.student_name, matric: l.matric, time: clockOf(l.checked_in_at), distance: l.distance, accuracy: l.accuracy, rssi: l.rssi, status: l.status, statusBeforeExcuse: l.status_before_excuse ?? undefined, previousStatus: l.previous_status ?? undefined, removal: l.removal })),
    excuses: excuses.map((x) => ({ id: x.id, eventId: x.session_id, student: x.student_name, matric: x.matric, reason: x.reason, note: x.note, leavingAt: hm(x.leaving_at), checkedInAt: hm(x.checked_in_at), distance: x.distance, sentAt: clockOf(x.sent_at), status: x.status, auto: x.auto, rule: x.rule, decidedBy: x.decided_by, decidedAt: clockOf(x.decided_at), decisionNote: x.decision_note })),
    excuseRules: Object.fromEntries(rules.map((r) => [r.staff_id, r.rules])),
    joinRequests: joins.map((r) => ({ id: r.id, code: r.code, staffId: r.staff_id, note: r.note, at: clockOf(r.requested_at), status: r.status, decidedBy: r.decided_by, decidedAt: clockOf(r.decided_at) })),
    enrolments: enrolments.map((e) => ({ matric: e.matric, code: e.code, source: e.source, at: e.added_at })),
    flags: flags.map((f) => ({ id: f.id, eventId: f.session_id, name: f.student_name, matric: f.matric, reason: f.reason, distance: f.distance, accuracy: f.accuracy, rssi: f.rssi, at: clockOf(f.at), decision: f.decision })),
  };
}

/** Reload when any shared table changes (debounced). Returns an unsubscribe function. */
export function subscribe(reload) {
  let t;
  const soon = () => {
    clearTimeout(t);
    t = setTimeout(reload, 400);
  };
  const channel = supabase.channel('rollcall');
  for (const table of ['attendance', 'checkin_flags', 'sessions', 'excuses', 'join_requests', 'course_lecturers', 'enrolments']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, soon);
  }
  // A phone that slept or lost signal misses changes while it was away: catch up when the socket
  // rejoins and when the page is opened again.
  let joined = false;
  channel.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return;
    if (joined) soon();
    joined = true;
  });
  const onVisible = () => document.visibilityState === 'visible' && soon();
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', soon);
  return () => {
    clearTimeout(t);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', soon);
    supabase.removeChannel(channel);
  };
}

/* ------------------------------------------------------------------ */
/* Send: one action -> the matching write                              */
/* ------------------------------------------------------------------ */

/** ICT: one student's pass, to check before resetting it (RLS lets ICT read students). */
export async function lookupStudent(matric) {
  const { data, error } = await supabase.from('students').select('matric, name, email, bound_at, moved_at, reset_at, device_hash').eq('matric', matric).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const ms = (t) => (t ? new Date(t).getTime() : null);
  return { matric: data.matric, name: data.name, contact: data.email, hasPhone: !!data.device_hash, boundAt: ms(data.bound_at), movedAt: ms(data.moved_at), resetAt: ms(data.reset_at) };
}

const rpc = async (fn, args) => must(await supabase.rpc(fn, args));

export async function send(a) {
  switch (a.type) {
    case 'staff/add': {
      const { id, name, email, role, dept } = a.staff;
      return must(await supabase.from('staff').insert({ id, name, email, role, dept }));
    }
    case 'staff/update':
      return must(await supabase.from('staff').update(a.patch).eq('id', a.id));

    case 'pass/reset':
      return rpc('reset_pass', { p_matric: a.matric });

    case 'enrol/mine':
      return rpc('set_my_courses', { p_codes: a.codes });
    case 'enrol/add':
      return rpc('enrol_students', { p_code: a.code, p_matrics: a.matrics });
    case 'enrol/remove':
      return rpc('unenrol', { p_code: a.code, p_matric: a.matric });
    case 'enrol/import':
      await rpc('import_enrolments', { p_rows: a.rows });
      return { reload: true };
    case 'catalogue/import':
      await rpc('import_catalogue', { p_rows: a.rows.map(({ code, title, lecturers }) => ({ code, title, lecturers: (lecturers ?? []).map(({ name, email, dept }) => ({ name, email, dept })) })) });
      return { reload: true };

    case 'course/add':
      return rpc('add_course', { p_code: a.course.code, p_title: a.course.title, p_enrolled: a.course.enrolled ?? 0, p_lecturer: a.course.lecturers?.[0] ?? null, p_slots: a.slots ?? [] });
    case 'course/update': {
      const { lecturers, ...rest } = a.patch;
      if (Object.keys(rest).length) must(await supabase.from('courses').update(rest).eq('code', a.code));
      if (lecturers) {
        // ICT reassigning: replace the course's lecturer list.
        must(await supabase.from('course_lecturers').delete().eq('code', a.code));
        if (lecturers.length) must(await supabase.from('course_lecturers').insert(lecturers.map((staff_id) => ({ code: a.code, staff_id }))));
      }
      return null;
    }
    case 'course/delete':
      return rpc('delete_course', { p_code: a.code });
    case 'course/leave':
      return rpc('leave_course', { p_code: a.code });

    case 'slot/add': {
      const s = a.slot;
      return must(await supabase.from('timetable_slots').insert({ course: s.course, day: s.day, start_time: s.start, end_time: s.end, venue: s.venue }));
    }
    case 'slot/remove':
      return must(await supabase.from('timetable_slots').delete().eq('id', a.id));

    case 'join/request':
      return must(await supabase.from('join_requests').insert({ code: a.code, staff_id: a.by.id, note: a.note ?? '' }));
    case 'join/cancel':
      return must(await supabase.from('join_requests').delete().eq('id', a.id));
    case 'join/decide':
      return rpc('decide_join', { p_id: a.id, p_decision: a.decision });

    case 'event/add': {
      const e = a.event;
      return must(await supabase.from('sessions').insert({ id: e.id, code: e.code, title: e.title, venue: e.venue, date: e.date, start_time: e.time, end_time: e.end, slot_id: e.slotId ?? null, moved_from: e.movedFrom ?? null, status: e.status, capacity: e.capacity ?? 0, radius: e.radius, lat: e.lat ?? null, lng: e.lng ?? null, created_by: a.by.id }));
    }
    case 'event/status':
      return rpc('set_session_status', { p_id: a.id, p_status: a.status });
    case 'event/pin':
      return must(await supabase.from('sessions').update({ lat: a.lat, lng: a.lng }).eq('id', a.id));

    case 'log/add':
      // Students never write attendance directly: the Edge Function checks the code and location.
      return checkIn(a.log);
    case 'log/addMany':
      return null; // Simulated arrivals exist only in local mode.
    case 'flag/decide':
      return rpc('decide_flag', { p_id: a.id, p_decision: a.decision });
    case 'log/retract':
      return must(await supabase.from('attendance').delete().eq('id', a.id));
    case 'log/removalRequest':
      return rpc('request_removal', { p_id: a.id, p_reason: a.request.reason, p_note: a.request.note ?? '' });
    case 'log/removalDecide':
      return rpc('decide_removal', { p_id: a.id, p_decision: a.decision, p_note: a.note ?? '' });

    case 'excuse/submit':
      return rpc('submit_excuse', { p_session: a.excuse.eventId, p_reason: a.excuse.reason, p_note: a.excuse.note ?? '', p_leaving: a.excuse.leavingAt ?? null });
    case 'excuse/decide':
      return rpc('decide_excuses', { p_ids: a.ids, p_decision: a.decision, p_note: a.note ?? null });
    case 'rules/set':
      return must(await supabase.from('excuse_rules').upsert({ staff_id: a.by.id, rules: a.rules }));

    default:
      return null;
  }
}

/** Student check-in through the Edge Function. Needs the scanned code and a real GPS fix (step 3). */
export async function checkIn(log) {
  const { data, error } = await supabase.functions.invoke('check-in', {
    body: { sessionId: log.eventId, token: log.token, lat: log.lat, lng: log.lng, accuracy: log.accuracy, rssi: log.rssi ?? null, device: deviceId() },
  });
  if (error) {
    // Refusals (expired code, wrong phone, room closed) come back as 4xx with a JSON body that explains.
    const body = await error.context?.json?.().catch(() => null);
    if (body) return body;
    throw new Error('Couldn’t reach the check-in server. Check your connection and try again.');
  }
  return data;
}

/** A fresh rotating code for the live room. */
export async function roomToken(sessionId) {
  const { data, error } = await supabase.functions.invoke('room-token', { body: { sessionId } });
  if (error) throw error;
  return data;
}
