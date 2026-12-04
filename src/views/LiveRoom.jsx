import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ChevronLeft, Check, Loader2, LocateFixed, Maximize2, MapPin, Minimize2, Pause, Play, Square, TriangleAlert, Undo2, Wifi, WifiOff, X } from 'lucide-react';
import { Segmented } from '../components/ui/Segmented.jsx';
import { StatusMark } from '../components/ui/StatusMark.jsx';
import { REASON_COPY, useRoomFeed, useRotatingCode } from '../lib/roomFeed.js';
import { cn } from '../lib/cn.js';
import { useExternalDisplay } from '../lib/display.js';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { ExcuseReview } from './ExcuseReview.jsx';
import { Reveal } from '../components/ui/Reveal.jsx';
import { displayCode, durationLabel } from '../lib/courses.js';
import { BACKEND } from '../lib/data/backend.js';
import { useGpsLock } from '../lib/geo.js';

/* ------------------------------------------------------------------ */
/* Orchestrator                                                        */
/* ------------------------------------------------------------------ */

const TO_STATE = { live: 'ACTIVE', paused: 'PAUSED', closed: 'TERMINATED', scheduled: 'PAUSED' };
const TO_STATUS = { ACTIVE: 'live', PAUSED: 'paused', TERMINATED: 'closed' };

