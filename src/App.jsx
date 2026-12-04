import { useEffect, useMemo, useState } from 'react';
import AuthGateway from './views/AuthGateway.jsx';
import SetPassword from './views/SetPassword.jsx';
import { deviceId } from './lib/device.js';
import HostConsole from './views/HostConsole.jsx';
import LiveRoom from './views/LiveRoom.jsx';
import AttendeePortal from './views/AttendeePortal.jsx';
import Oversight from './views/Oversight.jsx';
import { ruleFor } from './views/ExcuseReview.jsx';
import { AnimatePresence, LazyMotion, MotionConfig, m } from 'motion/react';
import { view as viewVariants } from './lib/motion.js';
import { demoNow, hhmm } from './lib/hooks.js';
import { useStore } from './lib/data/store.js';
import { COUNTS } from './lib/data/seed.js';
import { BACKEND } from './lib/data/backend.js';
import { signOutEverywhere } from './lib/data/auth.js';

const loadMotionFeatures = () => import('./lib/motionFeatures.js').then((mod) => mod.default);

/**
 * Central navigation state. No router: `view` decides which screen renders, and the signed-in
 * role decides which views exist at all. Each role sees only its own pages:
 *   student -> auth, attendee
 *   host    -> auth, host console, live room
 *   ict     -> auth, oversight (staff, courses, join and removal requests)
 * The same rules are enforced on the server by row-level security (supabase/schema.sql).
 */
export const ACCESS = {
  student: ['attendee'],
  host: ['host', 'room'],
  ict: ['oversight'],
};
const HOME = { student: 'attendee', host: 'host', ict: 'oversight' };

/** Follow the OS reduced-motion setting. Development builds accept `?motion=full` to review the full motion on a machine that has it switched on. */
const REDUCED_MOTION = import.meta.env.DEV && new URLSearchParams(window.location.search).get('motion') === 'full' ? 'never' : 'user';
if (REDUCED_MOTION === 'never') document.documentElement.classList.add('motion-full');

/** Local mode keeps you signed in across a refresh (this tab only). Supabase keeps its own session. */
const SESSION_KEY = 'rollcall:session';
const readSession = () => {
  if (BACKEND !== 'local') return null;
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
};

/**
 * Supabase invite and reset links arrive as #access_token=...&type=invite|recovery (or #error=... when
 * the link is spent). Read it before the Supabase client consumes the hash.
 */
const LINK = (() => {
  if (BACKEND !== 'supabase') return null;
  const h = new URLSearchParams(window.location.hash.slice(1));
  const type = h.get('type');
  if (type === 'invite' || type === 'recovery') return { kind: type };
  if (h.get('error')) return { kind: 'recovery', expired: true };
  return null;
})();

