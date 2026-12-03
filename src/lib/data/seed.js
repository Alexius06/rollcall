import { COURSES, EXCUSES, HOST_EVENTS, HOST_LOGS, STAFF, TIMETABLE } from '../mock.js';

/**
 * First-run data for the local store. Mirrors supabase/seed.sql. Only used until the app is
 * connected to Supabase (see src/lib/data/backend.js).
 *
 * Each session's headcount is no longer a typed number: it is the count of its attendance records.
 * So the fixture sessions get synthetic records up to the numbers they used to claim.
 */

const FIRST = ['Adaeze', 'Tunde', 'Ifeoma', 'Emeka', 'Hauwa', 'Chinedu', 'Blessing', 'Musa', 'Folake', 'Ngozi', 'Ibrahim', 'Osas', 'Kelechi', 'Zainab', 'Tobenna', 'Amaka', 'Yusuf', 'Chiamaka', 'Segun', 'Rukayat', 'Daniel', 'Mercy', 'Uche', 'Halima', 'Femi', 'Ebuka', 'Aisha', 'Kunle', 'Nneka', 'Sani'];
const LAST = ['Okonkwo', 'Bakare', 'Nwosu', 'Eze', 'Abdullahi', 'Obi', 'Etim', 'Danjuma', 'Adeyemi', 'Okafor', 'Sani', 'Igbinedion', 'Anene', 'Yusuf', 'Madu', 'Nnadi', 'Garba', 'Ude', 'Oladipo', 'Lawal', 'Ekong', 'Iwu', 'Okeke', 'Bello', 'Ogunleye', 'Chukwu'];

/** Small deterministic PRNG so every fresh install gets the same records. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const pad2 = (n) => String(n).padStart(2, '0');
const addMins = (hhmm, mins) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m + mins;
  return `${pad2(Math.floor(t / 60) % 24)}:${pad2(t % 60)}`;
};

/** The demo student's own records, so History has something real behind it. */
const ADAEZE = [
  { id: 'l-a1', eventId: 'evt-csc408-lab', time: '10:03', distance: 9, rssi: -53, status: 'verified' },
  { id: 'l-a2', eventId: 'evt-sen401-w6', time: '13:04', distance: 14, rssi: -59, status: 'verified' },
  { id: 'l-a3', eventId: 'evt-gst212', time: '08:21', distance: 58, rssi: -72, status: 'verified' },
  { id: 'l-a4', eventId: 'evt-csc412-w6', time: '09:02', distance: 17, rssi: -60, status: 'verified' },
  { id: 'l-a5', eventId: 'evt-sen405-w5', time: '11:08', distance: 11, rssi: -56, status: 'excused' },
].map((l) => ({ ...l, student: 'Adaeze Okonkwo', matric: 'VUG/CSC/22/1043' }));

export function seedState() {
  // Adaeze is the demo student; leave her unchecked for the live CSC 412 class so the demo can check in.
  const base = HOST_LOGS.filter((l) => !(l.matric === 'VUG/CSC/22/1043' && l.eventId === 'evt-csc412-w7')).concat(ADAEZE);
  const logs = base.map((l) => ({ ...l, removal: null }));
  const taken = new Set(logs.map((l) => `${l.eventId}|${l.matric}`));

  // Pad each session with synthetic verified records up to its old headcount.
  for (const ev of HOST_EVENTS) {
    const counted = logs.filter((l) => l.eventId === ev.id && COUNTS.has(l.status)).length;
    const rand = rng(ev.id.split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
    const dept = ev.code.slice(0, 3);
    for (let i = counted, n = 0; i < ev.checkedIn; n++) {
      const matric = `VUG/${dept}/${pick(rand, ['21', '22', '23'])}/${pad2(Math.floor(rand() * 14))}${pad2(Math.floor(rand() * 100))}`;
      const key = `${ev.id}|${matric}`;
      if (taken.has(key)) continue;
      taken.add(key);
      logs.push({
        id: `l-${ev.id}-${n}`,
        eventId: ev.id,
        student: `${pick(rand, FIRST)} ${pick(rand, LAST)}`,
        matric,
        time: addMins(ev.time, Math.floor(rand() * 18)),
        distance: 4 + Math.floor(rand() * Math.max(6, ev.radius - 8)),
        rssi: -50 - Math.floor(rand() * 22),
        status: 'verified',
        removal: null,
      });
      i++;
    }
  }

  const events = HOST_EVENTS.map(({ checkedIn, ...e }) => e); // eslint-disable-line no-unused-vars

  // Course registration: everyone who attended a course's class is on its list (as if imported from
  // the registry), plus a few registered students who never came, so absentees show up.
  const codeOf = Object.fromEntries(events.map((e) => [e.id, e.code]));
  const enrolKeys = new Set(logs.map((l) => `${l.matric}|${codeOf[l.eventId]}`));
  for (const code of new Set(events.map((e) => e.code))) {
    for (let i = 0; i < 3; i++) enrolKeys.add(`VUG/${code.slice(0, 3)}/23/${9100 + i}|${code}`);
  }
  const enrolments = [...enrolKeys].filter((k) => !k.endsWith('|undefined')).map((k) => {
    const [matric, code] = k.split('|');
    return { matric, code, source: 'registry', at: null };
  });

  return {
    version: SCHEMA_VERSION,
    staff: STAFF.map((s) => ({ ...s, active: true })),
    courses: COURSES.map((c) => ({ ...c })),
    timetable: TIMETABLE.map((t) => ({ ...t })),
    events,
    logs,
    excuses: EXCUSES.map((x) => ({ ...x })),
    excuseRules: {},
    flags: [],
    enrolments,
    passes: [], // student passes: matric + contact email + phone (src/lib/data/pass.js)
    joinRequests: [
      // A pending request so the co-lecturer flow has something to show on first run.
      { id: 'jr-seed-1', code: 'CSC412', staffId: 'stf-bello', note: 'I take the replication and consensus weeks.', at: '08:40', status: 'pending' },
    ],
  };
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

/** Record statuses that count as "was in the room". */
export const COUNTS = new Set(['verified', 'approved', 'excused']);

/** Bump when the stored shape changes; older saved data is replaced with a fresh seed. */
export const SCHEMA_VERSION = 3;
