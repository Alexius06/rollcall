/**
 * Every change to RollCall's shared records goes through here as an action. The local store runs
 * this reducer directly; with Supabase connected the same action is sent to the database
 * (src/lib/data/remote.js), where row-level security and the SQL constraints enforce the
 * same rules on the server. Keep the two in step.
 *
 * Actions carry the acting user (`by`: { id, name, role }) so the rules can check who is asking.
 */

import { passCheck } from './pass.js';
import { COURSE_CODE_REGEX } from '../courses.js';

const MATRIC_REGEX = /^VUG\/[A-Z]{3}\/[0-9]{2}\/[0-9]{3,5}$/;

const now = (a) => a.at;

export function reducer(state, a) {
  switch (a.type) {
    case 'reset':
      return a.state;

    /* ---------------- Staff (ICT) ---------------- */
    case 'staff/add':
      if (a.by.role !== 'ict' || state.staff.some((s) => s.email === a.staff.email)) return state;
      return { ...state, staff: [...state.staff, { ...a.staff, active: true }] };
    case 'staff/update':
      if (a.by.role !== 'ict') return state;
      return { ...state, staff: state.staff.map((s) => (s.id === a.id ? { ...s, ...a.patch } : s)) };

    /* ---------------- Student passes (local mode; claim_pass() on the server) ---------------- */
    case 'pass/claim': {
      const r = passCheck(state.passes, a.pass, a.ts);
      if (r.kind !== 'new') return state;
      return { ...state, passes: [...(state.passes ?? []), { ...a.pass, boundAt: a.ts, movedAt: null }] };
    }
    case 'pass/move': {
      const r = passCheck(state.passes, a.pass, a.ts);
      if (r.kind !== 'other-phone' || r.canMoveAt) return state;
      return { ...state, passes: state.passes.map((p) => (p.matric === a.pass.matric ? { ...p, device: a.pass.device, movedAt: a.ts } : p)) };
    }

    case 'pass/reset':
      // ICT only: the pass lets go of its email and phone; the student claims it again at next sign-in.
      if (a.by?.role !== 'ict') return state;
      return { ...state, passes: (state.passes ?? []).filter((p) => p.matric !== a.matric) };

    /* ---------------- Enrolment (who is expected at which course's classes) ---------------- */
    case 'enrol/mine': {
      // A student replaces the courses from their own course form. Lecturer and registry rows stay.
      if (a.by?.role !== 'student') return state;
      const matric = a.by.id;
      const codes = [...new Set(a.codes)].filter((c) => COURSE_CODE_REGEX.test(c)).slice(0, 40);
      const kept = (state.enrolments ?? []).filter((e) => !(e.matric === matric && e.source === 'form'));
      const held = new Set(kept.filter((e) => e.matric === matric).map((e) => e.code));
      return { ...state, enrolments: [...kept, ...codes.filter((c) => !held.has(c)).map((code) => ({ matric, code, source: 'form', at: a.ts }))] };
    }
    case 'enrol/add': {
      // A course's lecturer (or ICT) adds students by matric number.
      if (!canManage(state, a.by, a.code)) return state;
      const source = a.by.role === 'ict' ? 'registry' : 'lecturer';
      const have = new Set((state.enrolments ?? []).filter((e) => e.code === a.code).map((e) => e.matric));
      const fresh = [...new Set(a.matrics)].filter((m) => MATRIC_REGEX.test(m) && !have.has(m));
      return fresh.length ? { ...state, enrolments: [...(state.enrolments ?? []), ...fresh.map((matric) => ({ matric, code: a.code, source, at: a.ts }))] } : state;
    }
    case 'enrol/remove':
      if (!canManage(state, a.by, a.code)) return state;
      return { ...state, enrolments: (state.enrolments ?? []).filter((e) => !(e.code === a.code && e.matric === a.matric)) };
    case 'enrol/import': {
      // ICT imports the registry list. Registry rows replace any other row for the same student and course.
      if (a.by?.role !== 'ict') return state;
      const rows = a.rows.filter((r) => MATRIC_REGEX.test(r.matric) && COURSE_CODE_REGEX.test(r.code));
      const keys = new Set(rows.map((r) => `${r.matric}|${r.code}`));
      const kept = (state.enrolments ?? []).filter((e) => !keys.has(`${e.matric}|${e.code}`));
      return { ...state, enrolments: [...kept, ...[...keys].map((k) => { const [matric, code] = k.split('|'); return { matric, code, source: 'registry', at: a.ts }; })] };
    }

    /* ---------------- Bulk catalogue import (ICT) ---------------- */
    case 'catalogue/import': {
      // rows: { code, title, lecturers: [{ name, email, dept }] }. New staff join the directory as lecturers;
      // new courses are added; existing courses gain any listed lecturer they don't have yet.
      if (a.by?.role !== 'ict') return state;
      let staff = [...state.staff];
      let courses = [...state.courses];
      const idFor = (p) => {
        const email = p.email.toLowerCase();
        let s = staff.find((x) => x.email === email);
        if (!s) {
          s = { id: p.id ?? `stf-${Math.random().toString(36).slice(2, 10)}`, name: p.name || email, email, role: 'host', dept: p.dept || 'Unassigned', active: true };
          staff = [...staff, s];
        }
        return s.id;
      };
      for (const r of a.rows) {
        if (!COURSE_CODE_REGEX.test(r.code)) continue;
        const ids = (r.lecturers ?? []).filter((p) => p.email).map(idFor);
        const at = courses.findIndex((c) => c.code === r.code);
        if (at === -1) courses = [...courses, { code: r.code, title: r.title || r.code, lecturers: ids, enrolled: 0, createdBy: a.by.id }];
        else courses = courses.map((c, i) => (i === at ? { ...c, lecturers: [...new Set([...c.lecturers, ...ids])] } : c));
      }
      return { ...state, staff, courses };
    }

    /* ---------------- Courses ---------------- */
    case 'course/add': {
      // ICT may add for anyone; a lecturer only adds courses they teach. Codes are unique.
      if (state.courses.some((c) => c.code === a.course.code)) return state;
      const lecturers = a.by.role === 'ict' ? a.course.lecturers : [a.by.id];
      const course = { ...a.course, lecturers, createdBy: a.by.id };
      const slots = (a.slots ?? []).map((s, i) => ({ ...s, id: s.id ?? `${a.course.code.toLowerCase()}-${Date.now().toString(36)}-${i}`, course: a.course.code }));
      return { ...state, courses: [...state.courses, course], timetable: [...state.timetable, ...slots] };
    }
    case 'course/update':
      if (!canManage(state, a.by, a.code)) return state;
      return { ...state, courses: state.courses.map((c) => (c.code === a.code ? { ...c, ...a.patch } : c)) };
    case 'course/delete': {
      if (!canDelete(state, a.by, a.code)) return state;
      const gone = new Set(state.events.filter((e) => e.code === a.code).map((e) => e.id));
      return {
        ...state,
        courses: state.courses.filter((c) => c.code !== a.code),
        timetable: state.timetable.filter((t) => t.course !== a.code),
        events: state.events.filter((e) => e.code !== a.code),
        logs: state.logs.filter((l) => !gone.has(l.eventId)),
        excuses: state.excuses.filter((x) => !gone.has(x.eventId)),
        joinRequests: state.joinRequests.filter((r) => r.code !== a.code),
      };
    }
    case 'course/leave': {
      // A co-lecturer steps off a course. The last lecturer cannot leave (delete it instead).
      const course = state.courses.find((c) => c.code === a.code);
      if (!course || !course.lecturers.includes(a.by.id) || course.lecturers.length < 2) return state;
      return { ...state, courses: state.courses.map((c) => (c.code === a.code ? { ...c, lecturers: c.lecturers.filter((id) => id !== a.by.id) } : c)) };
    }

    /* ---------------- Timetable slots ---------------- */
    case 'slot/add':
      if (!canManage(state, a.by, a.slot.course)) return state;
      return { ...state, timetable: [...state.timetable, { ...a.slot, id: a.slot.id ?? `${a.slot.course.toLowerCase()}-${Date.now().toString(36)}` }] };
    case 'slot/remove': {
      const slot = state.timetable.find((t) => t.id === a.id);
      if (!slot || !canManage(state, a.by, slot.course)) return state;
      return { ...state, timetable: state.timetable.filter((t) => t.id !== a.id) };
    }

    /* ---------------- Co-lecturer requests ---------------- */
    case 'join/request': {
      const course = state.courses.find((c) => c.code === a.code);
      const open = state.joinRequests.some((r) => r.code === a.code && r.staffId === a.by.id && r.status === 'pending');
      if (!course || course.lecturers.includes(a.by.id) || open || a.by.role !== 'host') return state;
      return { ...state, joinRequests: [{ id: a.id, code: a.code, staffId: a.by.id, note: a.note ?? '', at: now(a), status: 'pending' }, ...state.joinRequests] };
    }
    case 'join/cancel':
      return { ...state, joinRequests: state.joinRequests.filter((r) => !(r.id === a.id && r.staffId === a.by.id && r.status === 'pending')) };
    case 'join/decide': {
      // The course's current lecturers or ICT decide. Approval adds the requester as a co-lecturer.
      const req = state.joinRequests.find((r) => r.id === a.id);
      if (!req || req.status !== 'pending' || !canManage(state, a.by, req.code)) return state;
      const joinRequests = state.joinRequests.map((r) => (r.id === a.id ? { ...r, status: a.decision, decidedBy: a.by.name, decidedAt: now(a) } : r));
      const courses = a.decision === 'approved' ? state.courses.map((c) => (c.code === req.code && !c.lecturers.includes(req.staffId) ? { ...c, lecturers: [...c.lecturers, req.staffId] } : c)) : state.courses;
      return { ...state, joinRequests, courses };
    }

    /* ---------------- Sessions ---------------- */
    case 'event/add':
      if (!canManage(state, a.by, a.event.code)) return state;
      return { ...state, events: [a.event, ...state.events] };
    case 'event/pin': {
      // The room point students are measured against: captured by the lecturer's phone in the room.
      const ev = state.events.find((e) => e.id === a.id);
      if (!ev || !canManage(state, a.by, ev.code) || ev.status === 'closed') return state;
      return { ...state, events: state.events.map((e) => (e.id === a.id ? { ...e, lat: a.lat, lng: a.lng, pinAccuracy: a.accuracy } : e)) };
    }
    case 'event/status': {
      const ev = state.events.find((e) => e.id === a.id);
      if (!ev || !canManage(state, a.by, ev.code) || ev.status === 'closed') return state;
      return { ...state, events: state.events.map((e) => (e.id === a.id ? { ...e, status: a.status, ...(a.status === 'closed' ? { endedAt: now(a) } : {}) } : e)) };
    }

    /* ---------------- Attendance records ---------------- */
    case 'log/add': {
      // One record per student per session. In Supabase this is a unique index plus the check-in Edge Function.
      const ev = state.events.find((e) => e.id === a.log.eventId);
      if (!ev || ev.status !== 'live') return state;
      if (state.logs.some((l) => l.eventId === a.log.eventId && l.matric === a.log.matric)) return state;
      return { ...state, logs: [{ removal: null, ...a.log }, ...state.logs] };
    }
    case 'log/addMany': {
      const ev = state.events.find((e) => e.id === a.eventId);
      // The lecturer may still settle flagged check-ins after the session ends, but not before it starts.
      if (!ev || ev.status === 'scheduled' || !canManage(state, a.by, ev.code)) return state;
      // A review decision on someone whose record was itself a review decision updates it; otherwise one record per student.
      const QUEUE = ['approved', 'rejected'];
      const decided = new Map(a.logs.filter((l) => QUEUE.includes(l.status)).map((l) => [l.matric, l.status]));
      let logs = decided.size ? state.logs.map((l) => (l.eventId === a.eventId && decided.has(l.matric) && QUEUE.includes(l.status) ? { ...l, status: decided.get(l.matric) } : l)) : state.logs;
      const taken = new Set(logs.filter((l) => l.eventId === a.eventId).map((l) => l.matric));
      const fresh = a.logs.filter((l) => !taken.has(l.matric) && taken.add(l.matric));
      if (fresh.length) logs = [...fresh.map((l) => ({ removal: null, ...l, eventId: a.eventId })), ...logs];
      return logs === state.logs ? state : { ...state, logs };
    }
    case 'flag/decide':
      // Supabase mode only: flagged check-ins come from the server's checkin_flags table.
      return { ...state, flags: (state.flags ?? []).map((f) => (f.id === a.id ? { ...f, decision: a.decision } : f)) };
    case 'log/retract': {
      // Undo a review-queue decision: only approved or rejected records from the queue, by the course's lecturer.
      const log = state.logs.find((l) => l.id === a.id);
      const ev = log && state.events.find((e) => e.id === log.eventId);
      if (!log || !ev || !['approved', 'rejected'].includes(log.status) || !canManage(state, a.by, ev.code)) return state;
      return { ...state, logs: state.logs.filter((l) => l.id !== a.id) };
    }
    case 'log/removalRequest':
      return { ...state, logs: state.logs.map((l) => (l.id === a.id ? { ...l, removal: { ...a.request, by: a.by.name, at: now(a), status: 'requested' } } : l)) };
    case 'log/removalDecide':
      if (a.by.role !== 'ict') return state;
      return {
        ...state,
        logs: state.logs.map((l) => {
          if (l.id !== a.id || !l.removal) return l;
          const removal = { ...l.removal, status: a.decision, decidedBy: a.by.name, decisionNote: a.note };
          return a.decision === 'approved' ? { ...l, removal, previousStatus: l.status, status: 'terminated' } : { ...l, removal };
        }),
      };

    /* ---------------- Excuses ---------------- */
    case 'excuse/submit': {
      const ex = a.excuse;
      if (state.excuses.some((x) => x.eventId === ex.eventId && x.matric === ex.matric && x.status === 'pending')) return state;
      const next = { ...state, excuses: [ex, ...state.excuses] };
      return ex.status === 'approved' ? { ...next, logs: markExcused(next.logs, [ex], 'approved') } : next;
    }
    case 'excuse/decide': {
      const set = new Set(a.ids);
      const decided = a.decision !== 'pending';
      const touched = state.excuses.filter((x) => set.has(x.id));
      return {
        ...state,
        excuses: state.excuses.map((x) => (set.has(x.id) ? { ...x, status: a.decision, auto: false, decidedBy: decided ? a.by.name : undefined, decidedAt: decided ? now(a) : undefined, decisionNote: decided ? a.note : undefined } : x)),
        logs: markExcused(state.logs, touched, a.decision),
      };
    }
    case 'rules/set':
      return { ...state, excuseRules: { ...state.excuseRules, [a.by.id]: a.rules } };

    default:
      return state;
  }
}

/** Keep the attendance record in step with an excuse: approved -> excused, otherwise restore. */
function markExcused(logs, list, decision) {
  const keys = new Set(list.map((x) => `${x.eventId}|${x.matric}`));
  return logs.map((l) => {
    if (!keys.has(`${l.eventId}|${l.matric}`) || l.status === 'terminated') return l;
    if (decision === 'approved') return { ...l, statusBeforeExcuse: l.statusBeforeExcuse ?? l.status, status: 'excused' };
    if (l.statusBeforeExcuse) return { ...l, status: l.statusBeforeExcuse, statusBeforeExcuse: undefined };
    return l;
  });
}

/** ICT, or one of the course's lecturers. */
export function canManage(state, by, code) {
  if (!by) return false;
  if (by.role === 'ict') return true;
  return by.role === 'host' && !!state.courses.find((c) => c.code === code)?.lecturers.includes(by.id);
}

/** ICT, or the course's only lecturer (co-lecturers leave instead of deleting). */
export function canDelete(state, by, code) {
  if (by?.role === 'ict') return true;
  const course = state.courses.find((c) => c.code === code);
  return !!course && course.lecturers.length === 1 && course.lecturers[0] === by?.id;
}