export default function App() {
  const [link, setLink] = useState(LINK);
  const [session, setSession] = useState(readSession); // { role, user }
  const [view, setView] = useState(() => (session ? HOME[session.role] : 'auth'));
  const [roomId, setRoomId] = useState(null);
  const [notice, setNotice] = useState('');
  const { state, dispatch, status, resetDemo } = useStore(session);

  const allowed = session ? ACCESS[session.role] : [];
  const current = view !== 'auth' && !allowed.includes(view) ? 'auth' : view;

  useEffect(() => {
    if (current !== view) setView(current);
  }, [current, view]);

  // Supabase keeps its own session: pick it up after a reload.
  useEffect(() => {
    if (BACKEND !== 'supabase' || session || LINK) return;
    import('./lib/data/remote.js')
      .then((mod) => mod.currentSession())
      .then((s) => s && signIn(s))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (BACKEND !== 'local') return;
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  }, [session]);

  function signIn(next) {
    setNotice('');
    setSession(next);
    setView(HOME[next.role]);
  }

  function signOut() {
    signOutEverywhere();
    setSession(null);
    setRoomId(null);
    setView('auth');
  }

  // Headcounts are counted from the attendance records, never typed in. With Supabase, "of N registered"
  // is the course's student list (enrolments), the same list the lecturer sees under Courses > Students;
  // local mode keeps the demo's stored figures so the simulated room has someone to wait for.
  const events = useMemo(() => {
    const counts = {};
    for (const l of state.logs) if (COUNTS.has(l.status)) counts[l.eventId] = (counts[l.eventId] ?? 0) + 1;
    const listed = {};
    if (BACKEND === 'supabase') for (const r of state.enrolments ?? []) listed[r.code] = (listed[r.code] ?? 0) + 1;
    return state.events.map((e) => ({ ...e, checkedIn: counts[e.id] ?? 0, capacity: BACKEND === 'supabase' ? listed[e.code] ?? 0 : e.capacity }));
  }, [state.events, state.logs, state.enrolments]);

  // A deactivated staff account loses access at once.
  const staffRecord = session && session.role !== 'student' ? state.staff.find((s) => s.id === session.user.id) : null;
  useEffect(() => {
    if (session && session.role !== 'student' && state.staff.length && (!staffRecord || !staffRecord.active)) signOut();
  }, [session, staffRecord, state.staff.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // A student pass moved to another phone signs this one out (local mode; the server checks it in Supabase mode).
  const passHere = session?.role === 'student' && BACKEND === 'local' ? state.passes?.find((p) => p.matric === session.user.matric) : null;
  useEffect(() => {
    if (passHere && passHere.device !== deviceId()) {
      signOut();
      setNotice('Your pass was moved to another phone, so this one was signed out.');
    }
  }, [passHere]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hosts only ever receive their own courses, sessions and records.
  const mine = useMemo(() => {
    if (session?.role !== 'host') return null;
    const me = session.user.id;
    const own = state.courses.filter((c) => c.lecturers.includes(me));
    const codes = new Set(own.map((c) => c.code));
    const ownEvents = events.filter((e) => codes.has(e.code));
    const ids = new Set(ownEvents.map((e) => e.id));
    return {
      courses: own,
      events: ownEvents,
      logs: state.logs.filter((l) => ids.has(l.eventId)),
      excuses: state.excuses.filter((x) => ids.has(x.eventId)),
      // Who is on my courses' lists (absence is measured against it).
      enrolments: (state.enrolments ?? []).filter((e) => codes.has(e.code)),
      timetable: state.timetable.filter((t) => codes.has(t.course)),
      // Other courses' room bookings, without saying which course: enough to warn about a room clash.
      rooms: state.timetable.filter((t) => !codes.has(t.course)).map(({ id, day, start, end, venue }) => ({ id, day, start, end, venue })),
      // Requests to join my courses, and my own requests to join others.
      incoming: state.joinRequests.filter((r) => codes.has(r.code) && r.staffId !== me),
      outgoing: state.joinRequests.filter((r) => r.staffId === me),
      // What a lecturer may know about the whole catalogue: code, title and who teaches it. Enough to ask to join.
      catalogue: state.courses.map(({ code, title, lecturers }) => ({ code, title, lecturers })),
    };
  }, [session, state, events]);

  /** A student sends an excuse; it goes to the lecturer of that session, whose standing rules may settle it at once. */
  function submitExcuse(request) {
    const at = hhmm(demoNow());
    const ex = { id: `ex-${Date.now().toString(36)}`, student: session.user.name, matric: session.user.matric, sentAt: at, status: 'pending', ...request };
    const ev = events.find((e) => e.id === ex.eventId);
    const lecturer = state.courses.find((c) => c.code === ev?.code)?.lecturers[0];
    const rule = ruleFor(state.excuseRules[lecturer], ex, ev);
    dispatch({ type: 'excuse/submit', excuse: rule ? { ...ex, status: 'approved', auto: true, decidedAt: at, decidedBy: 'your lecturer’s standing rule', rule: rule.key } : ex });
  }

  const decideExcuses = (ids, decision, note) => dispatch({ type: 'excuse/decide', ids, decision, note });
  const decideExcuse = (id, decision, note) => decideExcuses([id], decision, note);
  const hostRules = session?.role === 'host' ? state.excuseRules[session.user.id] ?? {} : {};
  const setHostRules = (rules) => dispatch({ type: 'rules/set', rules });

  const room = mine?.events.find((e) => e.id === roomId);

  function openRoom(id) {
    const ev = events.find((e) => e.id === id);
    if (ev?.status === 'scheduled') dispatch({ type: 'event/status', id, status: 'live' });
    setRoomId(id);
    setView('room');
  }

  let screen;
  let screenKey = current;
  if (link && !session) {
    screenKey = 'set-password';
    const leave = () => {
      window.history.replaceState(null, '', window.location.pathname);
      setLink(null);
    };
    screen = (
      <SetPassword
        kind={link.kind}
        expired={link.expired}
        onDone={(s) => {
          leave();
          if (s) signIn(s);
        }}
        onCancel={() => {
          signOutEverywhere();
          leave();
        }}
      />
    );
  } else if (current === 'auth' || !session) {
    screenKey = 'auth';
    screen = <AuthGateway staff={state.staff} logs={state.logs} passes={state.passes ?? []} onPass={dispatch} notice={notice} onSignIn={signIn} onResetDemo={resetDemo} />;
  } else if (status === 'loading') {
    screenKey = 'loading';
    screen = <Loading />;
  } else if (current === 'attendee') {
    const matric = session.user.matric;
    screen = (
      <AttendeePortal
        user={session.user}
        events={events}
        logs={state.logs.filter((l) => l.matric === matric)}
        excuses={state.excuses.filter((x) => x.matric === matric)}
        catalogue={state.courses.map(({ code, title }) => ({ code, title }))}
        enrolments={(state.enrolments ?? []).filter((e) => e.matric === matric)}
        onSetCourses={(codes) => dispatch({ type: 'enrol/mine', codes, ts: Date.now() })}
        onCheckIn={(log) => dispatch({ type: 'log/add', log: { ...log, student: session.user.name, matric } })}
        onSubmitExcuse={submitExcuse}
        onSignOut={signOut}
      />
    );
  } else if (current === 'oversight') {
    screen = (
      <Oversight
        user={session.user}
        staff={state.staff}
        courses={state.courses}
        events={events}
        logs={state.logs}
        timetable={state.timetable}
        joinRequests={state.joinRequests}
        enrolments={state.enrolments ?? []}
        excuses={state.excuses}
        passes={state.passes ?? []}
        dispatch={dispatch}
        onSignOut={signOut}
      />
    );
  } else if (current === 'room' && room) {
    screenKey = `room-${room.id}`;
    screen = (
      <LiveRoom
        key={room.id}
        event={room}
        logs={mine.logs.filter((l) => l.eventId === room.id)}
        excuses={mine.excuses.filter((x) => x.eventId === room.id)}
        allExcuses={mine.excuses}
        excuseRules={hostRules}
        onExcuseRulesChange={setHostRules}
        onDecideExcuse={decideExcuse}
        onDecideExcuses={decideExcuses}
        onArrivals={(logs) => dispatch({ type: 'log/addMany', eventId: room.id, logs })}
        onRetract={(id) => dispatch({ type: 'log/retract', id })}
        flags={(state.flags ?? []).filter((f) => f.eventId === room.id)}
        onDecideFlag={(id, decision) => dispatch({ type: 'flag/decide', id, decision })}
        onStatus={(next) => dispatch({ type: 'event/status', id: room.id, status: next })}
        onPin={(fix) => dispatch({ type: 'event/pin', id: room.id, lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy })}
        onBack={() => setView('host')}
      />
    );
  } else {
    screenKey = 'host';
    screen = (
      <HostConsole
        user={session.user}
        staff={state.staff}
        {...mine}
        excuseRules={hostRules}
        onExcuseRulesChange={setHostRules}
        onDecideExcuse={decideExcuse}
        onDecideExcuses={decideExcuses}
        dispatch={dispatch}
        onOpenRoom={openRoom}
        onSignOut={signOut}
      />
    );
  }

  // One view at a time: the old view fades out quickly, the new one fades in and its content rises in
  // sequence (see Reveal). The view itself only fades and settles in scale, and lands on no transform, so fixed overlays stay put.
  return (
    // LazyMotion + `m`: the animation engine (domMax: drag for sheets, layout for sliding pills) loads as its own chunk.
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion={REDUCED_MOTION}>
        {/* initial stays on: with it off, Motion also skips every Reveal inside the first screen, so a fresh load arrived with no entrance. */}
        <AnimatePresence mode="wait">
          <m.div key={screenKey} variants={viewVariants} initial="hidden" animate="show" exit="exit">
            {screen}
          </m.div>
        </AnimatePresence>
        {status === 'error' && (
          <p role="alert" className="fixed inset-x-0 bottom-4 z-[80] mx-auto w-[calc(100%-2rem)] max-w-md rounded-[20px] border border-madder/40 bg-graphite p-4 text-[14px] text-bone shadow-2xl">
            The server refused a change or couldn’t be reached. Your last action may not be saved. Refresh to see what was kept.
          </p>
        )}
      </MotionConfig>
    </LazyMotion>
  );
}

function Loading() {
  return (
    <div className="grid min-h-[100dvh] place-items-center">
      <p className="animate-pulseSoft text-[15px] text-stone">Loading your records…</p>
    </div>
  );
}
