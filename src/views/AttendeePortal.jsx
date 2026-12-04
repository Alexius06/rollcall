import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CalendarClock, Check, CircleAlert, Clock3, History, Keyboard, LogOut, MapPin, ScanLine, Search, Target, X } from 'lucide-react';
import { Overlay } from '../components/ui/Overlay.jsx';
import { StatusMark } from '../components/ui/StatusMark.jsx';
import { formatDay } from '../lib/mock.js';
import { parseCheckInUrl } from '../lib/checkin.js';
import { peekLocalRoomCode, submitCheckIn } from '../lib/sensors.js';
import { useLiveGps } from '../lib/geo.js';
import { useQrScanner } from '../lib/qr.js';
import { BACKEND } from '../lib/data/backend.js';
import { demoDate, demoNow, hhmm, useClock } from '../lib/hooks.js';
import { COUNTS } from '../lib/data/seed.js';
import { cn } from '../lib/cn.js';
import { AnimatePresence, m } from 'motion/react';
import { DURATION, EASE, PRESS_SCALE, SPRING } from '../lib/motion.js';
import { Reveal } from '../components/ui/Reveal.jsx';

/** The disc rests at 150px inside a 176px lens and grows to full size when scanning (scale, not width). */
const DISC_REST = 150 / 176;
import { courseAccent, courseField, displayCode, durationLabel, sessionPhase } from '../lib/courses.js';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { CourseFormSheet } from './CourseForm.jsx';
import { coursesOf, missedClasses } from '../lib/enrolment.js';

const EXCUSE_KIND = { pending: 'excuse-pending', approved: 'excused', declined: 'excuse-declined' };
const EXCUSE_REASONS = ['Medical appointment', 'Family emergency', 'Official university duty', 'Something else'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DEMO = import.meta.env.DEV && BACKEND === 'local';

/**
 * The class this student can check into now: a live session first, else the next one today.
 * In production the scanned code names the session; the server checks the student may attend it.
 */
function pickCurrent(events, now) {
  const today = demoDate();
  const live = events.filter((e) => e.status === 'live').sort((a, b) => a.time.localeCompare(b.time));
  if (live.length) return live[0];
  const t = hhmm(now);
  return events.filter((e) => e.status === 'scheduled' && (e.date > today || (e.date === today && e.time >= t))).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0] ?? null;
}

