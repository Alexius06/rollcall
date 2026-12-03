import { useEffect, useId, useMemo, useState } from 'react';
import { Download, TriangleAlert } from 'lucide-react';
import { Overlay } from '../components/ui/Overlay.jsx';
import { Segmented } from '../components/ui/Segmented.jsx';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { EXPORT_FORMATS, buildRows, exportRecords } from '../lib/exportRecords.js';
import { displayCode, isoDate, weekStart } from '../lib/courses.js';
import { formatDay } from '../lib/mock.js';
import { cn } from '../lib/cn.js';

/** First day of the current semester (fixture; comes from the academic calendar). */
const SEMESTER_START = '2026-09-14';

function rangeFor(preset, now) {
  const today = isoDate(now);
  if (preset === 'week') return { from: isoDate(weekStart(now)), to: today };
  if (preset === '30d') {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    return { from: isoDate(d), to: today };
  }
  if (preset === 'semester') return { from: SEMESTER_START, to: today };
  return null;
}

/* ------------------------------------------------------------------ */
/* Export attendance                                                   */
/* ------------------------------------------------------------------ */

export function ExportDialog({ open, onClose, courses, initialCourse = 'all', logs, events, enrolments = [], excuses = [], now, onExported }) {
  const id = useId();
  const [scope, setScope] = useState(initialCourse);
  const [preset, setPreset] = useState('semester');
  const [from, setFrom] = useState(SEMESTER_START);
  const [to, setTo] = useState(isoDate(now));
  const [format, setFormat] = useState('csv');

  useEffect(() => {
    if (!open) return;
    setScope(initialCourse);
    setPreset('semester');
    setFrom(SEMESTER_START);
    setTo(isoDate(now));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCourse]);

  function pickPreset(p) {
    setPreset(p);
    const r = rangeFor(p, now);
    if (r) {
      setFrom(r.from);
      setTo(r.to);
    }
  }

  const codes = scope === 'all' ? courses.map((c) => c.code) : [scope];
  const badRange = from && to && from > to;
  const rows = useMemo(() => (badRange ? [] : buildRows({ logs, events, courses: codes, from, to, enrolments, excuses })), [logs, events, enrolments, excuses, codes.join(), from, to, badRange]);

  function run() {
    const label = scope === 'all' ? 'all-courses' : scope;
    const n = exportRecords({
      rows,
      format,
      baseName: `attendance-${label}-${from}-to-${to}`,
      title: `Attendance, ${scope === 'all' ? 'all your courses' : displayCode(scope)}`,
      subtitle: `${formatDay(from)} ${from.slice(0, 4)} to ${formatDay(to)} ${to.slice(0, 4)}, ${rows.length} records`,
    });
    onExported?.({ count: n, format, scope });
  }

  return (
    <Overlay
      open={open}
      onClose={onClose}
      side="right"
      title="Export attendance"
      description="Pick the courses, the dates and a file type."
      footer={
        <div>
          <p aria-live="polite" className={cn('mb-3 min-h-[18px] text-[13px]', badRange ? 'text-madder' : 'text-stone')}>
            {badRange ? 'The start date is after the end date.' : rows.length ? `${rows.length} records ready.` : 'No records in this range.'}
          </p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn btn-outline">
              Cancel
            </button>
            <button type="button" onClick={run} disabled={!rows.length} className="btn btn-primary flex-1">
              <Download size={18} />
              {format === 'pdf' ? 'Open PDF' : `Download ${EXPORT_FORMATS.find((f) => f.value === format).label}`}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-6 pt-2">
        <div>
          <label htmlFor={`${id}-course`} className="label">
            Courses
          </label>
          <select id={`${id}-course`} value={scope} onChange={(e) => setScope(e.target.value)} className="input appearance-none">
            <option value="all">All your courses ({courses.length})</option>
            {courses.map((c) => (
              <option key={c.code} value={c.code}>
                {displayCode(c.code)}, {c.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="label">Dates</span>
          <Segmented
            fill
            size="sm"
            label="Date range"
            value={preset}
            onChange={pickPreset}
            options={[
              { value: 'week', label: 'This week' },
              { value: '30d', label: '30 days' },
              { value: 'semester', label: 'Semester' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${id}-from`} className="mb-1.5 block text-[12px] text-dim">
                From
              </label>
              <input id={`${id}-from`} type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset('custom'); }} className="input [color-scheme:dark]" />
            </div>
            <div>
              <label htmlFor={`${id}-to`} className="mb-1.5 block text-[12px] text-dim">
                To
              </label>
              <input id={`${id}-to`} type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset('custom'); }} className="input [color-scheme:dark]" />
            </div>
          </div>
        </div>

        <fieldset>
          <legend className="label">File type</legend>
          <div className="grid grid-cols-2 gap-2">
            {EXPORT_FORMATS.map((f) => (
              <label key={f.value} className={cn('flex cursor-pointer flex-col rounded-field border px-4 py-3 transition-colors', format === f.value ? 'border-action-hi bg-action/10' : 'border-ash hover:border-dim')}>
                <input type="radio" name={`${id}-format`} value={f.value} checked={format === f.value} onChange={() => setFormat(f.value)} className="sr-only" />
                <span className="text-[15px] font-semibold">{f.label}</span>
                <span className="text-[12px] text-stone">{f.note}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <p className="text-[13px] leading-snug text-dim">Each row is one check-in: date, course, session times, student, matric number, distance, Bluetooth signal and status.</p>
      </div>
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* Delete a course                                                      */
/* ------------------------------------------------------------------ */

export function DeleteCourseDialog({ course, recordCount, onClose, onExport, onDelete }) {
  const id = useId();
  const [typed, setTyped] = useState('');
  useEffect(() => setTyped(''), [course?.code]);
  const ok = course && typed.replace(/\s+/g, '').toUpperCase() === course.code;

  return (
    <Overlay
      open={!!course}
      onClose={onClose}
      side="right"
      title="Delete course"
      description={course ? `${displayCode(course.code)}, ${course.title}` : ''}
      footer={
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="btn btn-outline">
            Keep course
          </button>
          <button type="button" disabled={!ok} onClick={() => onDelete(course.code)} className="btn flex-1 bg-madder text-obsidian hover:bg-madder/90 disabled:bg-graphite disabled:text-dim">
            Delete course
          </button>
        </div>
      }
    >
      {course && (
        <div className="space-y-6 pt-2">
          <div className="rounded-field border border-signal/40 bg-signal/10 p-4">
            <p className="flex items-start gap-2.5 text-[14px] font-semibold text-signal">
              <TriangleAlert size={17} className="mt-0.5 shrink-0" aria-hidden />
              Export its attendance first
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-bone">
              Deleting {displayCode(course.code)} removes its sessions and {recordCount} attendance record{recordCount === 1 ? '' : 's'} from your console. Download a copy before you go on.
            </p>
            <button type="button" onClick={onExport} className="btn btn-soft mt-4 h-10 text-sm">
              <Download size={16} />
              Export {displayCode(course.code)} records
            </button>
          </div>

          <div>
            <label htmlFor={`${id}-confirm`} className="label">
              Type {displayCode(course.code)} to confirm
            </label>
            <input id={`${id}-confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} className="input" placeholder={displayCode(course.code)} />
          </div>
        </div>
      )}
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* Ask ICT/QA to remove an attendance record                           */
/* ------------------------------------------------------------------ */

const REASONS = ['Checked in for someone else', 'Left without permission', 'Recorded in the wrong session', 'Duplicate record', 'Other'];

export function RemovalRequestDialog({ record, event, onClose, onSubmit }) {
  const id = useId();
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  useEffect(() => {
    setReason(REASONS[0]);
    setNote('');
  }, [record?.id]);
  const ready = note.trim().length >= 10;

  return (
    <Overlay
      open={!!record}
      onClose={onClose}
      side="right"
      title="Ask to remove a record"
      description="ICT and Quality Assurance look into every request before a record is removed."
      footer={
        <div>
          <p className="mb-3 min-h-[18px] text-[13px] text-stone">{ready ? 'The record stays as it is until ICT/QA decides.' : 'Describe what happened in a sentence or two.'}</p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn btn-outline">
              Cancel
            </button>
            <button type="button" disabled={!ready} onClick={() => onSubmit(record.id, { reason, note: note.trim() })} className="btn btn-primary flex-1">
              Send request
            </button>
          </div>
        </div>
      }
    >
      {record && (
        <div className="space-y-6 pt-2">
          <dl className="divide-y divide-line border-y border-line text-[14px]">
            {[
              ['Student', `${record.student}, ${record.matric}`],
              ['Session', event ? `${displayCode(event.code)}, ${formatDay(event.date)}, ${event.time}` : ''],
              ['Checked in', `${record.time}, ${record.distance} m from the room`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3">
                <dt className="text-stone">{k}</dt>
                <dd className="text-right">{v}</dd>
              </div>
            ))}
          </dl>

          <fieldset>
            <legend className="label">Reason</legend>
            <div className="space-y-2">
              {REASONS.map((r) => (
                <label key={r} className={cn('flex cursor-pointer items-center gap-3 rounded-field border px-4 py-3 text-[14px] transition-colors', reason === r ? 'border-action-hi bg-action/10' : 'border-ash hover:border-dim')}>
                  <input type="radio" name={`${id}-reason`} checked={reason === r} onChange={() => setReason(r)} className="accent-[#6D4DFF]" />
                  {r}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor={`${id}-note`} className="label">
              What happened
            </label>
            <textarea id={`${id}-note`} rows={4} value={note} onChange={(e) => setNote(e.target.value)} className="input h-auto resize-none py-3" placeholder="The student checked in at 09:02 but was not in the hall at the roll call." />
          </div>
        </div>
      )}
    </Overlay>
  );
}

export { CourseChip };
