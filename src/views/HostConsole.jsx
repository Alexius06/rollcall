import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CalendarClock, Check, ClipboardCheck, CalendarDays, Clock, Download, ListChecks, LogOut, Plus, Search, Trash2, UserMinus, Users, X } from 'lucide-react';
import { Wordmark } from '../components/Brand.jsx';
import { Segmented } from '../components/ui/Segmented.jsx';
import { StatusMark } from '../components/ui/StatusMark.jsx';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { CreateEventDrawer } from './CreateEventDrawer.jsx';
import { AddCourseDrawer, StudentsDrawer, TimetableDrawer } from './CourseDrawer.jsx';
import { ExcuseReview, excuseCounts } from './ExcuseReview.jsx';
import { DeleteCourseDialog, ExportDialog, RemovalRequestDialog } from './RecordDialogs.jsx';
import { formatDay } from '../lib/mock.js';
import { courseField, displayCode, durationLabel, sessionPhase, weekAllowance } from '../lib/courses.js';
import { useClock } from '../lib/hooks.js';
import { AnimatePresence, m } from 'motion/react';
import { rise } from '../lib/motion.js';
import { Reveal } from '../components/ui/Reveal.jsx';
import { cn } from '../lib/cn.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * The lecturer's console. Everything it receives is already scoped to the courses this host
 * lectures (see App.jsx); other lecturers' courses never reach this component.
 */
