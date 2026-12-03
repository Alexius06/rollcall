import { useEffect, useId, useState } from 'react';
import { Plus, Trash2, UserPlus } from 'lucide-react';
import { Overlay } from '../components/ui/Overlay.jsx';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { DAY_NAMES, courseField, displayCode, normalizeCourseCode, toMinutes } from '../lib/courses.js';
import { cn } from '../lib/cn.js';

/** Teaching days offered in the slot editor (Monday to Saturday). */
const DAYS = [1, 2, 3, 4, 5, 6];
const blankSlot = () => ({ key: Math.random().toString(36).slice(2), day: 1, start: '09:00', end: '11:00', venue: '' });

export const slotProblem = (s) => (!s.venue.trim() ? 'Add the room.' : toMinutes(s.end) <= toMinutes(s.start) ? 'End after it starts.' : '');

/**
 * Lecturers add their own courses. A new code becomes a course they teach, with its weekly slots.
 * A code that already exists cannot be taken over: it becomes a request to join as co-lecturer,
 * which that course's lecturers (or ICT) approve.
 */
export function AddCourseDrawer({ open, onClose, me, catalogue, staff, outgoing, dispatch, onDone }) {
  const id = useId();
  const [raw, setRaw] = useState('');
  const [title, setTitle] = useState('');
  const [enrolled, setEnrolled] = useState('');
  const [slots, setSlots] = useState([blankSlot()]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setRaw('');
    setTitle('');
    setEnrolled('');
    setSlots([blankSlot()]);
    setNote('');
  }, [open]);

  const code = normalizeCourseCode(raw);
  const existing = code ? catalogue.find((c) => c.code === code) : null;
  const mineAlready = existing?.lecturers.includes(me.id);
  const pending = existing && outgoing.find((r) => r.code === code && r.status === 'pending');
  const names = (ids) => ids.map((sid) => staff.find((s) => s.id === sid)?.name ?? 'Unknown').join(', ') || 'no lecturer yet';
  const slotsOk = slots.length > 0 && slots.every((s) => !slotProblem(s));
  const canCreate = code && !existing && title.trim() && slotsOk;

  function create(e) {
    e.preventDefault();
    if (!canCreate) return;
    dispatch({
      type: 'course/add',
      course: { code, title: title.trim(), lecturers: [me.id], enrolled: Number(enrolled) || 0 },
      slots: slots.map(({ day, start, end, venue }) => ({ day, start, end, venue: venue.trim() })),
    });
    onDone(`${displayCode(code)} added with ${slots.length} weekly slot${slots.length === 1 ? '' : 's'}.`);
  }

  function askToJoin() {
    dispatch({ type: 'join/request', id: `jr-${Date.now().toString(36)}`, code, note: note.trim() });
    onDone(`Request sent. ${names(existing.lecturers)} or ICT will decide.`);
  }

  const codeMessage = !raw.trim()
    ? 'Three letters, then three numbers. Spaces and extra characters are dropped.'
    : !code
      ? 'No course code found. It needs three letters followed by three numbers, like CSC 309.'
      : existing
        ? mineAlready
          ? `You already teach ${displayCode(code)}.`
          : `${displayCode(code)} is already in the catalogue.`
        : `New course: ${displayCode(code)}.`;

  let footer;
  if (existing && !mineAlready) {
    footer = (
      <button type="button" onClick={askToJoin} disabled={!!pending} className="btn btn-primary h-12 w-full">
        <UserPlus size={18} />
        {pending ? 'Request already sent' : 'Ask to join as co-lecturer'}
      </button>
    );
  } else {
    footer = (
      <button type="submit" form={`${id}-form`} disabled={!canCreate} className="btn btn-primary h-12 w-full">
        <Plus size={18} />
        Add course
      </button>
    );
  }

  return (
    <Overlay open={open} onClose={onClose} side="right" title="Add a course" description="Add a course you teach. If it’s already in the catalogue, ask to join it instead." footer={footer}>
      <form id={`${id}-form`} onSubmit={create} className="space-y-6 pb-2">
        <div className="overflow-hidden rounded-card p-5 ring-1 ring-inset ring-white/10" style={courseField(code ?? 'SEN')}>
          <label htmlFor={`${id}-code`} className="mb-2 block text-[13px] font-medium text-white/80">
            Course code
          </label>
          <input id={`${id}-code`} value={raw} onChange={(e) => setRaw(e.target.value)} autoComplete="off" spellCheck={false} placeholder="csc 309" className="input border-white/20 bg-black/25" aria-describedby={`${id}-code-msg`} aria-invalid={!!raw.trim() && !code} />
          <p id={`${id}-code-msg`} aria-live="polite" className={cn('mt-2 text-[13px] leading-snug', raw.trim() && !code ? 'text-[#FFC9C2]' : 'text-white/85')}>
            {code && <CourseChip code={code} onField className="mr-2" />}
            {codeMessage}
          </p>
        </div>

        {existing && !mineAlready && (
          <div className="space-y-4">
            <div className="rounded-card border border-line bg-charcoal p-4">
              <p className="text-[15px] font-semibold">{existing.title}</p>
              <p className="mt-1 text-[13px] text-stone">Taught by {names(existing.lecturers)}</p>
            </div>
            {pending ? (
              <p className="text-[14px] leading-relaxed text-stone">You asked to join at {pending.at}. It’s waiting for {names(existing.lecturers)} or ICT.</p>
            ) : (
              <>
                <p className="text-[14px] leading-relaxed text-stone">
                  Course codes are unique, so nobody can take over a course. Ask to join it: once approved you see its sessions and records and can run its rooms.
                </p>
                <div>
                  <label htmlFor={`${id}-note`} className="label">
                    Note for the current lecturer (optional)
                  </label>
                  <textarea id={`${id}-note`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Which part of the course you teach" className="input h-auto resize-none py-3" />
                </div>
              </>
            )}
          </div>
        )}

        {!existing && code && (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
              <div>
                <label htmlFor={`${id}-title`} className="label">
                  Title
                </label>
                <input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Operating Systems" className="input" />
              </div>
              <div>
                <label htmlFor={`${id}-enr`} className="label">
                  Registered
                </label>
                <input id={`${id}-enr`} type="number" min="0" inputMode="numeric" value={enrolled} onChange={(e) => setEnrolled(e.target.value)} placeholder="Optional" className="input" />
              </div>
            </div>
            <SlotEditor slots={slots} onChange={setSlots} />
          </>
        )}
      </form>
    </Overlay>
  );
}

