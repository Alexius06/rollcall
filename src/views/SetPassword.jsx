import { useEffect, useId, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { Wordmark } from '../components/Brand.jsx';
import { cn } from '../lib/cn.js';
import { Reveal } from '../components/ui/Reveal.jsx';

/**
 * Supabase only. A staff invite or password-reset link lands here: the link has already signed the
 * person in, so all that is left is choosing a password. `kind` is 'invite' or 'recovery'.
 */
export default function SetPassword({ kind, expired, onDone, onCancel }) {
  const id = useId();
  const [ready, setReady] = useState(null); // null = checking the link, false = link no good
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (expired) {
      setReady(false);
      return;
    }
    import('../lib/data/remote.js')
      .then((mod) => mod.linkSignedIn())
      .then(setReady)
      .catch(() => setReady(false));
  }, []);

  const problem = password.length < 8 ? 'Use at least 8 characters.' : again && again !== password ? 'The two passwords don’t match.' : '';
  const canSave = ready && !problem && again === password && !busy;

  async function submit(e) {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError('');
    try {
      const mod = await import('../lib/data/remote.js');
      await mod.setNewPassword(password);
      onDone(await mod.currentSession());
    } catch (err) {
      setError(err.message || 'Couldn’t save the password. Try again.');
      setBusy(false);
    }
  }

  const title = kind === 'invite' ? 'Choose your password' : 'Choose a new password';

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center p-4">
      <Wordmark className="mb-8" />
      <Reveal i={1} className="w-full max-w-[440px]">
        <div className="card p-6 sm:p-8">
          {ready === false ? (
            <>
              <h1 className="font-display text-[40px] leading-[0.9] tracking-display">This link has expired</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-stone">
                Links work once and for a limited time. Ask ICT to invite you again, or use “Forgot password” on the staff sign-in.
              </p>
              <button type="button" onClick={onCancel} className="btn btn-primary mt-7 w-full">
                Go to sign-in
              </button>
            </>
          ) : (
            <form onSubmit={submit} noValidate>
              <h1 className="font-display text-[40px] leading-[0.9] tracking-display">{title}</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-stone">
                {kind === 'invite' ? 'ICT added you to RollCall. Pick the password you’ll sign in with from now on.' : 'Pick a new password for your staff account.'}
              </p>

              <div className="mt-7 space-y-5">
                <div>
                  <label htmlFor={`${id}-pw`} className="label">
                    Password
                  </label>
                  <div className="relative">
                    <Lock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
                    <input id={`${id}-pw`} type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} className="input pl-10 pr-12" />
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      aria-label={show ? 'Hide password' : 'Show password'}
                      aria-pressed={show}
                      className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-stone hover:bg-graphite hover:text-bone"
                    >
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor={`${id}-again`} className="label">
                    Type it again
                  </label>
                  <div className="relative">
                    <Lock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
                    <input id={`${id}-again`} type={show ? 'text' : 'password'} autoComplete="new-password" value={again} onChange={(e) => { setAgain(e.target.value); setError(''); }} className="input pl-10" />
                  </div>
                </div>
              </div>

              <p role="alert" className={cn('mt-4 min-h-[20px] text-[13px] leading-snug', error ? 'text-madder' : 'text-stone')}>
                {error || (password ? problem : '')}
              </p>

              <button type="submit" disabled={!canSave} className="btn btn-primary mt-2 w-full">
                {(busy || ready === null) && <Loader2 size={18} className="animate-spin" />}
                {ready === null ? 'Checking the link' : busy ? 'Saving' : 'Save and sign in'}
              </button>
            </form>
          )}
        </div>
      </Reveal>
    </main>
  );
}