export default function HostConsole({ user, staff = [], courses, events, logs, excuses = [], enrolments = [], timetable, rooms, incoming = [], outgoing = [], catalogue = [], excuseRules, onExcuseRulesChange, onDecideExcuse, onDecideExcuses, dispatch, onOpenRoom, onSignOut }) {
  const now = useClock();
  const [view, setView] = useState('sessions');
  const [query, setQuery] = useState('');
  const [sessionFilter, setSessionFilter] = useState('all');
  const [logFilter, setLogFilter] = useState('all');
  const [drawer, setDrawer] = useState(false);
  const [exporting, setExporting] = useState(null); // null | 'all' | course code
  const [deleting, setDeleting] = useState(null); // course
  const [removing, setRemoving] = useState(null); // log row
  const [toast, setToast] = useState(null);
  const [adding, setAdding] = useState(false);
  const [editingSlots, setEditingSlots] = useState(null); // course
  const [roster, setRoster] = useState(null); // course

  const deferred = useDeferredValue(query);
  const q = deferred.trim().toLowerCase();
  const squeeze = (s) => s.replace(/\s+/g, '');
  const matches = (hay) => !q || hay.toLowerCase().includes(q) || squeeze(hay.toLowerCase()).includes(squeeze(q));
  const byId = useMemo(() => Object.fromEntries(events.map((e) => [e.id, e])), [events]);

  const totals = useMemo(
    () => ({
      events: events.length,
      verified: events.reduce((n, e) => n + e.checkedIn, 0),
      rejected: logs.filter((l) => l.status === 'rejected').length,
    }),
    [events, logs],
  );

  const sessions = useMemo(
    () => events.filter((e) => (sessionFilter === 'all' || e.status === sessionFilter) && matches(`${e.title} ${e.code} ${e.venue} ${formatDay(e.date)}`)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, sessionFilter, q],
  );

  const shownLogs = useMemo(
    () =>
      logs.filter((l) => {
        const ev = byId[l.eventId];
        const state = l.removal?.status === 'requested' ? 'requested' : l.status;
        return (logFilter === 'all' || state === logFilter) && matches(`${l.student} ${l.matric} ${ev?.title ?? ''} ${ev?.code ?? ''} ${ev ? formatDay(ev.date) : ''}`);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, logFilter, q, byId],
  );

  const shownCourses = useMemo(() => courses.filter((c) => matches(`${c.code} ${c.title}`)), [courses, q]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  function create(p) {
    const id = `evt-new-${Date.now().toString(36)}`;
    dispatch({ type: 'event/add', event: {
      id,
      title: p.title,
      code: p.code,
      venue: p.venue,
      date: p.date,
      time: p.start,
      end: p.end,
      slotId: p.slotId,
      movedFrom: p.movedFrom,
      status: 'scheduled',
      checkedIn: 0,
      capacity: p.capacity,
      radius: p.radius,
      // The room point the server measures every check-in against.
      lat: p.coords?.lat ?? null,
      lng: p.coords?.lng ?? null,
    } });
    setView('sessions');
    setSessionFilter('all');
    setQuery('');
    setDrawer(false);
    setToast({ message: `${displayCode(p.code)} on ${formatDay(p.date)} is ready. Open its room when class starts.`, action: { label: 'Open room', run: () => onOpenRoom(id) } });
  }

  function viewLog(e) {
    setView('logs');
    setLogFilter('all');
    setQuery(e.code);
  }

  function removeCourse(code) {
    dispatch({ type: 'course/delete', code });
    setDeleting(null);
    setToast({ message: `${displayCode(code)} and its records were deleted.` });
  }

  function leaveCourse(c) {
    dispatch({ type: 'course/leave', code: c.code });
    setToast({ message: `You left ${displayCode(c.code)}. Its other lecturers keep it and its records.` });
  }

  function sendRemoval(id, request) {
    dispatch({ type: 'log/removalRequest', id, request });
    setRemoving(null);
    setToast({ message: 'Request sent. ICT and Quality Assurance will review it.' });
  }

  const shownExcuses = excuses.filter((x) => {
    const ev = byId[x.eventId];
    return matches(`${x.student} ${x.matric} ${x.reason} ${ev?.title ?? ''} ${ev?.code ?? ''}`);
  });
  const pendingExcuses = excuseCounts(excuses).pending;

  const count = { sessions: sessions.length, logs: shownLogs.length, courses: shownCourses.length, excuses: shownExcuses.length }[view];
  const filterActive = q.length > 0 || (view === 'sessions' ? sessionFilter !== 'all' : view === 'logs' ? logFilter !== 'all' : false);

  const live = events.filter((e) => e.status === 'live');
  const tabs = [
    { value: 'sessions', label: 'Sessions', count: events.length, icon: CalendarDays },
    { value: 'logs', label: 'Attendance logs', count: logs.length, icon: ListChecks },
    { value: 'excuses', label: 'Excuses', count: pendingExcuses, icon: ClipboardCheck },
    { value: 'courses', label: 'Courses', count: courses.length, icon: BookOpen, alert: incoming.filter((r) => r.status === 'pending').length },
  ];
  const heading = tabs.find((t) => t.value === view).label;
  const placeholders = { sessions: 'Search courses, rooms or dates', logs: 'Search students, matric numbers or courses', courses: 'Search course codes or titles', excuses: 'Search students, reasons or courses' };

  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* Rail (desktop) / top bar (small screens) */}
      <aside className="border-b border-line lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
        <div className="flex h-16 items-center justify-between gap-3 px-5 lg:h-auto lg:px-2">
          <Wordmark />
          <div className="flex items-center gap-2 lg:hidden">
            <button type="button" onClick={() => setDrawer(true)} className="btn btn-primary h-10 px-4 text-sm">
              <Plus size={18} />
              New session
            </button>
            <button type="button" onClick={onSignOut} className="grid h-10 place-items-center rounded-full px-3 text-sm text-stone hover:text-bone">
              Sign out
            </button>
          </div>
        </div>

        <button type="button" onClick={() => setDrawer(true)} className="btn btn-primary mt-8 hidden w-full lg:flex">
          <Plus size={18} />
          New session
        </button>

        <div role="tablist" aria-label="Console view" aria-orientation="vertical" className="mt-6 hidden flex-col gap-1 lg:flex">
          {tabs.map((t) => (
            <RailTab key={t.value} active={view === t.value} onClick={() => setView(t.value)} icon={t.icon} count={t.count} alert={t.alert}>
              {t.label}
            </RailTab>
          ))}
        </div>

        <div className="mt-auto hidden rounded-[20px] bg-charcoal p-4 ring-1 ring-inset ring-line lg:block">
          <p className="truncate text-[14px] font-semibold">{user.name}</p>
          <p className="truncate text-[13px] text-stone">{user.dept}</p>
          <button type="button" onClick={onSignOut} className="btn btn-soft mt-3 h-10 w-full text-sm">
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-[1240px] px-5 pb-24 sm:px-8 lg:px-10">
        <Reveal i={0} className="flex flex-wrap items-end justify-between gap-4 pb-8 pt-10">
          <div>
            <p className="text-[15px] text-stone">{`${WEEKDAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`}</p>
            <h1 className="mt-2 font-display text-[64px] leading-[0.86] tracking-crush sm:text-[80px]">Host console</h1>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Metrics totals={totals} />
            <button type="button" onClick={() => setExporting('all')} className="btn btn-soft h-[76px] flex-col gap-1 rounded-card px-5 text-[13px]">
              <Download size={18} />
              Export
            </button>
          </div>
        </Reveal>

        <Reveal i={1}>
          <LiveNow sessions={live} onOpenRoom={onOpenRoom} />
        </Reveal>

        <Reveal as="section" i={2} aria-label={heading} className="card mt-6 overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div role="tablist" aria-label="Console view" className="hide-scrollbar flex gap-1 overflow-x-auto rounded-full bg-obsidian p-1 ring-1 ring-inset ring-line lg:hidden">
                {tabs.map((t) => (
                  <button key={t.value} type="button" role="tab" aria-selected={view === t.value} onClick={() => setView(t.value)} className={cn('h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors', view === t.value ? 'bg-bone text-obsidian' : 'text-stone hover:text-bone')}>
                    {t.label} <span className="tabular-nums opacity-60">{t.count}</span>
                  </button>
                ))}
              </div>
              <h2 className="hidden whitespace-nowrap font-display text-[28px] leading-none tracking-display lg:block">{heading}</h2>
              <div className="relative sm:w-[340px] lg:ml-4">
                <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholders[view]} aria-label="Search" className="input h-11 rounded-full pl-11 pr-10 [&::-webkit-search-cancel-button]:hidden" />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-stone hover:bg-graphite hover:text-bone">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="hide-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              {view === 'sessions' && (
                <Segmented
                  size="sm"
                  label="Filter sessions"
                  value={sessionFilter}
                  onChange={setSessionFilter}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'live', label: 'Ongoing' },
                    { value: 'scheduled', label: 'Upcoming' },
                    { value: 'closed', label: 'Ended' },
                  ]}
                />
              )}
              {view === 'logs' && (
                <Segmented
                  size="sm"
                  label="Filter logs"
                  value={logFilter}
                  onChange={setLogFilter}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'verified', label: 'Verified' },
                    { value: 'approved', label: 'Approved' },
                    { value: 'rejected', label: 'Rejected' },
                    { value: 'excused', label: 'Excused' },
                    { value: 'requested', label: 'Removal asked' },
                  ]}
                />
              )}
              {view === 'excuses' && <p className="text-[13px] text-stone">Approved excuses count as attended.</p>}
              {view === 'courses' && (
                <button type="button" onClick={() => setAdding(true)} className="btn btn-soft h-10 px-4 text-sm">
                  <Plus size={16} />
                  Add a course
                </button>
              )}
            </div>
          </div>

          <div aria-live="polite" className="sr-only">
            {count} results
          </div>

          {view === 'sessions' && <SessionList rows={sessions} onViewLog={viewLog} onOpenRoom={onOpenRoom} />}
          {view === 'logs' && <LogTable rows={shownLogs} byId={byId} onRequestRemoval={setRemoving} />}
          {view === 'excuses' && (!q || count > 0) && <ExcuseReview bare showSession items={shownExcuses} allItems={excuses} byId={byId} rules={excuseRules} onRulesChange={onExcuseRulesChange} onDecide={onDecideExcuse} onDecideMany={onDecideExcuses} />}
          {view === 'courses' && <JoinRequests incoming={incoming} outgoing={outgoing} staff={staff} dispatch={dispatch} />}
          {view === 'courses' && <CourseList rows={shownCourses} me={user.id} staff={staff} events={events} logs={logs} timetable={timetable} enrolments={enrolments} now={now} onStudents={setRoster} onExport={(c) => setExporting(c.code)} onDelete={setDeleting} onLeave={leaveCourse} onTimetable={setEditingSlots} />}
          {view === 'courses' && courses.length === 0 && !q && (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-[32px] tracking-display">No courses yet</p>
              <p className="mx-auto mt-2 max-w-sm text-[15px] text-stone">Add a course you teach, or ask to join one that is already in the catalogue.</p>
              <button type="button" onClick={() => setAdding(true)} className="btn btn-primary mt-6 h-11">
                <Plus size={17} />
                Add a course
              </button>
            </div>
          )}

          {count === 0 && (view !== 'excuses' || q) && (view !== 'courses' || q) && (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-[32px] tracking-display">Nothing matches</p>
              <p className="mx-auto mt-2 max-w-sm text-[15px] text-stone">{q ? `Nothing found for “${deferred.trim()}”.` : 'No entries use this filter.'}</p>
              {filterActive && (
                <button
                  type="button"
                  className="btn btn-outline mt-6 h-10"
                  onClick={() => {
                    setQuery('');
                    setSessionFilter('all');
                    setLogFilter('all');
                  }}
                >
                  Clear search and filters
                </button>
              )}
            </div>
          )}
        </Reveal>
      </main>

      <CreateEventDrawer open={drawer} onClose={() => setDrawer(false)} onCreate={create} courses={courses} timetable={timetable} rooms={rooms} events={events} now={now} />

      <ExportDialog
        open={!!exporting}
        initialCourse={exporting ?? 'all'}
        onClose={() => setExporting(null)}
        courses={courses}
        logs={logs}
        events={events}
        enrolments={enrolments}
        excuses={excuses}
        now={now}
        onExported={({ count: n, format }) => {
          setExporting(null);
          setToast({ message: format === 'pdf' ? `Print dialog opened with ${n} records. Choose “Save as PDF”.` : `${n} records downloaded.` });
        }}
      />

      <DeleteCourseDialog
        course={deleting}
        recordCount={deleting ? logs.filter((l) => byId[l.eventId]?.code === deleting.code).length : 0}
        onClose={() => setDeleting(null)}
        onExport={() => setExporting(deleting.code)}
        onDelete={removeCourse}
      />

      <AddCourseDrawer
        open={adding}
        onClose={() => setAdding(false)}
        me={user}
        catalogue={catalogue}
        staff={staff}
        outgoing={outgoing}
        dispatch={dispatch}
        onDone={(message) => {
          setAdding(false);
          setView('courses');
          setQuery('');
          setToast({ message });
        }}
      />
      <StudentsDrawer course={roster} onClose={() => setRoster(null)} enrolments={enrolments} dispatch={dispatch} />
      <TimetableDrawer course={editingSlots} onClose={() => setEditingSlots(null)} timetable={timetable} dispatch={dispatch} />

      <RemovalRequestDialog record={removing} event={removing ? byId[removing.eventId] : null} onClose={() => setRemoving(null)} onSubmit={sendRemoval} />

      <AnimatePresence>
      {toast && (
        <m.div key="toast" role="status" variants={rise} initial="hidden" animate="show" exit="exit" className="fixed inset-x-0 bottom-6 z-[70] mx-auto flex w-[calc(100%-2rem)] max-w-md items-center justify-between gap-4 rounded-[20px] border border-ash bg-graphite p-3 pl-5 text-sm shadow-2xl">
          <span className="py-2">{toast.message}</span>
          {toast.action && (
            <button type="button" onClick={toast.action.run} className="btn btn-primary h-10 shrink-0 px-4 text-sm">
              {toast.action.label}
            </button>
          )}
        </m.div>
      )}
      </AnimatePresence>
    </div>
  );
}

