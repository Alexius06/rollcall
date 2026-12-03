/**
 * Course codes, course colours and the weekly timetable rules.
 *
 * A course code is three letters then three digits, stored without spaces in upper case (CSC412).
 * Whatever a person types is reduced to the first run that fits that pattern; everything else is dropped.
 *   "csc 309"     -> CSC309
 *   "rftbch76890" -> BCH768
 *   "9ihj76"      -> null (no three letters followed by three digits)
 */
export const COURSE_CODE_REGEX = /^[A-Z]{3}[0-9]{3}$/;

export function normalizeCourseCode(raw) {
  if (!raw) return null;
  const squeezed = String(raw).replace(/\s+/g, '').toUpperCase();
  const match = squeezed.match(/[A-Z]{3}[0-9]{3}/);
  return match ? match[0] : null;
}

export const coursePrefix = (code) => (code ? code.slice(0, 3) : '');

/**
 * Display form: "CSC 309". The canonical "CSC309" is only for storage, keys and backend logic;
 * every label a person reads goes through this.
 */
export const displayCode = (code) => (code && COURSE_CODE_REGEX.test(code) ? `${code.slice(0, 3)} ${code.slice(3)}` : code ?? '');

/* ------------------------------------------------------------------ */
/* Course colours: one light field per department prefix                */
/* ------------------------------------------------------------------ */

/**
 * Each prefix owns a hue. `field` is the hero-card light field, `tint` is the chip ink on dark,
 * `wash` the chip ground. SEN keeps the original violet field. Unknown prefixes are hashed onto
 * the spare hues so a new department still gets a stable colour.
 */
const HUES = {
  violet: { glow: '129,102,255', deep: '59,44,134', base: '#211A40', tint: '#D9D1FF' },
  teal: { glow: '47,184,172', deep: '13,84,86', base: '#0E2628', tint: '#BDEDE7' },
  orchid: { glow: '214,93,177', deep: '106,30,88', base: '#2A1225', tint: '#F4CDE9' },
  cobalt: { glow: '76,125,240', deep: '26,52,120', base: '#121D38', tint: '#CADAFB' },
  copper: { glow: '217,138,78', deep: '110,58,24', base: '#2B1A0F', tint: '#F5D7BF' },
  moss: { glow: '132,176,74', deep: '50,82,24', base: '#18220F', tint: '#DCEBC4' },
  cyan: { glow: '64,190,226', deep: '16,82,104', base: '#0E2129', tint: '#C3EBF7' },
  rose: { glow: '232,110,140', deep: '112,32,56', base: '#2A1219', tint: '#F8CFD9' },
};

const PREFIX_HUE = { SEN: 'violet', CSC: 'teal', PCH: 'orchid', MTH: 'cobalt', GST: 'copper', BCH: 'moss' };
const SPARE = ['cyan', 'rose', 'moss', 'copper', 'cobalt', 'orchid', 'teal'];

function hueFor(code) {
  const prefix = coursePrefix(code);
  if (PREFIX_HUE[prefix]) return HUES[PREFIX_HUE[prefix]];
  let h = 0;
  for (const ch of prefix) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[SPARE[h % SPARE.length]];
}

/** Inline style for a course's hero light field. */
export function courseField(code) {
  const h = hueFor(code);
  return {
    background: `radial-gradient(120% 90% at 100% 0%, rgba(${h.glow},0.55) 0%, rgba(${h.glow},0) 55%), radial-gradient(90% 70% at 0% 100%, rgba(${h.deep},0.9) 0%, rgba(${h.deep},0) 70%), ${h.base}`,
  };
}

/** Chip colours: soft wash of the hue with its light tint as ink. */
export function courseChip(code) {
  const h = hueFor(code);
  return { backgroundColor: `rgba(${h.glow},0.16)`, color: h.tint };
}

export const courseTint = (code) => hueFor(code).tint;

/** The course hue as an rgba() colour, for rings, halos and strokes that sit beside the light field. */
export const courseAccent = (code, alpha = 1) => `rgba(${hueFor(code).glow},${alpha})`;

/* ------------------------------------------------------------------ */
/* Timetable                                                           */
/* ------------------------------------------------------------------ */

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Monday of the week that contains `date` (local time). */
export function weekStart(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d;
}

/** The calendar date of a timetable slot in the week of `now`. */
export function slotDate(slot, now) {
  const d = weekStart(now);
  d.setDate(d.getDate() + ((slot.day + 6) % 7));
  return isoDate(d);
}

export function inWeek(dateStr, now) {
  const start = weekStart(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  return t >= start && t < end;
}

export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** "2 h", "1 h 30 min", "50 min" */
export function durationLabel(start, end) {
  if (!start || !end) return '';
  const mins = toMinutes(end) - toMinutes(start);
  if (mins <= 0) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * How many sessions a course may still have this week: one per timetable slot.
 * Returns each slot with the session already created for it (if any).
 */
export function weekAllowance(course, timetable, events, now) {
  const slots = timetable.filter((s) => s.course === course);
  const thisWeek = events.filter((e) => e.code === course && inWeek(e.date, now));
  const rows = slots.map((slot) => ({ slot, date: slotDate(slot, now), session: thisWeek.find((e) => e.slotId === slot.id) ?? null }));
  return { perWeek: slots.length, used: thisWeek.length, rows, left: Math.max(0, slots.length - thisWeek.length) };
}

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "09:00" + 90 -> "10:30" (clamped to the same day). */
export function addMinutes(hhmm, mins) {
  const t = Math.min(23 * 60 + 59, toMinutes(hhmm) + mins);
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

/** Do two same-day time ranges overlap? */
export const overlaps = (aStart, aEnd, bStart, bEnd) => toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);

/** The seven dates (Mon to Sun) of the week containing `now`. */
export function weekDates(now) {
  const start = weekStart(now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
}

/** Minutes before the start when a scheduled class shows as "Starting soon". */
export const SOON_MINUTES = 30;

/**
 * What a session is doing now, in the words people read. The stored status stays live | paused |
 * scheduled | closed; this adds "soon" for a scheduled class about to start (or past its start time
 * and still waiting for the lecturer to open the room).
 *   live -> Ongoing, paused -> Paused, soon -> Starting soon, scheduled -> Upcoming, closed -> Ended
 */
export function sessionPhase(e, now) {
  if (!e) return 'scheduled';
  if (e.status !== 'scheduled') return e.status;
  const today = isoDate(now);
  if (e.date !== today) return 'scheduled';
  const [h, m] = e.time.split(':').map(Number);
  const [eh, em] = (e.end ?? e.time).split(':').map(Number);
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= h * 60 + m - SOON_MINUTES && mins < eh * 60 + em ? 'soon' : 'scheduled';
}
