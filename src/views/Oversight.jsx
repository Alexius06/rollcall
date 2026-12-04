import { useId, useMemo, useState } from 'react';
import { Check, Download, LogOut, Plus, Power, Search, Trash2, UserPlus, X } from 'lucide-react';
import { Wordmark } from '../components/Brand.jsx';
import { Segmented } from '../components/ui/Segmented.jsx';
import { StatusMark } from '../components/ui/StatusMark.jsx';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { DeleteCourseDialog, ExportDialog } from './RecordDialogs.jsx';
import { formatDay } from '../lib/mock.js';
import { courseField, displayCode, normalizeCourseCode } from '../lib/courses.js';
import { STAFF_DOMAIN, isEmail } from '../lib/data/auth.js';
import { useClock } from '../lib/hooks.js';
import { cn } from '../lib/cn.js';
import { Reveal } from '../components/ui/Reveal.jsx';
import { ImportPanel } from './ImportPanel.jsx';
import { PassReset } from './PassReset.jsx';
import { departmentOptions } from '../lib/departments.js';

/**
 * ICT and Quality Assurance. Owns the staff directory, can correct the course catalogue (lecturers
 * add their own courses; ICT can add, reassign and remove), settles co-lecturer requests when the
 * course's lecturers don't, and has the final say on removing an attendance record.
 */
export default function Oversight({ user, staff, courses, events, logs, timetable, joinRequests = [], enrolments = [], excuses = [], passes = [], dispatch, onSignOut }) {
  const now = useClock();
  const [tab, setTab] = useState('requests');
  const [exporting, setExporting] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const byId = useMemo(() => Object.fromEntries(events.map((e) => [e.id, e])), [events]);

  const requests = logs.filter((l) => l.removal);
  const open = requests.filter((l) => l.removal.status === 'requested');
  const joinsOpen = joinRequests.filter((r) => r.status === 'pending');

  return (
    <div className="min-h-[100dvh]">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
          <Wordmark />
          <div className="flex items-center gap-3">
            <span className="hidden text-right text-[13px] leading-tight sm:block">
              <span className="block font-semibold">{user.name}</span>
              <span className="text-stone">{user.dept}</span>
            </span>
            <button type="button" onClick={onSignOut} className="btn btn-soft h-10 px-4 text-sm">
              <LogOut size={16} />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-5 pb-24 sm:px-8">
        <Reveal i={0} className="flex flex-wrap items-end justify-between gap-4 pb-8 pt-10">
          <div>
            <p className="text-[15px] text-stone">ICT and Quality Assurance</p>
            <h1 className="mt-2 font-display text-[64px] leading-[0.86] tracking-crush sm:text-[80px]">Oversight</h1>
          </div>
          <div className="hide-scrollbar -mx-5 max-w-[100vw] overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <Segmented
              label="Oversight view"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'requests', label: `Removals ${open.length}` },
                { value: 'joins', label: `Co-lecturers ${joinsOpen.length}` },
                { value: 'courses', label: `Courses ${courses.length}` },
                { value: 'staff', label: `Staff ${staff.length}` },
                { value: 'passes', label: 'Student passes' },
                { value: 'import', label: 'Import' },
              ]}
            />
          </div>
        </Reveal>

        <Reveal i={1} key={tab}>
          {tab === 'requests' && <Requests rows={requests} byId={byId} onDecide={(id, decision, note) => dispatch({ type: 'log/removalDecide', id, decision, note })} />}
          {tab === 'joins' && <Joins rows={joinRequests} courses={courses} staff={staff} dispatch={dispatch} />}
          {tab === 'courses' && <Courses staff={staff} courses={courses} events={events} logs={logs} timetable={timetable} dispatch={dispatch} onExport={(c) => setExporting(c?.code ?? 'all')} onDelete={setDeleting} />}
          {tab === 'staff' && <Staff staff={staff} courses={courses} me={user} dispatch={dispatch} />}
          {tab === 'passes' && <PassReset passes={passes} dispatch={dispatch} />}
          {tab === 'import' && <ImportPanel courses={courses} staff={staff} enrolments={enrolments} dispatch={dispatch} />}
        </Reveal>
      </main>

      <ExportDialog open={!!exporting} initialCourse={exporting ?? 'all'} onClose={() => setExporting(null)} courses={courses} logs={logs} events={events} enrolments={enrolments} excuses={excuses} now={now} onExported={() => setExporting(null)} />
      <DeleteCourseDialog
        course={deleting}
        recordCount={deleting ? logs.filter((l) => byId[l.eventId]?.code === deleting.code).length : 0}
        onClose={() => setDeleting(null)}
        onExport={() => setExporting(deleting.code)}
        onDelete={(code) => {
          dispatch({ type: 'course/delete', code });
          setDeleting(null);
        }}
      />
    </div>
  );
}