/** "09:00 to 11:00 · 2 h" */
function TimeSpan({ e, className }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 tabular-nums', className)}>
      <Clock size={13} aria-hidden className="shrink-0 opacity-70" />
      {e.time}
      {e.end && ` to ${e.end}`}
      {e.end && <span className="opacity-70">· {durationLabel(e.time, e.end)}</span>}
    </span>
  );
}

/** What is happening right now: every ongoing room on its course's light field, one click from opening. */
function LiveNow({ sessions, onOpenRoom }) {
  if (!sessions.length) {
    return (
      <section aria-label="Ongoing classes" className="card grid place-items-center p-8 text-center">
        <div>
          <p className="font-display text-[28px] tracking-display">No class is ongoing</p>
          <p className="mt-2 text-[14px] text-stone">Start a scheduled session from the list below when class begins.</p>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Ongoing classes">
      <StatusMark kind="live" label={`Ongoing · ${sessions.length}`} />
      <ul className={cn('mt-3 grid gap-4', sessions.length > 1 && 'md:grid-cols-2')}>
        {sessions.map((e, idx) => {
          const pct = e.capacity ? Math.min(100, Math.round((e.checkedIn / e.capacity) * 100)) : 0;
          return (
            <Reveal as="li" i={idx} key={e.id} className="flex flex-col overflow-hidden rounded-card p-5 ring-1 ring-inset ring-white/10 sm:p-6" style={courseField(e.code)}>
              <div className="flex items-center justify-between gap-3">
                <CourseChip code={e.code} onField />
                <TimeSpan e={e} className="text-[13px] text-white/80" />
              </div>
              <p className="mt-3 truncate text-[17px] font-semibold text-white">{e.title}</p>
              <p className="mt-0.5 truncate text-[13px] text-white/75">{e.venue}</p>
              <div className="mt-5 flex items-end justify-between gap-4">
                <p className="font-display leading-[0.8] text-white">
                  <span className="text-[72px] tracking-crush">{e.checkedIn}</span>
                  <span className="ml-1 text-[20px] tracking-display text-white/75">/ {e.capacity}</span>
                </p>
                <button type="button" onClick={() => onOpenRoom(e.id)} className="btn h-11 bg-white px-5 text-sm text-ink hover:bg-iris-50">
                  Open room
                  <ArrowRight size={16} />
                </button>
              </div>
              <div className="mt-4 h-1.5 rounded-full bg-white/15" aria-hidden>
                <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-2 text-[12px] tabular-nums text-white/75">{pct}% of registered students checked in</p>
            </Reveal>
          );
        })}
      </ul>
    </section>
  );
}

function RailTab({ active, onClick, icon: Icon, count, alert, children }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn('flex h-12 items-center gap-3 rounded-field px-3.5 text-[15px] font-medium transition-colors', active ? 'bg-charcoal text-bone ring-1 ring-inset ring-line' : 'text-stone hover:bg-charcoal/60 hover:text-bone')}
    >
      <Icon size={18} className={active ? 'text-iris-300' : ''} />
      {children}
      {alert > 0 && <span className="h-2 w-2 rounded-full bg-signal" aria-label={`${alert} waiting`} />}
      <span className={cn('ml-auto rounded-full px-2 py-0.5 text-[12px] tabular-nums', active ? 'bg-action text-white' : 'bg-graphite text-stone')}>{count}</span>
    </button>
  );
}