export default function LiveRoom({ event, logs = [], flags = [], onDecideFlag, excuses = [], allExcuses, excuseRules, onExcuseRulesChange, onDecideExcuse, onDecideExcuses, onArrivals, onRetract, onStatus, onPin, onBack }) {
  // The session's state lives in the shared records, so students see the room open, pause and close.
  const state = TO_STATE[event.status] ?? 'PAUSED'; // ACTIVE | PAUSED | TERMINATED
  const endedAt = event.endedAt ?? null;
  const [projector, setProjector] = useState(false);
  const display = useExternalDisplay();
  const canProject = display.connected;

  // Projector mode only exists while a second display is connected; unplugging leaves it.
  useEffect(() => {
    if (!canProject) setProjector(false);
  }, [canProject]);

  // Local mode simulates arrivals and flagged check-ins (stopping once everyone registered is in).
  // With Supabase they are real: the check-in Edge Function writes records and flags.
  const full = event.capacity > 0 && event.checkedIn >= event.capacity;
  const simulated = useRoomFeed({ running: BACKEND === 'local' && state === 'ACTIVE' && !full, radius: event.radius, onArrive: onArrivals, onRetract });
  const feed = BACKEND === 'local' ? simulated : { ...simulated, queue: flags, decide: onDecideFlag };
  const code = useRotatingCode(event.id, state === 'ACTIVE');

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, rejected: 0 };
    feed.queue.forEach((i) => (c[i.decision] += 1));
    return c;
  }, [feed.queue]);

  // Counted from the attendance records, the same numbers the console, exports and students see.
  const autoVerified = logs.filter((l) => l.status === 'verified').length;
  const headcount = event.checkedIn;

  useEffect(() => {
    function onKey(e) {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') setProjector(false);
      if (e.key.toLowerCase() === 'p' && !e.metaKey && !e.ctrlKey && canProject) setProjector((p) => !p);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canProject]);

  function changeState(next) {
    onStatus?.(TO_STATUS[next]);
  }

  const stage = (
    <Stage
      event={event}
      state={state}
      url={code.url}
      token={code.token}
      remaining={code.remaining}
      period={code.period}
      headcount={headcount}
      projector={projector}
      onExitProjector={() => setProjector(false)}
    />
  );

  if (projector) return stage;

  return (
    <div className="min-h-[100dvh]">
      <header className="border-b border-line">
        <div className="mx-auto flex min-h-16 max-w-[1320px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <button type="button" onClick={onBack} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-graphite pl-2 pr-4 text-sm text-stone hover:bg-ash hover:text-bone">
              <ChevronLeft size={18} />
              Console
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-[30px] leading-none tracking-display sm:text-[38px]">{event.title}</h1>
              <p className="mt-1.5 flex min-w-0 items-center gap-2 text-[13px] text-stone">
                <CourseChip code={event.code} />
                <span className="truncate">
                  {event.venue}, {event.time} to {event.end} ({durationLabel(event.time, event.end)}), {event.radius} m geofence
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <StatusMark kind={state === 'ACTIVE' ? 'live' : state === 'PAUSED' ? 'paused' : 'closed'} label={state === 'ACTIVE' ? 'Accepting check-ins' : state === 'PAUSED' ? 'Paused' : 'Closed'} />
            <div className="flex flex-col items-end">
              <button type="button" disabled={!canProject} onClick={() => setProjector(true)} className="btn btn-outline h-10 px-4 text-sm" title={canProject ? 'Shortcut: P' : undefined} aria-describedby="projector-hint">
                <Maximize2 size={16} />
                Projector mode
              </button>
              {!canProject && (
                <p id="projector-hint" className="mt-1 text-right text-[12px] text-dim">
                  {display.supported ? 'Connect a projector to turn this on' : 'Needs Chrome or Edge to detect a projector'}
                  {import.meta.env.DEV && BACKEND === 'local' && (
                    <>
                      {' · '}
                      <button type="button" onClick={() => display.setSimulated(true)} className="underline underline-offset-2 hover:text-bone">
                        Demo: simulate one
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1320px] gap-6 px-5 py-6 sm:px-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(380px,1fr)]">
        <Reveal i={0} className="min-w-0 space-y-6">
          {stage}
          <Telemetry feed={feed} counts={counts} autoVerified={autoVerified} connected={state !== 'TERMINATED'} />
        </Reveal>
        <Reveal i={1} className="min-w-0 space-y-6">
          {state !== 'TERMINATED' && <PinLocation event={event} onPin={onPin} />}
          <ControlBar state={state} onChange={changeState} endedAt={endedAt} headcount={headcount} onBack={onBack} />
          <ReviewQueue items={feed.queue} counts={counts} onDecide={feed.decide} radius={event.radius} />
          <ExcuseReview items={excuses} allItems={allExcuses} byId={{ [event.id]: event }} rules={excuseRules} onRulesChange={onExcuseRulesChange} onDecide={onDecideExcuse} onDecideMany={onDecideExcuses} />
        </Reveal>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stage: the projected surface                                        */
/* ------------------------------------------------------------------ */

function Headcount({ value, className }) {
  return (
    <div className={cn('font-display leading-[0.8] tracking-crush', className)} aria-live="polite" aria-atomic="true">
      <span key={value} className="inline-block animate-tick">
        {value}
      </span>
    </div>
  );
}

function QrPlate({ url, token, state, remaining, period, projector }) {
  const blocked = state !== 'ACTIVE';
  return (
    <div className="w-full">
      <div className={cn('relative aspect-square w-full overflow-hidden', projector ? 'rounded-[28px] bg-white p-[4%] shadow-[0_30px_80px_-30px_rgba(23,19,29,0.45)]' : 'rounded-[20px] bg-parchment p-4')}>
        <QRCodeSVG value={url} level="M" size={512} bgColor={projector ? '#FFFFFF' : '#F4F1FA'} fgColor="#17131D" className="h-full w-full" role="img" aria-label="Check-in QR code" />
        {blocked && (
          <div className="absolute inset-0 grid place-items-center bg-parchment/90 p-6 text-center text-ink backdrop-blur-xl">
            <div>
              <p className={cn('font-display leading-none tracking-display', projector ? 'text-[clamp(2.5rem,6vw,6rem)]' : 'text-4xl')}>{state === 'PAUSED' ? 'Check-in paused' : 'Session closed'}</p>
              <p className={cn('mt-3 text-ink/70', projector ? 'text-[clamp(1rem,1.8vw,2rem)]' : 'text-sm')}>{state === 'PAUSED' ? 'Hold on. Scanning resumes shortly.' : 'Attendance is final.'}</p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 min-h-[34px]" aria-hidden={blocked}>
        {!blocked && (
          <>
            <div className={cn('h-1.5 w-full overflow-hidden rounded-full', projector ? 'bg-ink/10' : 'bg-graphite')}>
              <div className={cn('h-full origin-left rounded-full transition-transform duration-200 ease-linear', projector ? 'bg-action' : 'bg-action-hi')} style={{ transform: `scaleX(${Math.max(0, remaining / period)})` }} />
            </div>
            <div className={cn('mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 tabular-nums', projector ? 'text-[clamp(.9rem,1.4vw,1.5rem)] text-ink/70' : 'text-[13px] text-stone')}>
              <p>New code in {Math.ceil(remaining)} s. A photo of this screen stops working after that.</p>
              {/* For phones whose camera won't read the screen: typed codes rotate too, and GPS still decides. */}
              {token && (
                <p>
                  Or type <span className={cn('font-mono font-semibold tracking-[0.12em]', projector ? 'text-ink' : 'text-bone')}>{token.slice(0, 4)} {token.slice(4)}</span>
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Stage(props) {
  const { event, state, headcount, projector, onExitProjector } = props;

  if (projector) {
    return (
      <div className="fixed inset-0 z-[60] overflow-auto bg-parchment text-ink" role="region" aria-label="Projected check-in screen">
        <div className="grid min-h-full grid-cols-1 items-center gap-[4vw] p-[4vw] landscape:grid-cols-[auto_minmax(0,1fr)]">
          <div style={{ width: 'min(78vh, 44vw, 100%)' }} className="mx-auto">
            <QrPlate {...props} />
          </div>

          <div className="min-w-0">
            <div className="flex items-start justify-between gap-6">
              <StatusMark invert kind={state === 'ACTIVE' ? 'live' : state === 'PAUSED' ? 'paused' : 'closed'} label={state === 'ACTIVE' ? 'Check-in open' : state === 'PAUSED' ? 'Paused' : 'Closed'} className="text-[clamp(1rem,1.8vw,2rem)]" />
              <button type="button" onClick={onExitProjector} className="inline-flex h-11 items-center gap-2 rounded-full border border-ink/20 px-5 text-sm font-medium text-ink/80 hover:bg-ink hover:text-parchment">
                <Minimize2 size={16} />
                Exit projector
              </button>
            </div>

            <h1 className="mt-[3vh] font-display text-[clamp(2.5rem,5.2vw,6.5rem)] leading-[0.95] tracking-[-0.045em]">{event.title}</h1>
            <p className="mt-3 text-[clamp(1.1rem,2vw,2.4rem)] text-ink/70">
              {displayCode(event.code)}, {event.venue}, until {event.end}
            </p>

            <div className="mt-[5vh] rounded-[32px] bg-white p-[3vh] shadow-[0_30px_80px_-40px_rgba(23,19,29,0.35)]">
              <Headcount value={headcount} className="text-[clamp(6rem,15vw,20rem)] text-ink" />
              <p className="mt-[2vh] text-[clamp(1.2rem,2.4vw,3rem)] font-medium">
                checked in{event.capacity ? <span className="text-ink/55"> of {event.capacity} registered</span> : null}
              </p>
            </div>

            <p className="mt-[4vh] max-w-[34ch] text-[clamp(1.1rem,1.9vw,2.4rem)] leading-snug">Open RollCall on your phone and scan. Keep Bluetooth and location on.</p>
          </div>
        </div>
      </div>
    );
  }

  const pct = event.capacity ? Math.min(100, Math.round((headcount / event.capacity) * 100)) : 0;
  return (
    <section aria-label="Check-in screen" className="card p-5 sm:p-7">
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <QrPlate {...props} />
        <div className="min-w-0">
          <p className="text-[15px] text-stone">Checked in</p>
          <Headcount value={headcount} className="mt-3 text-[clamp(96px,11vw,168px)]" />
          <p className="mt-5 text-[15px] text-stone">{event.capacity ? `of ${event.capacity} registered, ${pct}%` : 'No registration list yet'}</p>
          {event.capacity > 0 && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-graphite" aria-hidden>
              <div className="h-full origin-left rounded-full bg-action-hi transition-transform duration-state ease-motion" style={{ transform: `scaleX(${pct / 100})` }} />
            </div>
          )}
          <p className="mt-6 max-w-[38ch] text-[14px] leading-relaxed text-stone">
            {state === 'ACTIVE' && 'Project this screen. Students scan with the RollCall app.'}
            {state === 'PAUSED' && 'The QR code is hidden. Resume to let students scan again.'}
            {state === 'TERMINATED' && 'The session is closed. You can still review flagged check-ins.'}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Telemetry                                                           */
/* ------------------------------------------------------------------ */

function Sparkline({ data }) {
  const W = 260;
  const H = 64;
  const max = Math.max(4, ...data);
  const step = W / (data.length - 1);
  const pts = data.map((v, i) => [i * step, H - 4 - (v / max) * (H - 10)]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-16 w-full" role="img" aria-label="Check-ins over the last two minutes" preserveAspectRatio="none">
      <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="#8166FF" fillOpacity=".14" />
      <path d={line} fill="none" stroke="#A897FF" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <rect x={pts[pts.length - 1][0] - 3} y={pts[pts.length - 1][1] - 3} width="6" height="6" rx="3" fill="#A897FF" />
    </svg>
  );
}

function Telemetry({ feed, counts, autoVerified, connected }) {
  const perMinute = feed.series.slice(-12).reduce((a, b) => a + b, 0);
  const rows = [
    { label: 'Verified', value: autoVerified, tone: 'text-verdant' },
    { label: 'Approved by you', value: counts.approved, tone: 'text-verdant' },
    { label: 'Awaiting review', value: counts.pending, tone: counts.pending ? 'text-signal' : 'text-bone' },
    { label: 'Rejected', value: counts.rejected, tone: counts.rejected ? 'text-madder' : 'text-bone' },
  ];
  return (
    <section aria-label="Live telemetry" className="card">
      <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-medium">Live telemetry</h2>
        <span className={cn('inline-flex items-center gap-2 text-[13px] tabular-nums', connected ? 'text-stone' : 'text-madder')}>
          {connected ? <Wifi size={15} /> : <WifiOff size={15} />}
          {connected ? `Live channel, ${feed.latency} ms` : 'Channel closed'}
        </span>
      </header>

      <div className="grid gap-6 p-5 md:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-[13px] text-stone">Check-ins, last 2 minutes</p>
          <div className="mt-3">
            <Sparkline data={feed.series} />
          </div>
          <p className="mt-3 text-[15px] tabular-nums">
            {perMinute} <span className="text-stone">per minute</span>
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
          {rows.map((r) => (
            <div key={r.label}>
              <dt className="text-[13px] text-stone">{r.label}</dt>
              <dd className={cn('mt-1 font-display text-[44px] leading-none tracking-display', r.tone)}>{r.value}</dd>
            </div>
          ))}
        </dl>
      </div>

    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Session control bar                                                 */
/* ------------------------------------------------------------------ */

const STATES = [
  { value: 'ACTIVE', icon: Play, hint: 'Students can scan the code and check in.', on: 'bg-action text-white' },
  { value: 'PAUSED', icon: Pause, hint: 'The code is hidden until you resume.', on: 'bg-bone text-obsidian' },
  { value: 'TERMINATED', icon: Square, hint: 'Ends the session. This cannot be undone.', on: 'bg-madder text-obsidian' },
];

function ControlBar({ state, onChange, endedAt, headcount, onBack }) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  function pick(value) {
    if (state === 'TERMINATED') return;
    if (value === 'TERMINATED') {
      if (!confirming) return setConfirming(true);
      setConfirming(false);
    }
    onChange(value);
  }

  const current = STATES.find((s) => s.value === state);

  return (
    <section aria-label="Session controls" className="card p-5">
      <h2 className="text-[15px] font-medium">Session</h2>
      <div role="group" aria-label="Session state" className="mt-4 grid grid-cols-3 gap-2">
        {STATES.map(({ value, icon: Icon, on }) => {
          const active = state === value;
          const asking = value === 'TERMINATED' && confirming && !active;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              disabled={state === 'TERMINATED' && !active}
              onClick={() => pick(value)}
              className={cn(
                'flex h-16 flex-col items-center justify-center gap-1.5 rounded-field border text-[12px] font-semibold tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                active ? cn(on, 'border-transparent') : asking ? 'border-madder bg-madder/15 text-madder' : 'border-ash text-bone hover:border-stone hover:bg-graphite',
              )}
            >
              <Icon size={18} fill={active ? 'currentColor' : 'none'} />
              {asking ? 'CONFIRM END' : value}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-4 min-h-[40px] text-[13px] leading-snug text-stone">
        {state === 'TERMINATED' ? `Session ended at ${endedAt}. ${headcount} students counted. Attendance is final.` : confirming ? 'Press Terminated again to end the session for everyone.' : current.hint}
      </p>
      {state === 'TERMINATED' && (
        <button type="button" onClick={onBack} className="btn btn-outline mt-3 h-11 w-full">
          Back to console
        </button>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Roster vetting queue                                                */
/* ------------------------------------------------------------------ */

const initials = (name) =>
  name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

function ReviewQueue({ items, counts, onDecide, radius }) {
  const [tab, setTab] = useState('pending');
  const list = items.filter((i) => i.decision === tab);

  return (
    <section aria-label="Roster vetting queue" className="card">
      <header className="border-b border-line px-5 pb-4 pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[15px] font-medium">Review queue</h2>
          <p className="text-[13px] text-stone">
            {counts.pending ? `${counts.pending} need${counts.pending === 1 ? 's' : ''} a decision` : 'Nothing waiting'}
          </p>
        </div>
        <Segmented
          fill
          size="sm"
          className="mt-4"
          label="Queue filter"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'pending', label: `Pending ${counts.pending}` },
            { value: 'approved', label: `Approved ${counts.approved}` },
            { value: 'rejected', label: `Rejected ${counts.rejected}` },
          ]}
        />
      </header>

      <ul className="scroll-quiet max-h-[640px] divide-y divide-line overflow-y-auto">
        {list.length === 0 && (
          <li className="px-5 py-12 text-center">
            <p className="font-display text-[26px] tracking-display">{tab === 'pending' ? 'All caught up' : `No ${tab} check-ins`}</p>
            <p className="mx-auto mt-2 max-w-[28ch] text-[13px] text-stone">{tab === 'pending' ? 'Flagged check-ins appear here as students scan.' : 'Decisions you make show up here, and you can reverse them.'}</p>
          </li>
        )}
        {list.map((i) => (
          <QueueRow key={i.id} item={i} radius={radius} onDecide={onDecide} />
        ))}
      </ul>
    </section>
  );
}

function QueueRow({ item, radius, onDecide }) {
  const outside = item.distance > radius;
  return (
    <li className="animate-fade px-5 py-4">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-iris-900 text-[13px] font-semibold text-iris-100">{initials(item.name)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-[15px] font-medium">{item.name}</p>
            <span className="shrink-0 text-[13px] tabular-nums text-stone">{item.at}</span>
          </div>
          <p className="text-[13px] text-stone">{item.matric}</p>
        </div>
      </div>

      <p className="mt-3 flex items-start gap-2 text-[13px] leading-snug text-signal">
        <TriangleAlert size={15} className="mt-px shrink-0" aria-hidden />
        {REASON_COPY[item.reason]}
      </p>

      <dl className="mt-3 grid grid-cols-3 divide-x divide-line border-y border-line py-2.5 text-[13px] tabular-nums">
        <Metric label="Distance" value={`${item.distance} m`} bad={outside} />
        <Metric label="GPS accuracy" value={`±${item.accuracy} m`} bad={item.accuracy > 15} />
        <Metric label="Bluetooth" value={`${item.rssi} dBm`} bad={item.rssi < -85} />
      </dl>

      {item.decision === 'pending' ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onDecide(item.id, 'rejected')} className="btn btn-danger h-11 text-sm">
            <X size={17} />
            Reject
          </button>
          <button type="button" onClick={() => onDecide(item.id, 'approved')} className="btn btn-primary h-11 text-sm">
            <Check size={17} />
            Approve
          </button>
        </div>
      ) : (
        <div className="mt-4 flex items-center justify-between">
          <StatusMark kind={item.decision} />
          <button type="button" onClick={() => onDecide(item.id, 'pending')} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] text-stone hover:bg-graphite hover:text-bone">
            <Undo2 size={15} />
            Move back to pending
          </button>
        </div>
      )}
    </li>
  );
}

function Metric({ label, value, bad }) {
  return (
    <div className="px-3 first:pl-0 last:pr-0">
      <dt className="text-[11px] text-dim">{label}</dt>
      <dd className={cn('mt-0.5 text-[14px]', bad ? 'text-signal' : 'text-bone')}>{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Room location                                                       */
/* ------------------------------------------------------------------ */

/**
 * Students are measured against this point. Sessions made from the timetable start without one, so
 * the lecturer pins it from their phone or laptop in the room. Until then the server refuses check-ins.
 */
function PinLocation({ event, onPin }) {
  const gps = useGpsLock();
  const pinned = event.lat != null && event.lng != null;
  const [open, setOpen] = useState(!pinned);

  useEffect(() => {
    if (gps.status === 'locked' && gps.coords) {
      onPin?.({ ...gps.coords, accuracy: gps.accuracy });
      gps.reset();
      setOpen(false);
    }
  }, [gps.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (pinned && !open) {
    return (
      <div className="card flex items-center gap-3 px-5 py-4">
        <MapPin size={18} className="shrink-0 text-verdant" aria-hidden />
        <p className="min-w-0 flex-1 text-[14px] text-stone">
          <span className="text-bone">Room location pinned</span>
          {event.pinAccuracy ? ` · ±${event.pinAccuracy} m` : ''}
        </p>
        <button type="button" onClick={() => { setOpen(true); gps.capture(); }} className="h-9 shrink-0 rounded-full px-3 text-[13px] text-stone hover:bg-graphite hover:text-bone">
          Pin again
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Room location" className="card p-5">
      <div className="flex items-start gap-3">
        <MapPin size={18} className={cn('mt-0.5 shrink-0', pinned ? 'text-verdant' : 'text-signal')} aria-hidden />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{pinned ? 'Pin the room again' : 'Pin the room location'}</p>
          <p className="mt-1 text-[13px] leading-snug text-stone">
            {pinned ? 'Stand in the room and capture a fresh point.' : `Check-ins are refused until this is set. Stand in ${event.venue.split(',')[0]} and capture it; students within ${event.radius} m are counted.`}
          </p>
        </div>
      </div>
      {gps.status === 'error' && <p role="alert" className="mt-3 text-[13px] leading-snug text-madder">{gps.error}</p>}
      <button type="button" onClick={gps.capture} disabled={gps.status === 'acquiring'} className="btn btn-primary mt-4 h-12 w-full">
        {gps.status === 'acquiring' ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}
        {gps.status === 'acquiring' ? (gps.accuracy != null ? `Locking GPS · ±${gps.accuracy} m` : 'Finding you') : gps.status === 'error' ? 'Try again' : 'Capture room location'}
      </button>
      {pinned && gps.status !== 'acquiring' && (
        <button type="button" onClick={() => setOpen(false)} className="mt-2 h-9 w-full text-[13px] text-stone hover:text-bone">
          Keep the current point
        </button>
      )}
    </section>
  );
}
