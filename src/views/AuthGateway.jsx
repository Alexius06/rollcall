import { useId, useState } from 'react';
import { AlertTriangle, Check, Eye, EyeOff, GraduationCap, Loader2, Lock, Mail, MapPin, QrCode, Smartphone, UserRound } from 'lucide-react';
import { Wordmark } from '../components/Brand.jsx';
import { cn } from '../lib/cn.js';
import { m } from 'motion/react';
import { SPRING } from '../lib/motion.js';
import { Reveal } from '../components/ui/Reveal.jsx';
import { diagnoseEmail, readStudentAddress, useEmailValidation } from '../lib/validation.js';
import { deviceId, forgetDevice } from '../lib/device.js';
import { MOVE_EVERY_DAYS, passCheck, passMessage } from '../lib/data/pass.js';
import { DEMO_STAFF_PASSWORD } from '../lib/mock.js';
import { BACKEND } from '../lib/data/backend.js';
import { STAFF_DOMAIN, claimStudentPass, remindStudentContact, isEmail, nameProblem, setStudentName, tidyName, sendStudentCode, signInStaff, staffResetPassword, studentFromAddress, verifyStudentCode } from '../lib/data/auth.js';

const ROLES = [
  { value: 'attendee', label: 'Student' },
  { value: 'host', label: 'Staff' },
];

export default function AuthGateway({ staff = [], logs = [], passes = [], onPass, notice = '', onSignIn, onResetDemo }) {
  const [role, setRole] = useState('attendee');

  return (
    <main className="grid min-h-[100dvh] gap-4 p-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(440px,0.9fr)] lg:p-5">
      {/* Statement panel: what proves a student was there */}
      <section aria-label="How check-in works" className="violet-field relative hidden overflow-hidden rounded-[32px] p-10 ring-1 ring-inset ring-white/10 lg:flex lg:flex-col xl:p-14">
        <Wordmark className="[&_span.text-stone]:text-iris-100" />
        {/* Headline, then the line that explains it, then the three signals: one rise each, 50ms apart. */}
        <Reveal i={0} className="mt-auto">
          <h2 className="font-display text-[clamp(64px,6.4vw,112px)] leading-[0.86] tracking-crush text-white">
            Be in the room.
            <br />
            Prove it.
          </h2>
        </Reveal>
        <Reveal as="p" i={1} className="mt-6 max-w-[42ch] text-[17px] leading-relaxed text-iris-100">
          Three checks on every scan, so a forwarded photo, a borrowed login or a phone in the corridor never counts.
        </Reveal>
        <Reveal as="ul" i={2} className="mt-10 max-w-[560px] divide-y divide-white/15 border-y border-white/15">
          <Signal icon={MapPin} title="GPS geofence" detail="Inside the room’s radius" />
          <Signal icon={Smartphone} title="Your phone" detail="The one your pass is on" />
          <Signal icon={QrCode} title="Rotating code" detail="New every few seconds" />
        </Reveal>
      </section>

      <div className="flex flex-col items-center justify-center px-2 py-8 lg:px-8">
        <Wordmark className="mb-8 lg:hidden" />
        <Reveal i={1} className="w-full max-w-[440px]">
          <RoleSwitch role={role} onChange={setRole} />
          {/* Both forms stay mounted, so switching Student/Staff never loses a step (a code on its way, a
              half-typed address). The hidden one is display:none, so browsers don't autofill into it. */}
          <div className={cn('card mt-4 animate-fade p-6 sm:p-8', role !== 'attendee' && 'hidden')}>
            <AttendeeForm onDone={(user) => onSignIn({ role: 'student', user })} logs={logs} passes={passes} onPass={onPass} notice={notice} />
          </div>
          <div className={cn('card mt-4 animate-fade p-6 sm:p-8', role !== 'host' && 'hidden')}>
            <HostForm staff={staff} onDone={(person) => onSignIn({ role: person.role, user: person })} />
          </div>
          <p className="mt-6 text-center text-[13px] text-dim">Veritas University Abuja</p>
          {BACKEND === 'local' && import.meta.env.PROD && !import.meta.env.VITE_DEMO_STAFF_PASSWORD && (
            // A deployed build with no Supabase keys silently becomes the local demo: say so, so nobody
            // mistakes it for the real service (staff sign-in and password resets can't work here).
            <p role="alert" className="mt-3 rounded-2xl border border-signal/40 p-3 text-center text-[13px] leading-snug text-bone">
              This build isn’t connected to the RollCall server. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the hosting settings, then deploy again.
            </p>
          )}
          {BACKEND === 'local' && (
            <p className="mt-2 text-center text-[12px] text-dim">
              Demo mode: records are saved in this browser only.{' '}
              <button type="button" onClick={onResetDemo} className="underline underline-offset-2 hover:text-bone">
                Reset demo data
              </button>
              {import.meta.env.DEV && (
                <>
                  {' · '}
                  <button type="button" onClick={() => { forgetDevice(); window.location.reload(); }} className="underline underline-offset-2 hover:text-bone">
                    Act as a new phone
                  </button>
                </>
              )}
            </p>
          )}
        </Reveal>
      </div>
    </main>
  );
}