const initials = (name) => name.split(/[\s/]+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export default function AttendeePortal({ user, events: allEvents = [], logs = [], excuses = [], catalogue = [], enrolments = [], onSetCourses, onCheckIn, onSubmitExcuse, onSignOut }) {
  // Only this student's courses' classes, once we know them (course form, lecturer or registry).
  const myCodes = useMemo(() => coursesOf(enrolments, user.matric), [enrolments, user.matric]);
  const events = useMemo(() => (myCodes.size ? allEvents.filter((e) => myCodes.has(e.code)) : allEvents), [allEvents, myCodes]);
  const [coursesOpen, setCoursesOpen] = useState(() => !myCodes.size && sessionStorage.getItem('rollcall:course-form-later') !== user.matric);
  const closeCourses = () => {
    if (!myCodes.size) sessionStorage.setItem('rollcall:course-form-later', user.matric);
    setCoursesOpen(false);
  };
  const [tab, setTab] = useState('scan'); // scan | history
  const [phase, setPhase] = useState('idle'); // idle | scanning | verifying
  const [sheet, setSheet] = useState(null); // success | oob | review | code | excuse | null
  const [result, setResult] = useState(null);
  const clock = useClock();
  const current = useMemo(() => pickCurrent(events, clock), [events, clock]);
  const byId = useMemo(() => Object.fromEntries(allEvents.map((e) => [e.id, e])), [allEvents]);

  // This student's record for the class now: the same row the lecturer sees.
  const mine = current ? logs.find((l) => l.eventId === current.id) : null;
  const checkedIn = mine && COUNTS.has(mine.status) ? { time: mine.time, distance: mine.distance, session: current } : null;
  const open = current?.status === 'live';

  // History = the student's attendance records (shared with the lecturer) plus their excuse requests.
  const history = useMemo(() => {
    const fromLogs = logs
      .map((l) => {
        const ev = byId[l.eventId];
        if (!ev) return null;
        const note = l.status === 'rejected' ? 'Your lecturer rejected this check-in.' : l.status === 'terminated' ? 'Removed by ICT and Quality Assurance.' : undefined;
        return { id: l.id, kind: 'record', title: ev.title, code: ev.code, venue: ev.venue.split(',')[0], date: ev.date, time: l.time, status: l.status === 'terminated' ? 'rejected' : l.status, distance: l.distance, accuracy: l.accuracy ?? null, rssi: l.rssi ?? null, note };
      })
      .filter(Boolean);
    const fromExcuses = excuses
      .map((x) => {
        const ev = byId[x.eventId];
        if (!ev) return null;
        const detail = `${x.reason}${x.note ? `: ${x.note}` : ''}.`;
        const outcome =
          x.status === 'pending'
            ? ' Waiting for your lecturer.'
            : ` ${x.status === 'approved' ? 'Approved' : 'Declined'} by ${x.decidedBy ?? 'your lecturer'}${x.decisionNote ? `: “${x.decisionNote}”` : '.'}`;
        return { id: x.id, kind: 'excuse', title: ev.title, code: ev.code, venue: ev.venue.split(',')[0], date: ev.date, time: x.leavingAt, status: EXCUSE_KIND[x.status], distance: null, note: detail + outcome };
      })
      .filter(Boolean);
    // Ended classes of the student's courses with no record: missed (or excused, if an excuse was approved).
    const fromMissed = missedClasses({ events, logs, excuses, enrolments, matric: user.matric }).map((l) => {
      const ev = byId[l.eventId];
      const note = l.status === 'missed' ? 'No check-in for this class.' : 'Your excuse was approved, so this counts as attended.';
      return { id: l.id, kind: 'record', title: ev.title, code: ev.code, venue: ev.venue.split(',')[0], date: ev.date, time: ev.time, status: l.status, distance: null, accuracy: null, rssi: null, note };
    });
    return [...fromExcuses, ...fromLogs, ...fromMissed].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  }, [excuses, logs, byId, events, enrolments, user.matric]);
  const [notice, setNotice] = useState('');
  // Real GPS while the check-in tab is open and there is a class to check into.
  const gps = useLiveGps(tab === 'scan' && !!current && !checkedIn);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4200);
    return () => clearTimeout(t);
  }, [notice]);

  // The room closing or the student being counted (say, approved by hand) ends a scan in progress.
  useEffect(() => {
    if (phase === 'scanning' && (!open || checkedIn)) setPhase('idle');
  }, [open, checkedIn, phase]);

  function startScan() {
    if (phase === 'scanning') return setPhase('idle'); // tapping the lens again stops the camera
    if (phase !== 'idle' || checkedIn) return;
    if (!open) return setNotice(current ? 'Your lecturer hasn’t opened the room yet.' : 'No class to check into right now.');
    if (gps.status === 'error') return setNotice(gps.error);
    setNotice('');
    setPhase('scanning');
  }

  /** The camera read something. Returns true to stop scanning. */
  function onRead(text) {
    const code = parseCheckInUrl(text);
    if (!code) {
      setNotice('That isn’t a RollCall room code. Point at the code on the lecturer’s screen.');
      return false;
    }
    if (code.eventId !== current?.id) {
      setNotice(`That code is for a different class, not ${displayCode(current?.code)}.`);
      return false;
    }
    finish(code.token);
    return true;
  }

  async function finish(token, fix = gps.fix) {
    if (!current) return;
    setSheet(null);
    setPhase('verifying');
    let res;
    try {
      res = await submitCheckIn({ event: current, token: token.replace(/\s+/g, '').toLowerCase(), fix });
    } catch (err) {
      res = { kind: 'refused', message: err.message || 'Couldn’t check you in. Try again.' };
    }
    setPhase('idle');
    setResult({ ...res, session: { title: current.title, code: current.code, venue: current.venue.split(',')[0] } });
    if (res.kind === 'verified') {
      // Local mode writes the record here; with Supabase the check-in function already wrote it.
      if (BACKEND === 'local') onCheckIn?.({ id: `l-${Date.now().toString(36)}`, eventId: current.id, time: res.time, distance: res.distance, accuracy: res.accuracy, status: 'verified' });
      setSheet('success');
    } else if (res.kind === 'outside') setSheet('oob');
    else if (res.kind === 'review') setSheet('review');
    else setNotice(res.message);
  }

  /** Development only: a full check-in without a camera or a trip to the room. */
  function demo(outside) {
    const token = peekLocalRoomCode(current?.id);
    if (!token) return setNotice('Open this class’s live room in another tab first; it publishes the code.');
    if (current.lat == null) return setNotice('Pin the room location in the live room first.');
    finish(token, { lat: current.lat + (outside ? 0.0008 : 0.00004), lng: current.lng, accuracy: 4 });
  }

  function submitExcuse({ reason, note, leavingAt }) {
    onSubmitExcuse?.({ eventId: current.id, reason, note, leavingAt, checkedInAt: checkedIn?.time ?? null, distance: checkedIn?.distance ?? null });
  }

  return (
    <div className="flex min-h-[100dvh] justify-center bg-obsidian sm:items-center sm:bg-[#0E0C10] sm:py-6">
      <div className="relative h-[100dvh] w-full max-w-[430px] overflow-hidden bg-obsidian sm:h-[min(880px,calc(100dvh-48px))] sm:rounded-[40px] sm:border sm:border-line sm:shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
        {tab === 'scan' ? (
          <ScanView
            user={user}
            current={current}
            phase={phase}
            gps={gps}
            checkedIn={checkedIn}
            notice={notice}
            records={history}
            onScan={startScan}
            onRead={onRead}
            onCameraError={(msg) => {
              setPhase('idle');
              setNotice(msg);
              setSheet('code');
            }}
            onTypeCode={() => setSheet('code')}
            onDemo={DEMO ? demo : null}
            onExcuse={() => setSheet('excuse')}
            needsCourses={!myCodes.size}
            onCourses={() => setCoursesOpen(true)}
          />
        ) : (
          <HistoryView records={history} courseCount={myCodes.size} onCourses={() => setCoursesOpen(true)} onSignOut={onSignOut} />
        )}

        {/* Bottom navigation, reachable with the thumb */}
        <nav aria-label="Attendee" className="absolute inset-x-0 bottom-0 z-20 grid grid-cols-2 border-t border-line bg-charcoal/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <NavButton active={tab === 'scan'} onClick={() => setTab('scan')} icon={ScanLine} label="Check in" />
          <NavButton active={tab === 'history'} onClick={() => { setPhase('idle'); setTab('history'); }} icon={History} label="History" />
        </nav>

        <SuccessSheet open={sheet === 'success'} result={result} onClose={() => setSheet(null)} onHistory={() => { setSheet(null); setTab('history'); }} />
        <OutOfBoundsSheet open={sheet === 'oob'} result={result} onClose={() => setSheet(null)} />
        <ReviewSheet open={sheet === 'review'} result={result} onClose={() => setSheet(null)} />
        <CodeSheet open={sheet === 'code'} session={current} onClose={() => setSheet(null)} onSubmit={(token) => finish(token)} />
        <CourseFormSheet
          open={coursesOpen}
          onClose={closeCourses}
          user={user}
          catalogue={catalogue}
          enrolments={enrolments.filter((e) => e.matric === user.matric)}
          onSave={(codes) => onSetCourses?.(codes)}
        />
        <ExcuseSheet open={sheet === 'excuse'} session={current} onClose={() => setSheet(null)} onSubmit={submitExcuse} onHistory={() => { setSheet(null); setTab('history'); }} />
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon: Icon, label }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'page' : undefined} className={cn('flex h-[68px] flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors', active ? 'text-iris-300' : 'text-dim hover:text-stone')}>
      <Icon size={22} strokeWidth={active ? 2.25 : 1.75} />
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Check-in view                                                       */
/* ------------------------------------------------------------------ */