function Metrics({ totals }) {
  // Plain numbers: counts are facts, not a show, so they appear settled.
  const { events, rejected, verified } = totals;
  const cells = [
    { label: 'Sessions', value: events },
    { label: 'Rejected check-ins', value: rejected },
    { label: 'Verified check-ins', value: verified },
  ];
  return (
    <dl className="grid grid-cols-3 divide-x divide-line rounded-card border border-line bg-charcoal py-4">
      {cells.map((c) => (
        <div key={c.label} className="px-5">
          <dt className="whitespace-nowrap text-[13px] text-stone">{c.label}</dt>
          <dd className="mt-1.5 font-display text-[36px] leading-none tracking-display">{c.value.toLocaleString('en-US')}</dd>
        </div>
      ))}
    </dl>
  );
}

const SESSION_COLS = 'md:grid-cols-[minmax(0,2fr)_minmax(150px,1fr)_minmax(130px,0.9fr)_120px_128px]';

function SessionList({ rows, onViewLog, onOpenRoom }) {
  const now = useClock();
  if (!rows.length) return null;
  return (
    <div>
      <div className={cn('hidden gap-6 border-b border-line px-5 py-3 text-[13px] text-dim md:grid', SESSION_COLS)}>
        <span>Session</span>
        <span>When and how long</span>
        <span>Check-ins</span>
        <span>Status</span>
        <span className="sr-only">Action</span>
      </div>
      <ul>
        {rows.map((e, idx) => {
          const pct = e.capacity ? Math.min(100, Math.round((e.checkedIn / e.capacity) * 100)) : 0;
          return (
            <Reveal as="li" i={idx} key={e.id} className={cn('grid items-center gap-x-6 gap-y-3 border-b border-line px-5 py-4 transition-colors last:border-b-0 hover:bg-graphite/50', SESSION_COLS)}>
              <div className="flex min-w-0 items-center gap-3">
                <CourseChip code={e.code} />
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold">{e.title}</p>
                  <p className="mt-0.5 truncate text-[13px] text-stone">{e.venue}</p>
                </div>
              </div>
              <p className="text-[14px] text-stone">
                <span className="text-bone">{formatDay(e.date)}</span>
                <TimeSpan e={e} className="ml-2 text-[13px] md:ml-0 md:mt-0.5 md:flex" />
                {e.movedFrom && <span className="block text-[12px] text-signal">Moved from {e.movedFrom}</span>}
              </p>
              <div>
                <p className="text-[14px] tabular-nums">
                  {e.checkedIn}
                  <span className="text-stone"> of {e.capacity || 'open'}</span>
                </p>
                <div className="mt-2 h-1.5 w-full max-w-[180px] rounded-full bg-graphite" aria-hidden>
                  <div className={cn('h-full rounded-full', e.status === 'live' ? 'bg-action-hi' : 'bg-stone')} style={{ width: `${pct}%` }} />
                </div>
              </div>
              <StatusMark kind={sessionPhase(e, now)} />
              <div className="md:text-right">
                {e.status === 'closed' ? (
                  <button type="button" onClick={() => onViewLog(e)} className="btn btn-outline h-10 px-4 text-sm">
                    View log
                  </button>
                ) : (
                  <button type="button" onClick={() => onOpenRoom(e.id)} className={cn('btn h-10 px-4 text-sm', e.status === 'scheduled' ? 'btn-outline' : 'btn-primary')}>
                    {e.status === 'scheduled' ? 'Start room' : 'Open room'}
                  </button>
                )}
              </div>
            </Reveal>
          );
        })}
      </ul>
    </div>
  );
}

