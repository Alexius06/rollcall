import { useId, useMemo, useState } from 'react';
import { FileUp, Upload } from 'lucide-react';
import { Segmented } from '../components/ui/Segmented.jsx';
import { parseCsv, readCatalogue, readRegistrations, readTextFile } from '../lib/csv.js';
import { displayCode } from '../lib/courses.js';
import { cn } from '../lib/cn.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const KINDS = {
  catalogue: {
    title: 'Courses and lecturers',
    sample: 'code,title,lecturer email,lecturer name,department\nCSC 412,Distributed Systems,c.okafor@veritas.edu.ng,Dr Chidi Okafor,Computer Science\nCSC 412,Distributed Systems,a.bello@veritas.edu.ng,Dr Amina Bello,Software Engineering\nBCH 301,Enzymology,o.ade@veritas.edu.ng,Dr Ola Ade,Biochemistry',
    help: 'One row per course and lecturer. Repeat a course on a second row to give it a co-lecturer. New addresses join the staff directory as lecturers; existing courses keep their lecturers and gain the ones listed. Nothing is removed.',
  },
  registrations: {
    title: 'Course registrations',
    sample: 'matric,code\nVUG/SEN/22/7311,SEN 401\nVUG/SEN/22/7311,CSC 412\nVUG/CSC/22/1043,CSC 412',
    help: 'The registry’s list: one row per student per course. These rows take the place of what students read from their own course forms, and decide who counts as absent.',
  },
};

/**
 * ICT bulk import, for the start of a semester: the catalogue with its lecturers, and the registry's
 * course registrations. Read in the browser and previewed before anything is saved.
 */