function greeting(d) {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function twelveHour(d) {
  const h = d.getHours() % 12 || 12;
  return { time: `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, meridiem: d.getHours() < 12 ? 'AM' : 'PM' };
}

function gpsLine(gps) {
  if (gps.status === 'error') return gps.error;
  if (gps.status === 'weak') return `GPS is rough (±${Math.round(gps.fix.accuracy)} m). Step near a window for a better fix, or scan anyway and your lecturer will decide.`;
  if (gps.status === 'locked') return 'Location ready. Tap to scan the code on the lecturer’s screen.';
  return 'Finding your location. Allow location if your phone asks.';
}

function ScanView({ user, current, phase, gps, checkedIn, notice, records, onScan, onRead, onCameraError, onTypeCode, onDemo, onExcuse, needsCourses, onCourses }) {
  const now = useClock();
  const clock = twelveHour(now);
  const gpsLocked = gps.status === 'locked';
  const gpsKnown = gps.status === 'locked' || gps.status === 'weak';
  const open = current?.status === 'live';
  const code = current?.code ?? 'SEN';
  const phaseNow = current ? sessionPhase(current, now) : 'closed';

  return (
    <div className="scroll-quiet absolute inset-0 flex flex-col overflow-y-auto pb-[84px]">
      {/* Greeting */}
      <Reveal as="header" i={0} className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-iris-800 text-[15px] font-semibold text-iris-100">
          {initials(user.name)}
          <span className={cn('absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-obsidian', checkedIn ? 'bg-verdant' : 'bg-dim')} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-[21px] leading-tight tracking-display">
            {greeting(now)}{user.first ? `, ${user.first}` : ''}
          </p>
          <p className="mt-0.5 text-[13px] text-stone">{`${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`}</p>
        </div>
        <div role="img" className="ml-auto pl-2" title="Attendance this semester" aria-label={attendancePct(records) == null ? "No classes yet this semester" : `Attendance this semester: ${attendancePct(records)} percent`}>
          <AttendanceDial pct={attendancePct(records)} size="sm" />
        </div>
      </Reveal>

      {needsCourses && (
        <Reveal i={1} className="mx-4 mb-3 shrink-0">
          <button type="button" onClick={onCourses} className="flex w-full items-center gap-3 rounded-[20px] bg-charcoal p-4 text-left ring-1 ring-inset ring-line transition-colors hover:bg-graphite">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-action/20 text-iris-300"><BookOpen size={18} aria-hidden /></span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-bone">Add your course form</span>
              <span className="block text-[13px] leading-snug text-stone">So we show only your classes and keep your attendance right.</span>
            </span>
            <ArrowRight size={18} className="ml-auto shrink-0 text-stone" aria-hidden />
          </button>
        </Reveal>
      )}

      {/* Hero card */}
      <Reveal as="section" i={1} aria-label="Current session" className="relative mx-4 shrink-0 overflow-hidden rounded-card p-5 ring-1 ring-inset ring-white/10" style={courseField(code)}>
        <div className="flex items-start justify-between gap-3">
          <StatusMark
            pill
            kind={checkedIn ? 'verified' : current ? phaseNow : 'closed'}
            label={checkedIn ? `Checked in at ${checkedIn.time}` : open ? 'Ongoing · not checked in' : !current ? 'No more classes today' : phaseNow === 'soon' ? 'Starting soon' : phaseNow === 'paused' ? 'Paused' : `Upcoming · ${current.time}`}
            className={checkedIn ? '' : 'text-white/85'}
          />
          {current && <CourseChip code={current.code} onField className="mt-1 rounded-full px-2.5" />}
        </div>

        <p className="mt-5 flex items-baseline font-display leading-[0.82] text-white">
          <span className="text-[76px] tracking-crush">{clock.time}</span>
          <span className="ml-2 text-[22px] tracking-display text-white/75">{clock.meridiem}</span>
        </p>
        <p className="mt-3 truncate text-[14px] text-white/80">
          {current ? `${current.title} · ${current.venue.split(',')[0]} · ${durationLabel(current.time, current.end)}` : 'Nothing left on your timetable today.'}
        </p>

        <dl className="mt-5 grid grid-cols-3 divide-x divide-white/15 border-t border-white/15 pt-4">
          <Stat icon={CalendarClock} label="Starts" value={current?.time ?? '—'} />
          <Stat icon={MapPin} label="GPS" value={checkedIn || !current ? '—' : gpsKnown ? `±${Math.round(gps.fix.accuracy)} m` : gps.status === 'error' ? 'Off' : 'Finding'} state={checkedIn || !current ? undefined : gpsLocked ? 'ok' : 'wait'} />
          <Stat icon={Target} label="Within" value={current ? `${current.radius ?? 50} m` : '—'} />
        </dl>

        <button type="button" onClick={onExcuse} disabled={!current} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-white/20 bg-black/15 text-[14px] font-semibold text-white transition-colors duration-press ease-motion hover:bg-black/30 disabled:opacity-50">
          <LogOut size={16} />
          {checkedIn ? 'Leaving early? Class excuse' : 'Class excuse'}
          <ArrowRight size={16} />
        </button>
      </Reveal>

      {/* The ring */}
      <Reveal i={2} className="flex flex-1 flex-col items-center justify-center px-4 pb-2 pt-4">
        <CheckRing code={code} phase={phase} gpsLocked={gpsLocked} ready={open && gpsKnown} checkedIn={checkedIn} onPress={onScan} onRead={onRead} onCameraError={onCameraError} />
        <p aria-live="polite" className={cn('mt-2 min-h-[40px] max-w-[34ch] text-center text-[13px] leading-snug', notice ? 'text-signal' : gps.status === 'error' && open && !checkedIn ? 'text-madder' : 'text-stone')}>
          {notice ||
            (checkedIn
              ? `Verified ${checkedIn.distance} m from the room point. You’re counted for ${displayCode(current.code)}.`
              : !open
                ? current
                  ? `Check-in opens when your lecturer starts the ${displayCode(current.code)} room.`
                  : 'No class to check into right now.'
                : phase === 'scanning'
                  ? 'Point at the code on the lecturer’s screen. Tap the lens to stop.'
                  : phase === 'verifying'
                    ? 'Checking your location against the room.'
                    : gpsLine(gps))}
        </p>
        {open && !checkedIn && (
          <div className="flex flex-wrap items-center justify-center gap-x-1">
            <button type="button" disabled={phase === 'verifying'} onClick={onTypeCode} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-stone hover:bg-graphite hover:text-bone disabled:opacity-40">
              <Keyboard size={15} aria-hidden />
              Type the code instead
            </button>
            {onDemo && (
              <>
                <button type="button" disabled={phase !== 'idle'} onClick={() => onDemo(false)} className="h-9 rounded-full px-3 text-[12px] font-medium text-dim underline-offset-4 hover:text-stone hover:underline disabled:opacity-40">
                  Demo: in the room
                </button>
                <button type="button" disabled={phase !== 'idle'} onClick={() => onDemo(true)} className="h-9 rounded-full px-3 text-[12px] font-medium text-dim underline-offset-4 hover:text-stone hover:underline disabled:opacity-40">
                  Demo: outside
                </button>
              </>
            )}
          </div>
        )}
      </Reveal>
    </div>
  );
}

function Stat({ icon: Icon, label, value, state }) {
  return (
    <div className="min-w-0 px-3 first:pl-0 last:pr-0">
      <dt className="flex items-center gap-1.5 text-[12px] text-white/70">
        <Icon size={13} aria-hidden />
        {label}
      </dt>
      <dd className={cn('mt-1 flex items-center gap-1.5 truncate text-[15px] font-semibold tabular-nums', state === 'wait' ? 'text-signal' : 'text-white')}>
        {state && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', state === 'ok' ? 'bg-verdant' : 'animate-pulseSoft bg-signal')} aria-hidden />}
        {value}
      </dd>
    </div>
  );
}

/**
 * The check-in ring. Outer track: left arc = GPS, right arc = the room code; each takes the course
 * colour when it is satisfied. The Check in disc wears the same light field as the class card above it.
 * At rest the centre is the Check in button; while scanning it becomes the live camera.
 */
function CheckRing({ code, phase, gpsLocked, ready, checkedIn, onPress, onRead, onCameraError }) {
  const accent = courseAccent(code);
  const scanning = phase !== 'idle';
  const codeRead = phase === 'verifying' || !!checkedIn;
  const R = 140;
  const arc = (from, to) => {
    const p = (a) => [150 + R * Math.cos((a * Math.PI) / 180), 150 + R * Math.sin((a * Math.PI) / 180)];
    const [x1, y1] = p(from);
    const [x2, y2] = p(to);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  return (
    <div className="relative h-[300px] w-[300px] max-w-full">
      {/* A slow, faint halo while the disc is ready to press: it grows 8% and fades, then rests. */}
      {ready && !scanning && !checkedIn && <span className="absolute inset-[75px] animate-halo rounded-full" style={{ backgroundColor: accent }} aria-hidden />}
      <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx="150" cy="150" r="122" fill={accent} fillOpacity=".07" />
        <circle cx="150" cy="150" r="98" fill={accent} fillOpacity=".12" />
        <circle cx="150" cy="150" r={R} fill="none" stroke="#2B2631" strokeWidth="6" />
        <path d={arc(102, 258)} fill="none" stroke={gpsLocked || checkedIn ? accent : '#F0B44C'} strokeWidth="6" strokeLinecap="round" strokeDasharray={gpsLocked || checkedIn ? undefined : '2 9'} style={{ transition: 'stroke .4s' }} />
        <path d={arc(282, 438)} fill="none" stroke={codeRead ? accent : '#F0B44C'} strokeWidth="6" strokeLinecap="round" strokeDasharray={codeRead ? undefined : '2 9'} style={{ transition: 'stroke .4s' }} />
        <text x="150" y="14" textAnchor="middle" fontSize="11" fill="#998E96" fontFamily="Geist Variable, sans-serif">ROOM CODE</text>
        <text x="150" y="294" textAnchor="middle" fontSize="11" fill="#998E96" fontFamily="Geist Variable, sans-serif">GPS</text>
      </svg>

      {/* The focal moment. One disc, three states: the Check in button, the camera while scanning
          (it grows to full size on the spring), then the verdict, which replaces it. Scale only. */}
      <AnimatePresence initial={false}>
        {checkedIn ? (
          <m.div
            key="verdict"
            role="status"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1, transition: SPRING }}
            className="absolute inset-0 m-auto grid h-[150px] w-[150px] place-items-center rounded-full bg-verdant text-obsidian"
          >
            <span className="text-center">
              <Check size={26} strokeWidth={3} className="mx-auto" aria-hidden />
              <span className="mt-1 block font-display text-[26px] leading-none tracking-display">In {checkedIn.time}</span>
              <span className="mt-1 block text-[13px] font-semibold">{checkedIn.distance} m from the room</span>
            </span>
          </m.div>
        ) : (
          <m.button
            key="disc"
            type="button"
            onClick={onPress}
            disabled={phase === 'verifying'}
            aria-label={phase === 'scanning' ? 'Stop scanning' : phase === 'verifying' ? 'Checking you in' : 'Check in: scan the room code'}
            initial={false}
            animate={{ scale: scanning ? 1 : DISC_REST }}
            whileTap={scanning ? undefined : { scale: DISC_REST * PRESS_SCALE }}
            exit={{ opacity: 0, transition: { duration: DURATION.exit, ease: EASE } }}
            transition={SPRING}
            className={cn(
              'absolute inset-0 m-auto grid h-[176px] w-[176px] place-items-center overflow-hidden rounded-full text-white ring-1 ring-inset ring-white/15',
              scanning ? 'bg-black' : 'shadow-card transition-[filter] duration-press ease-motion hover:brightness-110',
            )}
            style={scanning ? { boxShadow: `0 0 0 2px ${accent}` } : courseField(code)}
          >
            {scanning ? (
              <Lens verifying={phase === 'verifying'} onRead={onRead} onError={onCameraError} />
            ) : (
              <span className="font-display text-[33px] leading-[0.9] tracking-display">
                Check
                <br />
                in
              </span>
            )}
          </m.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The live back camera inside the ring, reading the room's QR code. */
function Lens({ verifying, onRead, onError }) {
  const cam = useQrScanner(!verifying, onRead);
  useEffect(() => {
    if (cam.status === 'error') onError?.(cam.error);
  }, [cam.status]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className="absolute inset-0 overflow-hidden rounded-full bg-[#0d0b10]" aria-hidden>
      <video ref={cam.videoRef} className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-500', cam.status === 'scanning' ? 'opacity-100' : 'opacity-0')} playsInline muted />
      {cam.status === 'starting' && !verifying && (
        <span className="absolute inset-0 grid place-items-center text-[12px] font-medium text-white/70">Opening camera</span>
      )}
      {/* Viewfinder corners and the scan line, so the student knows where to aim. */}
      {!verifying && cam.status === 'scanning' && (
        <>
          <span className="absolute inset-[30px] rounded-[14px] border-2 border-white/70 [mask:linear-gradient(#000_0_0)_top_left/22px_22px_no-repeat,linear-gradient(#000_0_0)_top_right/22px_22px_no-repeat,linear-gradient(#000_0_0)_bottom_left/22px_22px_no-repeat,linear-gradient(#000_0_0)_bottom_right/22px_22px_no-repeat]" />
          <span className="absolute inset-x-8 inset-y-8 overflow-hidden">
            <span className="block h-full animate-scan">
              <span className="block h-[2px] w-full bg-iris-300" />
            </span>
          </span>
        </>
      )}
      {verifying && (
        <span className="absolute inset-0 grid place-items-center bg-black/55 backdrop-blur-[2px]">
          <span className="h-10 w-10 animate-spinSlow rounded-full border-[3px] border-white/20 border-t-white" />
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Sheets                                                              */
/* ------------------------------------------------------------------ */

function DistanceBar({ distance, limit, bad }) {
  const span = Math.max(limit * 1.8, distance * 1.15);
  const pos = (m) => `${Math.min(100, (m / span) * 100)}%`;
  return (
    <div>
      <div className="relative h-2 rounded-full bg-graphite">
        <div className={cn('absolute inset-y-0 left-0 rounded-full', bad ? 'bg-madder' : 'bg-verdant')} style={{ width: pos(distance) }} />
        <div className="absolute -top-1.5 h-5 w-[3px] rounded-full bg-bone" style={{ left: pos(limit) }} />
      </div>
      <div className="relative mt-2 h-4 text-[12px] tabular-nums text-stone">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: pos(limit) }}>
          {limit} m limit
        </span>
      </div>
    </div>
  );
}

function BigDistance({ value, tone, icon: Icon }) {
  return (
    <div className="flex items-end gap-4">
      <span className={cn('grid h-14 w-14 shrink-0 place-items-center rounded-full text-obsidian', tone === 'good' ? 'bg-verdant' : 'bg-madder')}>
        <Icon size={28} strokeWidth={2.75} />
      </span>
      <p className={cn('font-display text-[96px] leading-[0.78] tracking-crush', tone === 'good' ? 'text-verdant' : 'text-madder')}>
        {value}
        <span className="ml-1.5 text-[34px] tracking-display">m</span>
      </p>
    </div>
  );
}

function SuccessSheet({ open, result, onClose, onHistory }) {
  return (
    <Overlay open={open} onClose={onClose} side="bottom" position="absolute" title="You’re checked in" footer={
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onHistory} className="btn btn-outline h-14">View history</button>
        <button type="button" onClick={onClose} className="btn btn-primary h-14">Done</button>
      </div>
    }>
      {result && (
        <div className="pt-1">
          <p className="text-[14px] text-stone">
            {result.session.title}, {displayCode(result.session.code)}
            <br />
            {result.session.venue}, {result.time}
          </p>
          <div className="mt-6"><BigDistance value={result.distance} tone="good" icon={Check} /></div>
          <p className="mt-3 text-[14px] text-stone">from the room point, inside the {result.limit} m limit</p>
          <div className="mt-5"><DistanceBar distance={result.distance} limit={result.limit} /></div>
          <dl className="mt-4 divide-y divide-line border-y border-line text-[14px]">
            <Row label="GPS geofence" value={`Verified, ±${Math.round(result.accuracy)} m`} />
            <Row label="Room code" value={`Verified at ${result.time}`} />
          </dl>
        </div>
      )}
    </Overlay>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between py-3">
      <dt className="text-stone">{label}</dt>
      <dd className="flex items-center gap-2 tabular-nums text-verdant">
        <span className="h-2 w-2 rounded-full bg-verdant" aria-hidden />
        {value}
      </dd>
    </div>
  );
}

function OutOfBoundsSheet({ open, result, onClose }) {
  return (
    <Overlay open={open} onClose={onClose} side="bottom" position="absolute" title="You’re outside the room" footer={
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} className="btn btn-outline h-14">Close</button>
        <button type="button" onClick={onClose} className="btn btn-primary h-14">Try again</button>
      </div>
    }>
      {result && (
        <div className="pt-1">
          <BigDistance value={result.distance} tone="bad" icon={CircleAlert} />
          <p className="mt-3 text-[14px] text-stone">from the room point. This session allows {result.limit} m.</p>
          <div className="mt-5"><DistanceBar distance={result.distance} limit={result.limit} bad /></div>
          <p className="mt-4 text-[14px] leading-relaxed text-stone">
            Move inside the room and scan again. If you are already inside, tell your host so they can approve your check-in by hand.
          </p>
        </div>
      )}
    </Overlay>
  );
}

/** Near the edge or a rough GPS fix: the check-in waits for the lecturer, as on the server. */
function ReviewSheet({ open, result, onClose }) {
  const why =
    result?.reason === 'low-accuracy'
      ? `Your GPS fix was too rough (±${Math.round(result.accuracy)} m) to confirm you’re in the room.`
      : `You’re ${result?.distance} m from the room point, just past the ${result?.limit} m limit.`;
  return (
    <Overlay open={open} onClose={onClose} side="bottom" position="absolute" title="Sent to your lecturer" footer={<button type="button" onClick={onClose} className="btn btn-primary h-14 w-full">Done</button>}>
      {result && (
        <div className="pt-1">
          <StatusMark kind="pending" label="Awaiting your lecturer" />
          <p className="mt-4 text-[15px] leading-relaxed text-bone">{why}</p>
          <p className="mt-3 text-[14px] leading-relaxed text-stone">
            Your lecturer sees this in the room and approves or rejects it. Once they decide, it shows in your History. If you’re in the room, you can also tell them now.
          </p>
        </div>
      )}
    </Overlay>
  );
}

/** For a camera that won't open or won't read the screen. The typed code rotates too, and GPS still decides. */
function CodeSheet({ open, session, onClose, onSubmit }) {
  const [code, setCode] = useState('');
  useEffect(() => {
    if (open) setCode('');
  }, [open]);
  const clean = code.replace(/\s+/g, '').toLowerCase();
  const ready = /^[a-z0-9]{8}$/.test(clean);
  return (
    <Overlay
      open={open}
      onClose={onClose}
      side="bottom"
      position="absolute"
      title="Type the room code"
      description={session ? `${session.title}, ${displayCode(session.code)}` : undefined}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className="btn btn-outline h-14">Cancel</button>
          <button type="button" disabled={!ready} onClick={() => onSubmit(clean)} className="btn btn-primary h-14">Check in</button>
        </div>
      }
    >
      <p className="text-[14px] leading-relaxed text-stone">The 8 characters under the QR code on the lecturer’s screen. A new one appears every 20 seconds, so type the one showing now.</p>
      <input
        aria-label="Room code"
        autoFocus
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={9}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="abcd 2345"
        className="input mt-5 text-center font-mono text-[26px] tracking-[0.2em]"
      />
    </Overlay>
  );
}

function ExcuseSheet({ open, session, onClose, onSubmit, onHistory }) {
  const [reason, setReason] = useState(EXCUSE_REASONS[0]);
  const [note, setNote] = useState('');
  const [leavingAt, setLeavingAt] = useState(hhmm(demoNow()));
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (open) {
      setReason(EXCUSE_REASONS[0]);
      setNote('');
      setLeavingAt(hhmm(demoNow()));
      setSent(false);
    }
  }, [open]);

  const s = session ?? { title: '', code: '' };

  return (
    <Overlay
      open={open}
      onClose={onClose}
      side="bottom"
      position="absolute"
      title={sent ? 'Excuse sent' : 'Take a class excuse'}
      description={sent ? undefined : `${s.title}, ${displayCode(s.code)}`}
      footer={
        sent ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onHistory} className="btn btn-outline h-14">View history</button>
            <button type="button" onClick={onClose} className="btn btn-primary h-14">Done</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onClose} className="btn btn-outline h-14">Cancel</button>
            <button type="button" onClick={() => { onSubmit({ reason, note: note.trim(), leavingAt }); setSent(true); }} className="btn btn-primary h-14">Send to lecturer</button>
          </div>
        )
      }
    >
      {sent ? (
        <div className="pt-1">
          <StatusMark pill kind="excuse-pending" />
          <p className="mt-4 text-[15px] leading-relaxed text-stone">Your lecturer will approve or decline it. You’ll see the result in History.</p>
        </div>
      ) : (
        <div className="space-y-5 pt-1">
          <fieldset>
            <legend className="label">Reason</legend>
            <div className="grid grid-cols-2 gap-2">
              {EXCUSE_REASONS.map((r) => (
                <label key={r} className={cn('flex min-h-[64px] cursor-pointer items-center gap-3 rounded-field border px-3.5 text-[14px] leading-snug transition-colors', reason === r ? 'border-action-hi bg-action/15 text-white' : 'border-ash text-bone hover:border-dim')}>
                  <input type="radio" name="excuse-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />
                  <span className={cn('grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-2', reason === r ? 'border-action-hi' : 'border-dim')}>{reason === r && <span className="h-2 w-2 rounded-full bg-action-hi" />}</span>
                  {r}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="leaving-at" className="label">Leaving at</label>
            <input id="leaving-at" type="time" value={leavingAt} onChange={(e) => setLeavingAt(e.target.value)} className="input tabular-nums [color-scheme:dark]" />
          </div>
          <div>
            <label htmlFor="excuse-note" className="label">Note for your lecturer (optional)</label>
            <textarea id="excuse-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="input h-auto resize-none py-3" />
          </div>
        </div>
      )}
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* History view                                                        */
/* ------------------------------------------------------------------ */

function HistoryView({ records, courseCount, onCourses, onSignOut }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const filtered = useMemo(
    () => records.filter((r) => { if (!q) return true; const hay = `${r.title} ${r.code} ${r.venue} ${formatDay(r.date)} ${r.status.replace("-", " ")}`.toLowerCase(); return hay.includes(q) || hay.replace(/\s+/g, '').includes(q.replace(/\s+/g, '')); }),
    [records, q],
  );

  const own = records.filter((r) => r.kind === 'record');
  const attended = own.filter((r) => ATTENDED.has(r.status)).length;
  const pct = attendancePct(records);

  return (
    <div className="absolute inset-0 flex flex-col pb-[68px]">
      <Reveal as="header" i={0} className="shrink-0 px-5 pb-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-display text-[56px] leading-[0.85] tracking-crush">History</h1>
          <button type="button" onClick={onSignOut} className="mt-1 inline-flex h-10 items-center gap-1.5 rounded-full bg-graphite px-4 text-[13px] text-stone hover:bg-ash hover:text-bone">
            <LogOut size={15} />
            Sign out
          </button>
        </div>
        <div className="mt-5 flex items-center gap-4 rounded-card bg-charcoal p-4 ring-1 ring-inset ring-line">
          <AttendanceDial pct={pct} />
          <p className="text-[14px] leading-snug text-stone">
            <span className="block text-[17px] font-semibold text-bone">{attended} of {own.length} {own.length === 1 ? 'session' : 'sessions'}</span>
            attended or excused this semester. Missed classes count too.
          </p>
        </div>
        <button type="button" onClick={onCourses} className="mt-3 flex h-12 w-full items-center gap-2 rounded-full bg-graphite px-4 text-[14px] text-bone hover:bg-ash">
          <BookOpen size={16} className="text-iris-300" aria-hidden />
          {courseCount ? `Your courses · ${courseCount}` : 'Add your course form'}
          <ArrowRight size={16} className="ml-auto text-stone" aria-hidden />
        </button>
        <div className="relative mt-4">
          <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search courses, dates or status" aria-label="Search history" className="input rounded-full pl-11 pr-11 [&::-webkit-search-cancel-button]:hidden" />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-stone hover:bg-graphite"><X size={16} /></button>
          )}
        </div>
      </Reveal>

      <ul className="scroll-quiet min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 pb-6">
        {filtered.length === 0 && (
          <li className="px-6 py-16 text-center">
            {query.trim() ? (
              <>
                <p className="font-display text-[28px] tracking-display">No records found</p>
                <p className="mt-2 text-[14px] text-stone">Nothing matches “{query.trim()}”. Try a course code like CSC 412.</p>
              </>
            ) : (
              <>
                <p className="font-display text-[28px] tracking-display">No classes yet</p>
                <p className="mt-2 text-[14px] text-stone">Your classes show here once your lecturers start them on RollCall.</p>
              </>
            )}
          </li>
        )}
        {filtered.map((r, idx) => (
          <Reveal as="li" i={idx + 1} key={r.id} className="rounded-[20px] bg-charcoal p-4 ring-1 ring-inset ring-line">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[16px] font-semibold leading-snug">{r.title}</p>
                <p className="mt-1 text-[13px] text-stone">{displayCode(r.code)}, {r.venue}</p>
              </div>
              <StatusMark kind={r.status} className="mt-0.5 shrink-0" />
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[13px] tabular-nums text-stone">
              <Clock3 size={13} aria-hidden />
              {formatDay(r.date)}, {r.time}
            </p>
            {r.distance !== null && (
              <dl className="mt-3 grid grid-cols-3 divide-x divide-line border-t border-line pt-3 text-[13px] tabular-nums">
                <Metric label="Distance" value={`${r.distance} m`} />
                <Metric label="GPS accuracy" value={r.accuracy != null ? `±${r.accuracy} m` : '—'} />
                {r.rssi != null && <Metric label="Bluetooth" value={`${r.rssi} dBm`} bad={r.rssi < -85} />}
              </dl>
            )}
            {r.note && <p className="mt-3 text-[13px] leading-snug text-stone">{r.note}</p>}
          </Reveal>
        ))}
      </ul>
    </div>
  );
}

const ATTENDED = new Set(['verified', 'approved', 'excused']);

/** Share of this student's session records that count as attended. Excuse requests are not sessions. */
function attendancePct(records) {
  const own = records.filter((r) => r.kind === 'record');
  if (!own.length) return null; // no classes yet: nothing to score
  return Math.round((own.filter((r) => ATTENDED.has(r.status)).length / own.length) * 100);
}

/** Attendance ring. A thin track keeps the centre open, so the figure sits with room around it. */
function AttendanceDial({ pct, size = 'md' }) {
  const sm = size === 'sm';
  const r = 28.5;
  const C = 2 * Math.PI * r;
  return (
    <span className={cn('relative grid shrink-0 place-items-center', sm ? 'h-[54px] w-[54px]' : 'h-[72px] w-[72px]')} aria-hidden={sm}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="#2B2631" strokeWidth="3.5" />
        {pct != null && <circle cx="32" cy="32" r={r} fill="none" stroke="#F3EFF7" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(pct / 100) * C} ${C}`} />}
      </svg>
      <span className={cn('flex items-baseline font-semibold tabular-nums leading-none', sm ? 'text-[13px]' : 'text-[18px]')}>
        {pct ?? '—'}
        {pct != null && <span className={cn('ml-px font-medium text-stone', sm ? 'text-[9px]' : 'text-[12px]')}>%</span>}
      </span>
    </span>
  );
}

function Metric({ label, value, bad }) {
  return (
    <div className="px-3 first:pl-0 last:pr-0">
      <dt className="text-[11px] text-dim">{label}</dt>
      <dd className={cn('mt-0.5 text-[14px]', bad ? 'text-signal' : 'text-bone')}>{value}</dd>
    </div>
  );
}