const LOG_COLS = 'md:grid-cols-[minmax(0,1.7fr)_minmax(0,1.2fr)_64px_80px_90px_minmax(150px,1fr)]';

function LogTable({ rows, byId, onRequestRemoval }) {
  if (!rows.length) return null;
  return (
    <div>
      <div className={cn('hidden gap-5 border-b border-line px-5 py-3 text-[13px] text-dim md:grid', LOG_COLS)}>
        <span>Student</span>
        <span>Session</span>
        <span>Time</span>
        <span>Distance</span>
        <span>Bluetooth</span>
        <span>Status</span>
      </div>
      <ul>
        {rows.map((l, idx) => {
          const ev = byId[l.eventId];
          const asked = l.removal?.status === 'requested';
          const declined = l.removal?.status === 'declined';
          return (
            <Reveal as="li" i={idx} key={l.id} className={cn('grid items-center gap-x-5 gap-y-1.5 border-b border-line px-5 py-3.5 text-[14px] tabular-nums last:border-b-0 hover:bg-graphite/50', LOG_COLS)}>
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-graphite text-[12px] font-semibold text-stone">{l.student.split(' ').map((p) => p[0]).join('')}</span>
                <div className="min-w-0">
                  <p className={cn('truncate text-[15px] font-medium', l.status === 'terminated' && 'text-stone line-through')}>{l.student}</p>
                  <p className="text-[13px] text-stone">{l.matric}</p>
                </div>
              </div>
              <p className="min-w-0 truncate text-stone">
                {displayCode(ev?.code)}, {ev ? formatDay(ev.date) : ''}
              </p>
              <p>{l.time}</p>
              <p>{l.distance} m</p>
              <p className={l.rssi < -85 ? 'text-signal' : ''}>{l.rssi} dBm</p>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                {asked ? <StatusMark kind="removal-requested" /> : <StatusMark kind={l.status} />}
                {!asked && l.status !== 'terminated' && (
                  <button type="button" onClick={() => onRequestRemoval(l)} className="h-8 rounded-full px-2.5 text-[12px] text-stone hover:bg-graphite hover:text-bone" title={declined ? 'ICT/QA declined an earlier request' : undefined}>
                    {declined ? 'Ask again' : 'Ask to remove'}
                  </button>
                )}
              </div>
            </Reveal>
          );
        })}
      </ul>
    </div>
  );
}