/** Edit the weekly slots of a course you teach. Each slot allows one session a week. */
export function TimetableDrawer({ course, onClose, timetable, dispatch }) {
  const id = useId();
  const [draft, setDraft] = useState(blankSlot());
  const slots = course ? timetable.filter((t) => t.course === course.code).sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)) : [];
  const problem = slotProblem(draft);

  useEffect(() => {
    if (course) setDraft(blankSlot());
  }, [course]);

  function add(e) {
    e.preventDefault();
    if (problem) return;
    dispatch({ type: 'slot/add', slot: { course: course.code, day: draft.day, start: draft.start, end: draft.end, venue: draft.venue.trim() } });
    setDraft(blankSlot());
  }

  return (
    <Overlay open={!!course} onClose={onClose} side="right" title={course ? `${displayCode(course.code)} timetable` : ''} description="Each weekly slot allows one session a week. You can still move a session to another day, time or room when you create it.">
      {course && (
        <div className="space-y-6 pb-2">
          {slots.length === 0 ? (
            <p className="rounded-card border border-line bg-charcoal p-4 text-[14px] text-stone">No weekly slots yet, so no sessions can be created. Add one below.</p>
          ) : (
            <ul className="divide-y divide-line rounded-card border border-line bg-charcoal">
              {slots.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium tabular-nums">
                      {DAY_NAMES[s.day]}, {s.start} to {s.end}
                    </p>
                    <p className="truncate text-[13px] text-stone">{s.venue}</p>
                  </div>
                  <button type="button" onClick={() => dispatch({ type: 'slot/remove', id: s.id })} aria-label={`Remove ${DAY_NAMES[s.day]} ${s.start}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-stone hover:bg-graphite hover:text-madder">
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form id={`${id}-add`} onSubmit={add}>
            <p className="label">Add a weekly slot</p>
            <SlotFields slot={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[13px] text-signal">{draft.venue.trim() && problem}</p>
              <button type="submit" disabled={!!problem} className="btn btn-primary h-11 px-5 text-sm">
                <Plus size={16} />
                Add slot
              </button>
            </div>
          </form>
        </div>
      )}
    </Overlay>
  );
}

function SlotEditor({ slots, onChange }) {
  const update = (key, patch) => onChange(slots.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  return (
    <fieldset>
      <legend className="label">Weekly slots</legend>
      <p className="-mt-1 mb-3 text-[13px] leading-snug text-stone">One session a week per slot. Hosts can move a session within its week.</p>
      <ul className="space-y-3">
        {slots.map((s, i) => (
          <li key={s.key} className="rounded-card border border-line bg-charcoal p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[13px] font-medium text-stone">Slot {i + 1}</p>
              {slots.length > 1 && (
                <button type="button" onClick={() => onChange(slots.filter((x) => x.key !== s.key))} className="h-8 rounded-full px-3 text-[12px] text-stone hover:bg-graphite hover:text-madder">
                  Remove
                </button>
              )}
            </div>
            <SlotFields slot={s} onChange={(patch) => update(s.key, patch)} />
            {s.venue.trim() && slotProblem(s) && <p className="mt-2 text-[13px] text-signal">{slotProblem(s)}</p>}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...slots, blankSlot()])} className="btn btn-outline mt-3 h-10 px-4 text-sm">
        <Plus size={15} />
        Another slot
      </button>
    </fieldset>
  );
}

function SlotFields({ slot, onChange }) {
  const id = useId();
  return (
    <div className="grid grid-cols-3 gap-2">
      <div>
        <label htmlFor={`${id}-day`} className="sr-only">
          Day
        </label>
        <select id={`${id}-day`} value={slot.day} onChange={(e) => onChange({ day: Number(e.target.value) })} className="input h-11 appearance-none text-[14px]">
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {DAY_NAMES[d]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-start`} className="sr-only">
          Starts
        </label>
        <input id={`${id}-start`} type="time" value={slot.start} onChange={(e) => onChange({ start: e.target.value })} className="input h-11 tabular-nums [color-scheme:dark]" />
      </div>
      <div>
        <label htmlFor={`${id}-end`} className="sr-only">
          Ends
        </label>
        <input id={`${id}-end`} type="time" value={slot.end} onChange={(e) => onChange({ end: e.target.value })} className="input h-11 tabular-nums [color-scheme:dark]" />
      </div>
      <div className="col-span-3">
        <label htmlFor={`${id}-venue`} className="sr-only">
          Room
        </label>
        <input id={`${id}-venue`} value={slot.venue} onChange={(e) => onChange({ venue: e.target.value })} placeholder="Room, e.g. Lecture Hall 2" className="input h-11 text-[14px]" />
      </div>
    </div>
  );
}

/**
 * Who is on a course: from students' own course forms, the lecturer, or the registry. Lecturers add
 * students by pasting matric numbers (any separator, one or many) and can take a wrong entry off.
 * Absence is measured against this list.
 */
export function StudentsDrawer({ course, onClose, enrolments, dispatch }) {
  const id = useId();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('');
  const rows = course ? enrolments.filter((e) => e.code === course.code).sort((a, b) => a.matric.localeCompare(b.matric)) : [];
  const pasted = [...new Set((text.toUpperCase().match(/VUG\s*\/\s*[A-Z]{3}\s*\/\s*\d{2}\s*\/\s*\d{3,5}/g) ?? []).map((m) => m.replace(/\s+/g, '')))];
  const have = new Set(rows.map((r) => r.matric));
  const fresh = pasted.filter((m) => !have.has(m));
  const f = filter.trim().toUpperCase();
  const shown = f ? rows.filter((r) => r.matric.includes(f)) : rows;

  useEffect(() => {
    if (course) {
      setText('');
      setFilter('');
    }
  }, [course]);

  function add(e) {
    e.preventDefault();
    if (!fresh.length) return;
    dispatch({ type: 'enrol/add', code: course.code, matrics: fresh, ts: Date.now() });
    setText('');
  }

  const SOURCE = { form: 'Course form', lecturer: 'You or a co-lecturer', registry: 'Registry' };

  return (
    <Overlay open={!!course} onClose={onClose} side="right" title={course ? `${displayCode(course.code)} students` : ''} description="Who is expected at this course’s classes. Students join from their course form; you can add anyone missing.">
      {course && (
        <div className="space-y-6 pb-2">
          <form onSubmit={add} className="space-y-3">
            <label htmlFor={`${id}-paste`} className="label">Add students</label>
            <textarea id={`${id}-paste`} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste matric numbers, like VUG/SEN/22/7311. One or many, any separator." className="input h-auto resize-none py-3 font-mono text-[14px]" />
            <button type="submit" disabled={!fresh.length} className="btn btn-primary h-12 w-full">
              <UserPlus size={16} />
              {pasted.length && !fresh.length ? 'Already on the list' : `Add ${fresh.length || ''} student${fresh.length === 1 ? '' : 's'}`.replace('  ', ' ')}
            </button>
          </form>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[14px] font-semibold">{rows.length} on the list</p>
              {rows.length > 8 && <input aria-label="Find a student" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find matric" className="input h-10 w-40 text-[14px]" />}
            </div>
            {rows.length === 0 ? (
              <p className="rounded-card border border-line bg-charcoal p-4 text-[14px] text-stone">Nobody yet. Students appear here when they add their course form.</p>
            ) : (
              <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-card border border-line bg-charcoal">
                {shown.map((r) => (
                  <li key={r.matric} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="font-mono text-[14px] tabular-nums">{r.matric}</p>
                      <p className="text-[12px] text-dim">{SOURCE[r.source]}</p>
                    </div>
                    <button type="button" onClick={() => dispatch({ type: 'enrol/remove', code: course.code, matric: r.matric })} aria-label={`Remove ${r.matric}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-stone hover:bg-graphite hover:text-madder">
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Overlay>
  );
}