function Empty({ title, children }) {
  return (
    <div className="px-6 py-16 text-center">
      <p className="font-display text-[32px] tracking-display">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-[15px] text-stone">{children}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Removal requests                                                     */
/* ------------------------------------------------------------------ */

function Requests({ rows, byId, onDecide }) {
  const [filter, setFilter] = useState('requested');
  const list = rows.filter((l) => l.removal.status === filter);
  return (
    <section aria-label="Removal requests" className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
        <h2 className="font-display text-[28px] leading-none tracking-display">Removal requests</h2>
        <Segmented
          size="sm"
          label="Filter requests"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'requested', label: 'To review' },
            { value: 'approved', label: 'Removed' },
            { value: 'declined', label: 'Declined' },
          ]}
        />
      </div>
      {list.length === 0 ? (
        <Empty title={filter === 'requested' ? 'Nothing to review' : 'None yet'}>When a lecturer asks to remove an attendance record, it waits here until you decide.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((l) => (
            <RequestRow key={l.id} log={l} event={byId[l.eventId]} onDecide={onDecide} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RequestRow({ log, event, onDecide }) {
  const id = useId();
  const [note, setNote] = useState('');
  const r = log.removal;
  const waiting = r.status === 'requested';
  return (
    <li className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          {event && <CourseChip code={event.code} />}
          <p className="text-[16px] font-semibold">{log.student}</p>
          <p className="text-[13px] text-stone">{log.matric}</p>
        </div>
        <p className="mt-1 text-[13px] text-stone">{event ? `${event.title}, ${formatDay(event.date)}, ${event.time} to ${event.end}` : 'Session deleted'}</p>
        <dl className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line py-2.5 text-[13px] tabular-nums">
          {[
            ['Checked in', log.time],
            ['Distance', `${log.distance} m`],
            ['Bluetooth', `${log.rssi} dBm`],
          ].map(([k, v]) => (
            <div key={k} className="px-3 first:pl-0">
              <dt className="text-[11px] text-dim">{k}</dt>
              <dd className="mt-0.5 text-[14px]">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="min-w-0">
        <p className="text-[13px] text-stone">
          {r.by} asked at {r.at}
        </p>
        <p className="mt-1 text-[15px] font-semibold">{r.reason}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-stone">{r.note}</p>
        {waiting ? (
          <div className="mt-4">
            <label htmlFor={`${id}-note`} className="sr-only">
              Note for the lecturer
            </label>
            <input id={`${id}-note`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the lecturer (optional)" className="input h-11" />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => onDecide(log.id, 'declined', note.trim())} className="btn btn-outline h-11 text-sm">
                <X size={17} />
                Keep record
              </button>
              <button type="button" onClick={() => onDecide(log.id, 'approved', note.trim())} className="btn btn-primary h-11 text-sm">
                <Check size={17} />
                Remove record
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-stone">
            <StatusMark kind={r.status === 'approved' ? 'terminated' : 'declined'} />
            by {r.decidedBy}
            {r.decisionNote ? `: ${r.decisionNote}` : ''}
          </p>
        )}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Co-lecturer requests                                                 */
/* ------------------------------------------------------------------ */

function Joins({ rows, courses, staff, dispatch }) {
  const [filter, setFilter] = useState('pending');
  const name = (sid) => staff.find((s) => s.id === sid)?.name ?? 'Unknown';
  const list = rows.filter((r) => r.status === filter);
  return (
    <section aria-label="Co-lecturer requests" className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
        <div>
          <h2 className="font-display text-[28px] leading-none tracking-display">Co-lecturer requests</h2>
          <p className="mt-2 text-[13px] text-stone">The course’s lecturers usually decide. Step in when nobody does, or a course has no lecturer.</p>
        </div>
        <Segmented
          size="sm"
          label="Filter co-lecturer requests"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'pending', label: 'Waiting' },
            { value: 'approved', label: 'Added' },
            { value: 'declined', label: 'Declined' },
          ]}
        />
      </div>
      {list.length === 0 ? (
        <Empty title={filter === 'pending' ? 'Nothing waiting' : 'None yet'}>When a lecturer asks to join a course that already exists, the request shows here and to that course’s lecturers.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((r) => {
            const course = courses.find((c) => c.code === r.code);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-4 p-5">
                <CourseChip code={r.code} />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold">
                    {name(r.staffId)} <span className="font-normal text-stone">asks to co-lecture {course?.title ?? displayCode(r.code)}</span>
                  </p>
                  <p className="mt-0.5 text-[13px] text-stone">
                    Now taught by {course?.lecturers.map(name).join(', ') || 'nobody'} · asked {r.at}
                  </p>
                  {r.note && <p className="mt-1 text-[13px] text-stone">“{r.note}”</p>}
                </div>
                {r.status === 'pending' ? (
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
                ) : (
                  <p className="flex items-center gap-2 text-[13px] text-stone">
                    <StatusMark kind={r.status === 'approved' ? 'approved' : 'declined'} label={r.status === 'approved' ? 'Added' : 'Declined'} />
                    by {r.decidedBy}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Course catalogue                                                    */
/* ------------------------------------------------------------------ */

function Courses({ staff, courses, events, logs, timetable, dispatch, onExport, onDelete }) {
  const lecturers = staff.filter((s) => s.role === 'host' && s.active);
  const name = (sid) => staff.find((s) => s.id === sid)?.name ?? 'Unknown';
  const [query, setQuery] = useState('');
  const [onlyBare, setOnlyBare] = useState(false);
  const q = query.trim().toLowerCase().replace(/\s+/g, '');
  const shown = courses.filter((c) => (!onlyBare || !c.lecturers.length) && (!q || `${c.code}${c.title}${c.lecturers.map(name).join('')}`.toLowerCase().replace(/\s+/g, '').includes(q)));
  const bare = courses.filter((c) => !c.lecturers.length).length;
  return (
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <AddCourse courses={courses} lecturers={lecturers} onAdd={(course) => dispatch({ type: 'course/add', course })} />
      <section aria-label="Course catalogue" className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
          <h2 className="font-display text-[28px] leading-none tracking-display">Catalogue</h2>
          <button type="button" onClick={() => onExport(null)} className="btn btn-soft h-10 px-4 text-sm">
            <Download size={15} />
            Export all
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
          <SearchField value={query} onChange={setQuery} label="Search courses" placeholder="Code, title or lecturer" />
          {bare > 0 && (
            <button type="button" aria-pressed={onlyBare} onClick={() => setOnlyBare((v) => !v)} className={cn('h-10 rounded-full px-4 text-[13px] font-medium ring-1 ring-inset transition-colors', onlyBare ? 'bg-action/20 text-white ring-action-hi' : 'text-signal ring-line hover:bg-graphite')}>
              {bare} without a lecturer
            </button>
          )}
        </div>
        {shown.length === 0 && <Empty title="No courses found">Nothing matches “{query.trim()}”.</Empty>}
        <ul className="divide-y divide-line">
          {shown.map((c) => {
            const ids = new Set(events.filter((e) => e.code === c.code).map((e) => e.id));
            const records = logs.filter((l) => ids.has(l.eventId)).length;
            const slots = timetable.filter((t) => t.course === c.code).length;
            const addable = lecturers.filter((s) => !c.lecturers.includes(s.id));
            return (
              <li key={c.code} className="grid items-center gap-x-5 gap-y-3 px-5 py-4 md:grid-cols-[minmax(0,1.2fr)_minmax(220px,1fr)_auto]">
                <div className="flex min-w-0 items-center gap-3">
                  <CourseChip code={c.code} />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold">{c.title}</p>
                    <p className={cn('text-[13px] tabular-nums', slots ? 'text-stone' : 'text-signal')}>
                      {c.enrolled ? `${c.enrolled} registered · ` : ''}
                      {slots ? `${slots}× a week` : 'No weekly slots yet'} · {records} records
                    </p>
                  </div>
                </div>
                <div className="min-w-0">
                  <ul className="flex flex-wrap gap-1.5">
                    {c.lecturers.map((sid) => (
                      <li key={sid} className="inline-flex items-center gap-1 rounded-full bg-graphite py-1 pl-3 pr-1 text-[13px]">
                        {name(sid)}
                        <button type="button" onClick={() => dispatch({ type: 'course/update', code: c.code, patch: { lecturers: c.lecturers.filter((x) => x !== sid) } })} aria-label={`Remove ${name(sid)} from ${displayCode(c.code)}`} className="grid h-6 w-6 place-items-center rounded-full text-stone hover:bg-ash hover:text-bone">
                          <X size={13} />
                        </button>
                      </li>
                    ))}
                    {!c.lecturers.length && <li className="text-[13px] text-signal">No lecturer</li>}
                  </ul>
                  {addable.length > 0 && (
                    <label className="mt-2 block">
                      <span className="sr-only">Add a lecturer to {displayCode(c.code)}</span>
                      <select value="" onChange={(e) => e.target.value && dispatch({ type: 'course/update', code: c.code, patch: { lecturers: [...c.lecturers, e.target.value] } })} className="input h-9 appearance-none text-[13px]">
                        <option value="">Add a lecturer…</option>
                        {addable.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}, {s.dept}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <div className="flex gap-2 md:justify-end">
                  <button type="button" onClick={() => onExport(c)} className="btn btn-outline h-10 px-4 text-sm">
                    <Download size={15} />
                    Export
                  </button>
                  <button type="button" onClick={() => onDelete(c)} aria-label={`Delete ${displayCode(c.code)}`} className="btn btn-danger h-10 px-3 text-sm">
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/** Add a course for a lecturer. The typed code is reduced to its canonical form as you type; duplicates are refused. */
function AddCourse({ courses, lecturers, onAdd }) {
  const id = useId();
  const [raw, setRaw] = useState('');
  const [title, setTitle] = useState('');
  const [lecturer, setLecturer] = useState(lecturers[0]?.id ?? '');
  const [enrolled, setEnrolled] = useState('');
  const code = normalizeCourseCode(raw);
  const duplicate = code && courses.some((c) => c.code === code);
  const ready = code && !duplicate && title.trim() && lecturer;

  function submit(e) {
    e.preventDefault();
    if (!ready) return;
    onAdd({ code, title: title.trim(), lecturers: [lecturer], enrolled: Number(enrolled) || 0 });
    setRaw('');
    setTitle('');
    setEnrolled('');
  }

  const message = !raw.trim() ? 'Three letters, then three numbers. Anything else is dropped.' : !code ? 'No course code found. It needs three letters followed by three numbers, like CSC 309.' : duplicate ? `${displayCode(code)} already exists. Course codes are unique.` : `Recognised as ${displayCode(code)}.`;

  return (
    <form onSubmit={submit} className="overflow-hidden rounded-card ring-1 ring-inset ring-white/10" style={courseField(code ?? 'SEN')}>
      <div className="p-5 sm:p-6">
        <h2 className="font-display text-[28px] leading-none tracking-display text-white">Add a course</h2>
        <p className="mt-2 text-[14px] text-white/75">Lecturers usually add their own. The lecturer sets its weekly slots from their console.</p>

        <div className="mt-6">
          <label htmlFor={`${id}-code`} className="mb-2 block text-[13px] font-medium text-white/80">
            Course code
          </label>
          <input id={`${id}-code`} value={raw} onChange={(e) => setRaw(e.target.value)} autoComplete="off" spellCheck={false} placeholder="csc 309" className="input border-white/20 bg-black/25" aria-describedby={`${id}-code-msg`} aria-invalid={!!raw.trim() && (!code || duplicate)} />
          <p id={`${id}-code-msg`} aria-live="polite" className={cn('mt-2 min-h-[36px] text-[13px] leading-snug', raw.trim() && (!code || duplicate) ? 'text-[#FFC9C2]' : 'text-white/80')}>
            {code && !duplicate && <CourseChip code={code} onField className="mr-2" />}
            {message}
          </p>
        </div>

        <div className="mt-3 space-y-4">
          <div>
            <label htmlFor={`${id}-title`} className="mb-2 block text-[13px] font-medium text-white/80">
              Title
            </label>
            <input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Operating Systems" className="input border-white/20 bg-black/25" />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
            <div>
              <label htmlFor={`${id}-lect`} className="mb-2 block text-[13px] font-medium text-white/80">
                Lecturer
              </label>
              <select id={`${id}-lect`} value={lecturer} onChange={(e) => setLecturer(e.target.value)} className="input appearance-none border-white/20 bg-black/25">
                {lecturers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-enr`} className="mb-2 block text-[13px] font-medium text-white/80">
                Registered
              </label>
              <input id={`${id}-enr`} type="number" min="0" inputMode="numeric" value={enrolled} onChange={(e) => setEnrolled(e.target.value)} placeholder="Optional" className="input border-white/20 bg-black/25" />
            </div>
          </div>
        </div>

        <button type="submit" disabled={!ready} className="btn mt-6 w-full bg-white text-ink hover:bg-iris-50 disabled:bg-white/20 disabled:text-white/60">
          <Plus size={18} />
          Add course
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Staff directory                                                     */
/* ------------------------------------------------------------------ */

const ROLE_LABEL = { host: 'Lecturer', ict: 'ICT / QA' };

/**
 * Who can sign in as staff, and as what. With Supabase this list is the `staff` table: adding someone
 * here lets their university address sign in; switching them off ends their access at once.
 * In production, sync it from HR / the registry and keep manual adds for new hires not yet in the feed.
 */
function Staff({ staff, courses, me, dispatch }) {
  const teaching = (sid) => courses.filter((c) => c.lecturers.includes(sid)).length;
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState('');
  const depts = [...new Set(staff.map((s) => s.dept))].sort((a, b) => a.localeCompare(b));
  const q = query.trim().toLowerCase();
  const shown = staff.filter((s) => (!dept || s.dept === dept) && (!q || `${s.name} ${s.email} ${s.dept} ${ROLE_LABEL[s.role]}`.toLowerCase().includes(q)));
  return (
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <AddStaff staff={staff} onAdd={(person) => dispatch({ type: 'staff/add', staff: person })} />
      <section aria-label="Staff directory" className="card overflow-hidden">
        <div className="border-b border-line p-4 sm:p-5">
          <h2 className="font-display text-[28px] leading-none tracking-display">Staff directory</h2>
          <p className="mt-2 text-[13px] text-stone">Only people listed here can sign in as staff. Switching someone off ends their access at once; their records stay.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
          <SearchField value={query} onChange={setQuery} label="Search staff" placeholder="Name, email or department" />
          <label className="w-full sm:w-56">
            <span className="sr-only">Department</span>
            <select value={dept} onChange={(e) => setDept(e.target.value)} className="input h-10 appearance-none text-[14px]">
              <option value="">All departments</option>
              {depts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <span className="text-[13px] tabular-nums text-stone">{shown.length} of {staff.length}</span>
        </div>
        {shown.length === 0 && <Empty title="Nobody found">No one matches. Try part of a name or email.</Empty>}
        <ul className="divide-y divide-line">
          {shown.map((s) => (
            <li key={s.id} className={cn('grid items-center gap-x-5 gap-y-2 px-5 py-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]', !s.active && 'opacity-60')}>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">{s.name}</p>
                <p className="truncate text-[13px] text-stone">{s.email}</p>
              </div>
              <p className="text-[13px] text-stone">
                <span className="text-bone">{ROLE_LABEL[s.role]}</span> · {s.dept}
                {s.role === 'host' && ` · ${teaching(s.id)} course${teaching(s.id) === 1 ? '' : 's'}`}
              </p>
              <div className="flex items-center gap-3 md:justify-end">
                <StatusMark kind={s.active ? 'verified' : 'closed'} label={s.active ? 'Active' : 'Switched off'} />
                {s.id !== me.id && (
                  <button type="button" onClick={() => dispatch({ type: 'staff/update', id: s.id, patch: { active: !s.active } })} className="btn btn-outline h-9 px-3 text-[13px]">
                    <Power size={14} />
                    {s.active ? 'Switch off' : 'Switch on'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function AddStaff({ staff, onAdd }) {
  const id = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('host');
  const [dept, setDept] = useState('');
  const [otherDept, setOtherDept] = useState(false);
  const options = departmentOptions(staff);
  const address = email.trim().toLowerCase();
  const onDomain = isEmail(address);
  const duplicate = staff.some((s) => s.email === address);
  const ready = name.trim() && onDomain && !duplicate && dept.trim();
  const emailMessage = !address ? `Their university address (${STAFF_DOMAIN}) if it works, otherwise one they read.` : !onDomain ? 'That isn’t a complete email address.' : duplicate ? 'Already in the directory.' : '';

  function submit(e) {
    e.preventDefault();
    if (!ready) return;
    onAdd({ id: `stf-${Date.now().toString(36)}`, name: name.trim(), email: address, role, dept: dept.trim() });
    setName('');
    setEmail('');
    setDept('');
    setOtherDept(false);
  }

  return (
    <form onSubmit={submit} className="card h-fit p-5 sm:p-6">
      <h2 className="font-display text-[28px] leading-none tracking-display">Add a staff member</h2>
      <p className="mt-2 text-[14px] text-stone">For new hires not yet in the HR list. With the live server they get an invite to set a password.</p>
      <div className="mt-6 space-y-4">
        <div>
          <label htmlFor={`${id}-name`} className="label">
            Full name
          </label>
          <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr Halima Bello" className="input" />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="label">
            University email
          </label>
          <input id={`${id}-email`} type="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} placeholder={`h.bello${STAFF_DOMAIN}`} className="input" aria-describedby={`${id}-email-msg`} aria-invalid={!!address && (!onDomain || duplicate)} />
          <p id={`${id}-email-msg`} className={cn('mt-2 text-[13px]', address && (!onDomain || duplicate) ? 'text-madder' : 'text-stone')}>
            {emailMessage}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-role`} className="label">
              Role
            </label>
            <select id={`${id}-role`} value={role} onChange={(e) => setRole(e.target.value)} className="input appearance-none">
              <option value="host">Lecturer</option>
              <option value="ict">ICT / QA</option>
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-dept`} className="label">
              Department
            </label>
            {otherDept ? (
              <input id={`${id}-dept`} autoFocus value={dept} onChange={(e) => setDept(e.target.value)} onBlur={() => !dept.trim() && setOtherDept(false)} placeholder="Type the department" className="input" />
            ) : (
              <select
                id={`${id}-dept`}
                value={dept}
                onChange={(e) => {
                  if (e.target.value === '__other') {
                    setDept('');
                    setOtherDept(true);
                  } else setDept(e.target.value);
                }}
                className="input appearance-none"
              >
                <option value="">Choose…</option>
                {options.map((d) => <option key={d} value={d}>{d}</option>)}
                <option value="__other">Another department…</option>
              </select>
            )}
          </div>
        </div>
      </div>
      <button type="submit" disabled={!ready} className="btn btn-primary mt-6 w-full">
        <UserPlus size={18} />
        Add to directory
      </button>
    </form>
  );
}

function SearchField({ value, onChange, label, placeholder }) {
  return (
    <div className="relative min-w-[220px] flex-1">
      <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder} className="input h-10 rounded-full pl-11 pr-10 text-[14px] [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute right-0.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-stone hover:bg-graphite">
          <X size={15} />
        </button>
      )}
    </div>
  );
}
