import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, FileText, Plus, Search, Upload, X } from 'lucide-react';
import { Overlay } from '../components/ui/Overlay.jsx';
import { displayCode, normalizeCourseCode } from '../lib/courses.js';
import { scanCourseForm, SOURCES } from '../lib/enrolment.js';
import { cn } from '../lib/cn.js';

/**
 * The student's course list, read from their course registration form.
 *
 * The file is read on the phone (PDF text, or on-device OCR for a photo) and never uploaded; the
 * student checks the codes we found and only those are saved. Courses a lecturer or the registry put
 * them on are shown but not theirs to remove.
 *
 * Steps: pick -> reading -> review.
 */
export function CourseFormSheet({ open, onClose, user, catalogue, enrolments, onSave }) {
  const [step, setStep] = useState('pick');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState(new Set());
  const [warning, setWarning] = useState('');
  const fileRef = useRef(null);

  const locked = useMemo(() => enrolments.filter((e) => e.source !== 'form'), [enrolments]);
  const lockedCodes = useMemo(() => new Set(locked.map((e) => e.code)), [locked]);
  const titleOf = useMemo(() => Object.fromEntries(catalogue.map((c) => [c.code, c.title])), [catalogue]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setWarning('');
    setProgress(0);
    const own = enrolments.filter((e) => e.source === 'form').map((e) => e.code);
    setPicked(new Set(own));
    setStep(own.length || locked.length ? 'review' : 'pick');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function onFile(file) {
    if (!file) return;
    setError('');
    setStep('reading');
    setProgress(0);
    try {
      const found = await scanCourseForm(file, catalogue, setProgress);
      if (found.matric && found.matric !== user.matric) {
        setStep('pick');
        setError(`This form belongs to ${found.matric}, not ${user.matric}. Use your own course form.`);
        return;
      }
      if (!found.codes.length) {
        setStep('pick');
        setError('We couldn’t find any course codes on that file. Try the PDF from the portal, or a sharper photo taken straight on.');
        return;
      }
      setWarning(found.matric ? '' : 'We couldn’t read a matric number on the form. Check the courses below are yours.');
      setPicked(new Set(found.codes.filter((c) => !lockedCodes.has(c))));
      setStep('review');
    } catch (err) {
      setStep('pick');
      setError(err.message || 'Couldn’t read that file. Try again.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const toggle = (code) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n;
    });

  const all = [...new Set([...lockedCodes, ...picked])];

  return (
    <Overlay
      open={open}
      onClose={onClose}
      side="bottom"
      position="absolute"
      title={step === 'review' ? 'Your courses' : 'Add your course form'}
      description={step === 'review' ? 'Your classes come from this list. Untick anything that isn’t yours.' : 'We read the course codes from it so we know which classes are yours.'}
      footer={
        step === 'review' ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setStep('pick'); setError(''); }} className="btn btn-outline h-14">
              New form
            </button>
            <button type="button" disabled={!all.length} onClick={() => { onSave([...picked]); onClose(); }} className="btn btn-primary h-14">
              Save {all.length} course{all.length === 1 ? '' : 's'}
            </button>
          </div>
        ) : step === 'pick' ? (
          <button type="button" onClick={onClose} className="btn btn-outline h-14 w-full">
            Not now
          </button>
        ) : null
      }
    >
      {step === 'pick' && (
        <div className="space-y-4 pt-1">
          <label className="flex min-h-[148px] cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-ash px-5 text-center transition-colors hover:border-dim hover:bg-graphite/40">
            <Upload size={24} className="text-iris-300" aria-hidden />
            <span className="text-[16px] font-semibold text-bone">Choose your course form</span>
            <span className="text-[13px] leading-snug text-stone">The PDF from the student portal, or a clear photo of the printed form. Up to 10 MB.</span>
            <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {error && <p role="alert" className="rounded-field border border-madder/40 bg-madder/10 p-3 text-[14px] leading-snug text-bone">{error}</p>}
          <p className="text-[13px] leading-relaxed text-stone">The form stays on your phone. Only the course codes you confirm are saved.</p>
          <button type="button" onClick={() => setStep('review')} className="text-[14px] font-medium text-iris-300 underline-offset-4 hover:underline">
            Pick my courses by hand instead
          </button>
        </div>
      )}

      {step === 'reading' && (
        <div className="flex flex-col items-center gap-4 py-10 text-center" aria-live="polite">
          <FileText size={28} className="animate-pulseSoft text-iris-300" aria-hidden />
          <p className="text-[15px] text-bone">Reading your form…</p>
          {progress > 0 && (
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-graphite" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full rounded-full bg-action transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          <p className="text-[13px] text-stone">Photos take a little longer.</p>
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-4 pt-1">
          {warning && <p className="rounded-field border border-signal/40 bg-signal/10 p-3 text-[13px] leading-snug text-bone">{warning}</p>}
          <ul className="divide-y divide-line overflow-hidden rounded-card ring-1 ring-inset ring-line">
            {locked.map((e) => (
              <li key={e.code} className="flex items-center gap-3 px-4 py-3">
                <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md bg-ash text-stone"><Check size={14} /></span>
                <CourseLine code={e.code} title={titleOf[e.code]} note={SOURCES[e.source]} />
              </li>
            ))}
            {[...picked].filter((c) => !lockedCodes.has(c)).map((code) => (
              <li key={code}>
                <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-graphite/40">
                  <input type="checkbox" checked onChange={() => toggle(code)} className="sr-only" />
                  <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md bg-action text-white"><Check size={14} /></span>
                  <CourseLine code={code} title={titleOf[code]} note={titleOf[code] ? null : 'Not on RollCall yet. Its classes appear when your lecturer adds it.'} />
                </label>
              </li>
            ))}
            {!all.length && <li className="px-4 py-6 text-center text-[14px] text-stone">No courses yet. Add them below.</li>}
          </ul>
          <AddCourse catalogue={catalogue} taken={new Set(all)} onAdd={(code) => toggle(code)} />
        </div>
      )}
    </Overlay>
  );
}

function CourseLine({ code, title, note }) {
  return (
    <span className="min-w-0">
      <span className="block text-[15px] font-semibold text-bone">
        {displayCode(code)}
        {title && <span className="font-normal text-stone"> · {title}</span>}
      </span>
      {note && <span className="mt-0.5 block text-[12px] leading-snug text-dim">{note}</span>}
    </span>
  );
}

/** Search the catalogue, or type a code that isn't in it yet. */
function AddCourse({ catalogue, taken, onAdd }) {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const typed = normalizeCourseCode(q);
  const hits = query
    ? catalogue.filter((c) => !taken.has(c.code) && `${c.code} ${displayCode(c.code)} ${c.title}`.toLowerCase().includes(query)).slice(0, 5)
    : [];
  const typedNew = typed && !taken.has(typed) && !catalogue.some((c) => c.code === typed);
  return (
    <div>
      <label htmlFor="add-course" className="label">Add a course</label>
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
        <input id="add-course" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code or title, like CSC 412" className="input pl-11" autoComplete="off" />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Clear" className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-stone hover:bg-graphite"><X size={16} /></button>
        )}
      </div>
      {(hits.length > 0 || typedNew) && (
        <ul className="mt-2 overflow-hidden rounded-field ring-1 ring-inset ring-line">
          {hits.map((c) => (
            <li key={c.code}>
              <button type="button" onClick={() => { onAdd(c.code); setQ(''); }} className={cn('flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-graphite')}>
                <Plus size={16} className="shrink-0 text-iris-300" aria-hidden />
                <CourseLine code={c.code} title={c.title} />
              </button>
            </li>
          ))}
          {typedNew && (
            <li>
              <button type="button" onClick={() => { onAdd(typed); setQ(''); }} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-graphite">
                <Plus size={16} className="shrink-0 text-iris-300" aria-hidden />
                <CourseLine code={typed} note="Not on RollCall yet. Add it anyway." />
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