function Signal({ icon: Icon, title, detail }) {
  return (
    <li className="flex items-center gap-4 py-3.5">
      <Icon size={18} className="shrink-0 text-white" aria-hidden />
      <p className="text-[15px] font-semibold text-white">{title}</p>
      <p className="ml-auto text-[14px] text-iris-100">{detail}</p>
    </li>
  );
}

function RoleSwitch({ role, onChange }) {
  const index = ROLES.findIndex((r) => r.value === role);
  return (
    <div role="tablist" aria-label="Sign in as" className="relative grid grid-cols-2 rounded-full bg-charcoal p-1 ring-1 ring-inset ring-line">
      <m.span
        aria-hidden
        className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-action"
        initial={false}
        animate={{ x: `${index * 100}%` }}
        transition={SPRING}
      />
      {ROLES.map((r) => (
        <button
          key={r.value}
          role="tab"
          type="button"
          aria-selected={role === r.value}
          onClick={() => onChange(r.value)}
          className={cn(
            'relative z-10 h-12 rounded-full text-sm font-semibold transition-colors duration-state ease-motion',
            role === r.value ? 'text-white' : 'text-stone hover:text-bone',
          )}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

const LAST_STUDENT = 'rollcall:last-student';
function lastStudent() {
  try {
    return JSON.parse(localStorage.getItem(LAST_STUDENT)) ?? {};
  } catch {
    return {};
  }
}
function forgetStudent() {
  try {
    localStorage.removeItem(LAST_STUDENT);
  } catch {
    /* ignore */
  }
}
function rememberStudent(v) {
  try {
    localStorage.setItem(LAST_STUDENT, JSON.stringify(v));
  } catch {
    /* storage blocked: they type it next time */
  }
}

function AttendeeForm({ onDone, logs, passes, onPass, notice }) {
  // This phone remembers who last signed in here, so a returning student only has to ask for a code.
  const [address, setAddress] = useState(() => lastStudent().address ?? '');
  const [contact, setContact] = useState(() => lastStudent().contact ?? '');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(() => (lastStudent().address ? 'returning' : 'form')); // returning | form | code | move | name
  const [move, setMove] = useState(null); // { canMoveAt }
  const [pending, setPending] = useState(null); // a new pass (local) or signed-in user (Supabase) waiting for a name
  const [error, setError] = useState(notice ?? '');
  const [reminded, setReminded] = useState(false);
  const check = useEmailValidation(address);
  const live = diagnoseEmail(address); // instant, per-keystroke part results
  const student = live.student;
  const id = useId();
  const touched = address.trim().length > 0;

  // An inbox address receives mail itself; a portal address needs an email the student reads.
  const needsContact = student?.kind === 'portal';
  const mailTo = needsContact ? contact.trim().toLowerCase() : student?.address ?? '';
  const contactProblem =
    !needsContact || !contact.trim()
      ? ''
      : !isEmail(mailTo)
        ? 'Type a full email address.'
        : readStudentAddress(mailTo)?.kind === 'portal'
          ? 'Portal addresses don’t receive mail. Use one you read.'
          : '';
  /** Signed in: remember the addresses on this phone, then open the app. */
  function done(user) {
    rememberStudent({ address: student.address, contact: needsContact ? mailTo : '', name: user?.name && user.name !== student.matric ? user.name : '' });
    onDone(user);
  }

  const ready = check.status === 'valid' && !!student && isEmail(mailTo) && !contactProblem;

  /** Local mode: the pass rules run here (on the server in Supabase mode). */
  function claimLocally(doMove = false) {
    const pass = { matric: student.matric, contact: mailTo, device: deviceId(), address: student.address };
    const ts = Date.now();
    const r = passCheck(passes, pass, ts);
    if (r.kind === 'new') {
      // First sign-in: ask for the name before the pass is claimed.
      setPending({ pass, ts });
      setStep('name');
      return;
    } else if (r.kind === 'other-phone') {
      if (!doMove || r.canMoveAt) {
        setMove(r);
        setStep('move');
        return;
      }
      onPass({ type: 'pass/move', pass, ts });
    } else if (r.kind !== 'ok') {
      setStep('form');
      setError(passMessage(r));
      return;
    }
    done(studentFromAddress(student, mailTo, logs, passes.find((p) => p.matric === student.matric)?.name));
  }

  /** The name step finished. Local mode claims the pass with it; Supabase saves it on the student row. */
  async function named(name) {
    if (BACKEND === 'local') {
      onPass({ type: 'pass/claim', pass: { ...pending.pass, name }, ts: pending.ts });
      return done(studentFromAddress(student, mailTo, logs, name));
    }
    await setStudentName(pending.matric, name);
    done({ ...pending, name, first: name.split(' ')[0] });
  }

  /** Supabase mode, after the code: claim_pass() decides on the server. */
  async function claimRemotely(doMove = false) {
    setBusy(true);
    setError('');
    try {
      const r = await claimStudentPass(student.address, doMove);
      if (r.user && (r.kind === 'new' || r.user.name === r.user.matric)) {
        // No name on file yet (a first sign-in): ask before opening the scanner.
        setPending(r.user);
        setStep('name');
        setBusy(false);
        return;
      }
      if (r.user) return done(r.user);
      if (r.kind === 'other-phone') {
        setMove(r);
        setStep('move');
      } else {
        setStep('form');
        setError(passMessage(r));
      }
    } catch (err) {
      setStep('form');
      setError(err.message || 'Couldn’t sign you in. Try again.');
    }
    setBusy(false);
  }

  async function submit(e) {
    e?.preventDefault();
    const oneTap = step === 'returning' && !!student && isEmail(mailTo);
    if (!ready && !oneTap) return;
    setBusy(true);
    setError('');
    if (BACKEND === 'local') {
      // Demo only: the contact email is taken on trust. With Supabase a code proves the student reads it.
      setTimeout(() => {
        setBusy(false);
        claimLocally();
      }, 500);
      return;
    }
    try {
      await sendStudentCode(mailTo);
      setStep('code');
    } catch (err) {
      setError(err.message || 'Couldn’t send the code. Try again in a minute.');
    }
    setBusy(false);
  }

  if (step === 'returning' && student && isEmail(mailTo)) {
    const known = lastStudent();
    return (
      <ReturningStep
        name={known.name}
        matric={student.matric}
        mailTo={mailTo}
        busy={busy}
        error={error}
        onSend={() => submit()}
        onOther={() => {
          forgetStudent();
          setAddress('');
          setContact('');
          setError('');
          setStep('form');
        }}
      />
    );
  }
  if (step === 'name') return <NameStep matric={student.matric} onDone={named} />;
  if (step === 'code') return <CodeStep email={mailTo} onBack={() => setStep(lastStudent().address ? 'returning' : 'form')} onVerified={() => claimRemotely()} />;
  if (step === 'move')
    return (
      <MoveStep
        matric={student.matric}
        canMoveAt={move?.canMoveAt}
        busy={busy}
        onMove={() => (BACKEND === 'local' ? claimLocally(true) : claimRemotely(true))}
        onBack={() => setStep('form')}
      />
    );

  const borderTone =
    check.status === 'error'
      ? 'border-madder focus:border-madder'
      : check.status === 'valid'
        ? 'border-verdant focus:border-verdant'
        : '';

  return (
    <form onSubmit={submit} noValidate>
      <h1 className="font-display text-[40px] leading-[0.9] tracking-display">Your attendance pass</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-stone">Sign in with your Veritas student address. Your pass stays on this phone.</p>

      <div className="mt-7">
        <label htmlFor={`${id}-email`} className="label">
          Student address
        </label>
        <div className="relative">
          <GraduationCap size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
          <input
            id={`${id}-email`}
            name="student-address"
            type="text"
            inputMode="email"
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="vug/sen/22/7311@nas.veritas.edu.ng"
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setError('');
              setReminded(false);
            }}
            aria-invalid={check.status === 'error'}
            aria-describedby={`${id}-feedback`}
            className={cn('input pl-10 pr-11', borderTone)}
          />
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2" aria-hidden>
            {check.status === 'validating' && <span className="block h-2.5 w-2.5 animate-pulseSoft rounded-full bg-iris-300" />}
            {check.status === 'valid' && <Check size={18} className="text-verdant" />}
            {check.status === 'error' && <AlertTriangle size={18} className="text-madder" />}
          </span>
        </div>

        <div id={`${id}-feedback`} aria-live="polite" className="mt-3 min-h-[44px]">
          {touched && check.status !== 'valid' ? (
            <>
              <ul className="space-y-1.5 text-[13px]">
                <PartRow ok={live.parts.prefix} label="Starts with vug" />
                <PartRow ok={live.parts.domain} label="Ends with veritas.edu.ng (your faculty’s or the main one)" />
              </ul>
              {check.status === 'error' && <p className="mt-3 text-[13px] leading-snug text-madder">{check.message}</p>}
            </>
          ) : check.status === 'valid' && student ? (
            <p className="text-[13px] leading-snug text-verdant">
              Matric number <span className="font-semibold">{student.matric}</span>
              {student.faculty ? ` · ${student.faculty.toUpperCase()}` : ''}
            </p>
          ) : (
            <p className="text-[13px] leading-snug text-dim">Your portal address, or vugsen227311@veritas.edu.ng if you have a university inbox.</p>
          )}
        </div>
      </div>

      {needsContact && check.status === 'valid' && (
        <m.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING} className="mt-2">
          <label htmlFor={`${id}-contact`} className="label">
            Email you read
          </label>
          <div className="relative">
            <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
            <input
              id={`${id}-contact`}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@gmail.com"
              value={contact}
              onChange={(e) => {
                setContact(e.target.value);
                setError('');
              }}
              className={cn('input pl-10', contactProblem && 'border-madder focus:border-madder')}
            />
          </div>
          <p className={cn('mt-2 text-[13px] leading-snug', contactProblem ? 'text-madder' : 'text-dim')}>
            {contactProblem || 'Portal addresses don’t get mail, so codes and notices come here. It stays tied to your matric number.'}
          </p>
          {reminded ? (
            <p role="status" className="mt-2 text-[13px] leading-snug text-stone">
              If {student.matric} already has a pass, we’ve emailed a sign-in code to the email it uses. Check your inboxes (and spam): the email says which address it went to. Then sign in with that address. Can’t open it any more? Ask ICT to reset your pass.
            </p>
          ) : (
            <button
              type="button"
              onClick={async () => {
                if (BACKEND === 'supabase') await remindStudentContact(student.address);
                setReminded(true);
              }}
              className="mt-1.5 text-[13px] text-stone underline-offset-4 hover:text-bone hover:underline"
            >
              Forgot which email you used?
            </button>
          )}
        </m.div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[13px] leading-snug text-madder">
          {error}
        </p>
      )}

      <button type="submit" disabled={!ready || busy} className="btn btn-primary mt-4 w-full">
        {busy && <Loader2 size={18} className="animate-spin" />}
        {BACKEND === 'local' ? (busy ? 'Opening scanner' : 'Continue to scanner') : busy ? 'Sending your code' : 'Email me a sign-in code'}
      </button>
    </form>
  );
}

/** A student who signed in on this phone before: one tap sends the code to the email they used. */
function ReturningStep({ name, matric, mailTo, busy, error, onSend, onOther }) {
  const initials = (name || matric)
    .split(/[\s/]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <div>
      <h1 className="font-display text-[40px] leading-[0.9] tracking-display">Welcome back</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-stone">Your pass is on this phone. Tap once and we’ll email you a sign-in code.</p>

      <div className="mt-7 flex items-center gap-3.5 rounded-[20px] bg-graphite/60 p-4 ring-1 ring-inset ring-line">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-iris-800 text-[15px] font-semibold text-iris-100" aria-hidden>
          {initials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[16px] font-semibold text-bone">{name || matric}</p>
          {name && <p className="mt-0.5 text-[13px] text-stone">{matric}</p>}
          <p className="mt-0.5 break-all text-[13px] text-stone">Code goes to {mailTo}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-[13px] leading-snug text-madder">
          {error}
        </p>
      )}

      <button type="button" onClick={onSend} disabled={busy} className="btn btn-primary mt-5 w-full">
        {busy && <Loader2 size={18} className="animate-spin" />}
        {BACKEND === 'local' ? (busy ? 'Opening scanner' : 'Continue to scanner') : busy ? 'Sending your code' : 'Email me a sign-in code'}
      </button>
      <button type="button" onClick={onOther} className="mt-3 h-11 w-full rounded-full text-[14px] text-stone hover:bg-graphite hover:text-bone">
        Not you? Use another address
      </button>
    </div>
  );
}

/** First sign-in only: the name lecturers see next to the matric number. */
function NameStep({ matric, onDone }) {
  const id = useId();
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const problem = nameProblem(name);

  async function submit(e) {
    e.preventDefault();
    setTouched(true);
    if (problem) return;
    setBusy(true);
    setError('');
    try {
      await onDone(tidyName(name));
    } catch (err) {
      setError(err.message || 'Couldn’t save your name. Try again.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 className="font-display text-[40px] leading-[0.9] tracking-display">What’s your name?</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-stone">
        As it appears on your class list. Lecturers see it next to <span className="text-bone">{matric}</span> on every check-in.
      </p>
      <label htmlFor={`${id}-name`} className="label mt-7">
        Full name
      </label>
      <div className="relative">
        <UserRound size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
        <input
          id={`${id}-name`}
          autoComplete="name"
          autoCapitalize="words"
          autoFocus
          placeholder="Adaeze Okonkwo"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
          onBlur={() => setTouched(true)}
          aria-invalid={touched && !!problem}
          className={cn('input pl-10', touched && problem && 'border-madder focus:border-madder')}
        />
      </div>
      <p role="alert" className={cn('mt-2 min-h-[20px] text-[13px] leading-snug', (touched && problem) || error ? 'text-madder' : 'text-dim')}>
        {error || (touched && problem) || 'First name and surname.'}
      </p>
      <button type="submit" disabled={busy} className="btn btn-primary mt-3 w-full">
        {busy && <Loader2 size={18} className="animate-spin" />}
        Continue to scanner
      </button>
    </form>
  );
}

/** The student's pass is on another phone: move it here, at most once a week. */
function MoveStep({ matric, canMoveAt, busy, onMove, onBack }) {
  const waitUntil = canMoveAt ? new Date(canMoveAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : null;
  return (
    <div>
      <h1 className="font-display text-[40px] leading-[0.9] tracking-display">Your pass is on another phone</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-stone">
        <span className="text-bone">{matric}</span> is set up on a different phone. Moving it here signs that phone out.
      </p>
      <div className="mt-6 flex gap-3 rounded-[18px] bg-graphite p-4 ring-1 ring-inset ring-line">
        <Smartphone size={18} className="mt-0.5 shrink-0 text-stone" aria-hidden />
        <p className="text-[13px] leading-snug text-stone">
          {waitUntil
            ? `You moved it in the last ${MOVE_EVERY_DAYS} days. You can move it again on ${waitUntil}; until then, check in on the phone that holds it.`
            : `You can move it once every ${MOVE_EVERY_DAYS} days, so do this on the phone you’ll keep using.`}
        </p>
      </div>
      <button type="button" disabled={!!waitUntil || busy} onClick={onMove} className="btn btn-primary mt-6 w-full">
        {busy && <Loader2 size={18} className="animate-spin" />}
        Move my pass to this phone
      </button>
      <button type="button" onClick={onBack} className="mt-3 h-10 w-full text-[13px] text-stone hover:text-bone">
        Back
      </button>
    </div>
  );
}

/** Supabase only: the 6-digit code sent to the student's contact email. */
function CodeStep({ email, onBack, onVerified }) {
  const id = useId();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = /^\d{6}$/.test(code);

  async function submit(e) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      await verifyStudentCode(email, code);
      onVerified();
    } catch (err) {
      setError(err.message || 'That code didn’t work. Check it, or send a new one.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 className="font-display text-[40px] leading-[0.9] tracking-display">Check your inbox</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-stone">
        We sent a 6-digit code to <span className="text-bone">{email}</span>. It works once and expires in an hour.
      </p>
      <label htmlFor={`${id}-code`} className="label mt-7">
        Sign-in code
      </label>
      <input id={`${id}-code`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError(''); }} className="input text-center font-display text-[28px] tracking-[0.3em]" />
      <p role="alert" className="mt-3 min-h-[20px] text-[13px] leading-snug text-madder">
        {error}
      </p>
      <button type="submit" disabled={!ready || busy} className="btn btn-primary mt-2 w-full">
        {busy && <Loader2 size={18} className="animate-spin" />}
        {busy ? 'Checking' : 'Sign in'}
      </button>
      <button type="button" onClick={onBack} className="mt-3 h-10 w-full text-[13px] text-stone hover:text-bone">
        Use a different address
      </button>
    </form>
  );
}

function PartRow({ ok, label }) {
  return (
    <li className={cn('flex items-center gap-2.5 transition-colors', ok ? 'text-verdant' : 'text-stone')}>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
        {ok ? <circle cx="5" cy="5" r="5" fill="currentColor" /> : <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" />}
      </svg>
      {label}
    </li>
  );
}

function HostForm({ staff, onDone }) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const address = email.trim().toLowerCase();
  const ready = /\S+@\S+\.\S+/.test(address) && password.length >= 8;

  async function submit(e) {
    e.preventDefault();
    if (!ready) return;
    setError('');
    setInfo('');
    setBusy(true);
    // The server checks the password and the staff directory and returns the role. The browser never decides it.
    try {
      onDone(await signInStaff(address, password, staff));
    } catch (err) {
      setError(err.message || 'Couldn’t sign in. Try again.');
      setBusy(false);
    }
  }

  async function forgot() {
    setError('');
    setInfo('');
    if (!isEmail(address)) {
      setError('Type the email address ICT registered for you first.');
      return;
    }
    try {
      await staffResetPassword(address);
      setInfo('If that address is in the staff directory, a reset link is on its way.');
    } catch (err) {
      setInfo(err.message);
    }
  }

  function fill(staff) {
    setEmail(staff.email);
    setPassword(DEMO_STAFF_PASSWORD);
    setError('');
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 className="font-display text-[40px] leading-[0.9] tracking-display">Staff sign-in</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-stone">Lecturers run sessions for their own courses. ICT and QA manage courses and record requests.</p>

      <div className="mt-7 space-y-5">
        <div>
          <label htmlFor={`${id}-email`} className="label">
            Staff email
          </label>
          <div className="relative">
            <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
            <input id={`${id}-email`} name="username" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={`name${STAFF_DOMAIN}`} value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} className="input pl-10" />
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor={`${id}-pw`} className="label">
              Password
            </label>
            <button type="button" onClick={forgot} className="mb-2 text-[13px] text-stone underline-offset-4 hover:text-bone hover:underline">
              Forgot password
            </button>
          </div>
          <div className="relative">
            <Lock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
            <input id={`${id}-pw`} name="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} className="input pl-10 pr-12" />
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
      </div>

      <p role="alert" className={cn('mt-4 min-h-[20px] text-[13px] leading-snug', error ? 'text-madder' : 'text-stone')}>
        {error || info}
      </p>

      <button type="submit" disabled={!ready || busy} className="btn btn-primary mt-2 w-full">
        {busy && <Loader2 size={18} className="animate-spin" />}
        {busy ? 'Checking the staff directory' : 'Sign in'}
      </button>

      {import.meta.env.DEV && BACKEND === 'local' && DEMO_STAFF_PASSWORD && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-[12px] text-dim">Demo accounts (development build only)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[staff[0], staff[1], staff.find((s) => s.role === 'ict')].filter(Boolean).map((s) => (
              <button key={s.id} type="button" onClick={() => fill(s)} className="h-8 rounded-full bg-graphite px-3 text-[12px] text-stone hover:bg-ash hover:text-bone">
                {s.role === 'ict' ? 'ICT / QA' : `${s.name.split(' ').slice(-1)[0]}, ${s.dept.split(' ')[0]}`}
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