export function ImportPanel({ courses, staff, enrolments, dispatch }) {
  const id = useId();
  const [kind, setKind] = useState('catalogue');
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState('');
  const [done, setDone] = useState('');

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    const table = parseCsv(text);
    return kind === 'catalogue' ? readCatalogue(table) : readRegistrations(table);
  }, [text, kind]);

  const summary = useMemo(() => {
    if (!parsed?.rows.length) return null;
    if (kind === 'catalogue') {
      const known = new Set(courses.map((c) => c.code));
      const emails = new Set(staff.map((s) => s.email));
      const people = new Set(parsed.rows.flatMap((r) => r.lecturers.map((l) => l.email)));
      const fresh = parsed.rows.filter((r) => !known.has(r.code)).length;
      const newPeople = [...people].filter((e) => !emails.has(e)).length;
      const pairs = parsed.rows.reduce((n, r) => n + r.lecturers.length, 0);
      return [
        `${plural(fresh, 'new course')}, ${parsed.rows.length - fresh} already in the catalogue`,
        `${plural(newPeople, 'new lecturer')} for the staff directory`,
        `${plural(pairs, 'course–lecturer pair')}`,
      ];
    }
    const have = new Set(enrolments.map((e) => `${e.matric}|${e.code}`));
    const students = new Set(parsed.rows.map((r) => r.matric));
    const codes = new Set(parsed.rows.map((r) => r.code));
    const unknown = [...codes].filter((c) => !courses.some((x) => x.code === c));
    return [
      `${parsed.rows.length} registrations for ${students.size} students across ${codes.size} courses`,
      `${parsed.rows.filter((r) => !have.has(`${r.matric}|${r.code}`)).length} new; the rest replace a student’s own entry`,
      unknown.length ? `${unknown.length} courses not in the catalogue yet (${unknown.slice(0, 4).map(displayCode).join(', ')}${unknown.length > 4 ? '…' : ''}). They match up when the course is added.` : 'Every course is in the catalogue',
    ];
  }, [parsed, kind, courses, staff, enrolments]);

  async function onFile(file) {
    setFileError('');
    setDone('');
    if (!file) return;
    try {
      setText(await readTextFile(file));
    } catch (err) {
      setFileError(err.message);
    }
  }

  function run() {
    if (!parsed?.rows.length) return;
    if (kind === 'catalogue') dispatch({ type: 'catalogue/import', rows: parsed.rows });
    else dispatch({ type: 'enrol/import', rows: parsed.rows, ts: Date.now() });
    setDone(`Imported ${parsed.rows.length} ${kind === 'catalogue' ? 'courses' : 'registrations'}.`);
    setText('');
  }

  const k = KINDS[kind];
  return (
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <section className="card h-fit p-5 sm:p-6">
        <h2 className="font-display text-[28px] leading-none tracking-display">Import</h2>
        <p className="mt-2 text-[14px] text-stone">For the start of a semester, or any time the lists change. Export a sheet as CSV and drop it here. You’ll see what changes before anything is saved.</p>
        <div className="mt-5">
          <Segmented label="What to import" value={kind} onChange={(v) => { setKind(v); setText(''); setDone(''); setFileError(''); }} options={[{ value: 'catalogue', label: 'Courses' }, { value: 'registrations', label: 'Registrations' }]} />
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-stone">{k.help}</p>
        <p className="mt-4 text-[13px] font-medium text-bone">The first row names the columns, like this:</p>
        <pre className="mt-2 overflow-x-auto rounded-field bg-charcoal p-3 font-mono text-[12px] leading-relaxed text-stone ring-1 ring-inset ring-line">{k.sample}</pre>
        <button type="button" onClick={() => setText(k.sample)} className="mt-2 text-[13px] font-medium text-iris-300 underline-offset-4 hover:underline">
          Try it with this sample
        </button>
      </section>

      <section aria-label={k.title} className="card p-5 sm:p-6">
        <label className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-ash px-5 text-center transition-colors hover:border-dim hover:bg-graphite/40">
          <Upload size={22} className="text-iris-300" aria-hidden />
          <span className="text-[15px] font-semibold">Choose a CSV file</span>
          <span className="text-[13px] text-stone">Up to 5 MB. Or paste the rows below.</span>
          <input type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {fileError && <p role="alert" className="mt-3 text-[14px] text-madder">{fileError}</p>}

        <label htmlFor={`${id}-paste`} className="label mt-5">Rows</label>
        <textarea id={`${id}-paste`} rows={8} value={text} onChange={(e) => { setText(e.target.value); setDone(''); }} spellCheck={false} placeholder={k.sample.split('\n')[0]} className="input h-auto resize-y py-3 font-mono text-[13px]" />

        {parsed && (
          <div className="mt-5 space-y-3" aria-live="polite">
            {summary && (
              <ul className="space-y-1.5 rounded-field bg-charcoal p-4 text-[14px] ring-1 ring-inset ring-line">
                {summary.map((line) => (
                  <li key={line} className="flex gap-2"><FileUp size={15} className="mt-0.5 shrink-0 text-iris-300" aria-hidden />{line}</li>
                ))}
              </ul>
            )}
            {parsed.problems.length > 0 && (
              <div className="rounded-field border border-signal/40 bg-signal/10 p-4 text-[13px] leading-relaxed">
                <p className="font-semibold text-bone">{parsed.problems.length} row{parsed.problems.length === 1 ? '' : 's'} skipped</p>
                <ul className="mt-1 text-stone">
                  {parsed.problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}
                  {parsed.problems.length > 6 && <li>and {parsed.problems.length - 6} more.</li>}
                </ul>
              </div>
            )}
          </div>
        )}
        {done && <p role="status" className="mt-4 text-[14px] text-verdant">{done}</p>}

        <button type="button" disabled={!parsed?.rows.length} onClick={run} className={cn('btn btn-primary mt-5 w-full')}>
          <FileUp size={18} />
          {parsed?.rows.length ? `Import ${parsed.rows.length} ${kind === 'catalogue' ? 'courses' : 'registrations'}` : 'Nothing to import yet'}
        </button>
      </section>
    </div>
  );
}
