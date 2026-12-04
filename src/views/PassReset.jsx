import { useId, useState } from 'react';
import { Loader2, RotateCcw, Search } from 'lucide-react';
import { StatusMark } from '../components/ui/StatusMark.jsx';
import { BACKEND } from '../lib/data/backend.js';
import { matricFrom } from '../lib/enrolment.js';
import { cn } from '../lib/cn.js';

const day = (ms) => (ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null);

/**
 * ICT: reset a student pass, for a student who can no longer open the contact email it uses.
 * The pass lets go of that email and the phone; name, courses and attendance stay with the matric
 * number. The student's next sign-in claims it again with a new contact email (reset_pass() in 0010).
 */
export function PassReset({ passes = [], dispatch }) {
  const id = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState(undefined); // undefined = not looked yet, null = no pass
  const [asked, setAsked] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const matric = matricFrom(text);

  async function find(e) {
    e.preventDefault();
    if (!matric || busy) return;
    setBusy(true);
    setError('');
    setConfirming(false);
    setDone(false);
    try {
      if (BACKEND === 'supabase') {
        const mod = await import('../lib/data/remote.js');
        setFound(await mod.lookupStudent(matric));
      } else {
        const p = passes.find((x) => x.matric === matric);
        setFound(p ? { matric, name: p.name, contact: p.contact, hasPhone: !!p.device, boundAt: p.boundAt, movedAt: p.movedAt, resetAt: null } : null);
      }
      setAsked(matric);
    } catch {
      setError('Couldn’t look that up. Check the connection and try again.');
    }
    setBusy(false);
  }

  async function reset() {
    setBusy(true);
    setError('');
    try {
      if (BACKEND === 'supabase') {
        // Awaited, not dispatched: ICT needs to know the server did it before telling the student.
        const mod = await import('../lib/data/remote.js');
        await mod.send({ type: 'pass/reset', matric: found.matric });
      } else {
        dispatch({ type: 'pass/reset', matric: found.matric });
      }
      setFound({ ...found, contact: null, hasPhone: false, boundAt: null, movedAt: null, resetAt: Date.now() });
      setDone(true);
      setConfirming(false);
    } catch {
      setError('Couldn’t reset the pass. Try again.');
    }
    setBusy(false);
  }

  const claimed = found && (found.contact || found.hasPhone);

  return (
    <section aria-label="Reset a student pass" className="card mx-auto max-w-[720px] overflow-hidden">
      <div className="border-b border-line p-5 sm:p-6">
        <h2 className="font-display text-[28px] leading-none tracking-display">Reset a student pass</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-stone">
          For a student who can no longer open the email their pass uses. Check their student ID in person first. Resetting keeps their name, courses and attendance; their next sign-in sets a new contact email on the phone they use then.
        </p>
      </div>

      <form onSubmit={find} className="flex flex-wrap items-end gap-3 border-b border-line p-5 sm:p-6">
        <div className="min-w-[240px] flex-1">
          <label htmlFor={`${id}-m`} className="label">
            Matric number or student address
          </label>
          <input id={`${id}-m`} value={text} onChange={(e) => setText(e.target.value)} placeholder="VUG/SEN/22/7311" autoComplete="off" spellCheck={false} className="input font-mono" />
        </div>
        <button type="submit" disabled={!matric || busy} className="btn btn-primary h-12 px-5">
          {busy && !found ? <Loader2 size={17} className="animate-spin" /> : <Search size={17} />}
          Find
        </button>
        <p className="w-full text-[13px] text-stone" aria-live="polite">
          {text && !matric ? 'That doesn’t contain a matric number like VUG/SEN/22/7311.' : matric && matric !== text.trim().toUpperCase() ? `Looks for ${matric}` : ' '}
        </p>
      </form>

      {found === null && (
        <div className="p-5 sm:p-6">
          <p className="text-[15px] font-semibold">No pass for {asked} yet</p>
          <p className="mt-1 text-[14px] text-stone">Nothing to reset. They can sign in as normal with their student address and a contact email.</p>
        </div>
      )}

      {found && (
        <div className="p-5 sm:p-6">
          <dl className="grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-[160px_minmax(0,1fr)]">
            <dt className="text-stone">Student</dt>
            <dd className="font-semibold">
              {found.name || 'No name yet'} <span className="font-mono font-normal text-stone">{found.matric}</span>
            </dd>
            <dt className="text-stone">Contact email</dt>
            <dd className="break-all">{found.contact ?? <span className="text-stone">None. Set at their next sign-in</span>}</dd>
            <dt className="text-stone">Phone</dt>
            <dd>{found.hasPhone ? `Bound ${day(found.boundAt) ?? ''}${found.movedAt ? `, last moved ${day(found.movedAt)}` : ''}` : <span className="text-stone">None</span>}</dd>
            {found.resetAt && (
              <>
                <dt className="text-stone">Last reset</dt>
                <dd>{day(found.resetAt)}</dd>
              </>
            )}
          </dl>

          {done ? (
            <div className="mt-6 rounded-2xl border border-line bg-graphite/40 p-4">
              <StatusMark kind="verified" label="Pass reset" />
              <p className="mt-2 text-[14px] leading-relaxed text-stone">
                Tell {found.name?.split(' ')[0] || 'the student'} to sign in with their student address and a contact email they can open. If their phone remembers the old email, they tap “Not you? Use another address”.
              </p>
            </div>
          ) : !claimed ? (
            <p className="mt-6 text-[14px] text-stone">This pass has no email or phone on it, so there’s nothing to reset.</p>
          ) : confirming ? (
            <div className="mt-6 rounded-2xl border border-madder/40 p-4">
              <p className="text-[14px] leading-relaxed">
                Reset {found.matric}’s pass? {found.contact} stops working for sign-in, and the phone is let go. They sign in again with a new contact email. This can’t be undone.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={reset} disabled={busy} className="btn h-10 bg-madder px-4 text-[14px] text-obsidian hover:bg-madder/90 disabled:bg-graphite disabled:text-dim">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />}
                  Yes, reset the pass
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="btn btn-soft h-10 px-4 text-[14px]">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="btn btn-danger mt-6 h-10 px-4 text-[14px]">
              <RotateCcw size={16} />
              Reset pass
            </button>
          )}
        </div>
      )}

      {error && <p role="alert" className={cn('px-5 pb-5 text-[13px] text-madder sm:px-6')}>{error}</p>}
    </section>
  );
}