const COURSE_COLS = 'md:grid-cols-[minmax(0,2fr)_90px_minmax(150px,1fr)_80px_auto]';

/** Co-lecturers leave a course instead of deleting it. Two presses, like ending a session. */
function LeaveButton({ course, onLeave }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(t);
  }, [asking]);
  return (
    <button
      type="button"
      onClick={() => (asking ? onLeave(course) : setAsking(true))}
      aria-label={asking ? `Confirm leaving ${displayCode(course.code)}` : `Leave ${displayCode(course.code)}`}
      className={cn('btn h-10 px-3 text-sm', asking ? 'btn-danger' : 'btn-outline')}
    >
      <UserMinus size={15} />
      {asking && 'Confirm leave'}
    </button>
  );
}

/** Requests to join my courses as co-lecturer, and my own requests to join others. */
function JoinRequests({ incoming, outgoing, staff, dispatch }) {
  const name = (id) => staff.find((s) => s.id === id)?.name ?? 'A lecturer';
  const waiting = incoming.filter((r) => r.status === 'pending');
  const mine = outgoing.filter((r) => r.status === 'pending' || r.status === 'declined').slice(0, 4);
  if (!waiting.length && !mine.length) return null;
  return (
    <div className="border-b border-line bg-obsidian/40 px-5 py-4">
      {waiting.length > 0 && (
        <section aria-label="Requests to join your courses">
          <StatusMark kind="pending" label={`${waiting.length} asking to join your courses`} />
          <ul className="mt-3 space-y-2">
            {waiting.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-charcoal px-4 py-3">
                <CourseChip code={r.code} />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">
                    {name(r.staffId)} <span className="font-normal text-stone">wants to co-lecture · asked {r.at}</span>
                  </p>
                  {r.note && <p className="mt-0.5 text-[13px] text-stone">“{r.note}”</p>}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => dispatch({ type: 'join/decide', id: r.id, decision: 'declined' })} className="btn btn-outline h-10 px-4 text-sm">
                    <X size={15} />
                    Decline
                  </button>
                  <button type="button" onClick={() => dispatch({ type: 'join/decide', id: r.id, decision: 'approved' })} className="btn btn-primary h-10 px-4 text-sm">
                    <Check size={15} />
                    Add as co-lecturer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {mine.length > 0 && (
        <section aria-label="Your join requests" className={cn(waiting.length > 0 && 'mt-4')}>
          <p className="text-[13px] text-stone">Your requests to join</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {mine.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-full border border-line bg-charcoal py-1 pl-1.5 pr-2 text-[13px]">
                <CourseChip code={r.code} />
                <StatusMark kind={r.status === 'pending' ? 'pending' : 'declined'} label={r.status === 'pending' ? 'Waiting' : `Declined by ${r.decidedBy}`} />
                {r.status === 'pending' && (
                  <button type="button" onClick={() => dispatch({ type: 'join/cancel', id: r.id })} className="h-7 rounded-full px-2 text-[12px] text-stone hover:bg-graphite hover:text-bone">
                    Withdraw
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CourseList({ rows, me, staff, events, logs, timetable, enrolments, now, onStudents, onExport, onDelete, onLeave, onTimetable }) {
  if (!rows.length) return null;
  return (
    <div>
      <div className={cn('hidden gap-6 border-b border-line px-5 py-3 text-[13px] text-dim md:grid', COURSE_COLS)}>
        <span>Course</span>
        <span>Registered</span>
        <span>This week</span>
        <span>Records</span>
        <span className="sr-only">Actions</span>
      </div>
      <ul>
        {rows.map((c, idx) => {
          const a = weekAllowance(c.code, timetable, events, now);
          const ids = new Set(events.filter((e) => e.code === c.code).map((e) => e.id));
          const records = logs.filter((l) => ids.has(l.eventId)).length;
          const listed = enrolments.filter((e) => e.code === c.code).length;
          const others = c.lecturers.filter((id) => id !== me).map((id) => staff.find((s) => s.id === id)?.name ?? 'Unknown');
          return (
            <Reveal as="li" i={idx} key={c.code} className={cn('grid items-center gap-x-6 gap-y-3 border-b border-line px-5 py-4 last:border-b-0 hover:bg-graphite/50', COURSE_COLS)}>
              <div className="flex min-w-0 items-center gap-3">
                <CourseChip code={c.code} />
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold">{c.title}</p>
                  {others.length > 0 && <p className="truncate text-[13px] text-stone">With {others.join(', ')}</p>}
                </div>
              </div>
              <p className="text-[14px] tabular-nums">
                {listed || c.enrolled || '—'} <span className="text-stone md:hidden">registered</span>
              </p>
              <p className="text-[14px] tabular-nums">
                {a.used} of {a.perWeek} sessions
                <span className="block text-[13px] text-stone">{a.rows.map((r) => `${r.slot.start} to ${r.slot.end}`).join(', ') || 'Not on the timetable'}</span>
              </p>
              <p className="text-[14px] tabular-nums">{records}</p>
              <div className="flex flex-wrap gap-2 md:justify-end">
                <button type="button" onClick={() => onStudents(c)} className="btn btn-outline h-10 px-4 text-sm">
                  <Users size={15} />
                  Students
                </button>
                <button type="button" onClick={() => onTimetable(c)} className="btn btn-outline h-10 px-4 text-sm">
                  <CalendarClock size={15} />
                  Timetable
                </button>
                <button type="button" onClick={() => onExport(c)} className="btn btn-outline h-10 px-4 text-sm">
                  <Download size={15} />
                  Export
                </button>
                {c.lecturers.length > 1 ? (
                  <LeaveButton course={c} onLeave={onLeave} />
                ) : (
                  <button type="button" onClick={() => onDelete(c)} aria-label={`Delete ${displayCode(c.code)}`} className="btn btn-danger h-10 px-3 text-sm">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </Reveal>
          );
        })}
      </ul>
    </div>
  );
}
