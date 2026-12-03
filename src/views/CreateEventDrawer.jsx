import { useEffect, useId, useMemo, useState } from 'react';
import { Check, Loader2, LocateFixed } from 'lucide-react';
import { Overlay } from '../components/ui/Overlay.jsx';
import { Segmented } from '../components/ui/Segmented.jsx';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { formatCoord, useGpsLock } from '../lib/geo.js';
import { DAY_NAMES, DAY_SHORT, addMinutes, displayCode, durationLabel, isoDate, overlaps, toMinutes, weekAllowance, weekDates } from '../lib/courses.js';
import { formatDay } from '../lib/mock.js';
import { hhmm } from '../lib/hooks.js';
import { cn } from '../lib/cn.js';

const RADII = [25, 50, 75, 100, 150];
const LENGTHS = [30, 60, 90, 120, 150, 180];

/**
 * A host can only create sessions for courses they lecture, and only as many per week as the course
 * appears on the timetable (CSC412 twice a week -> two sessions). Within that weekly allowance the
 * lecturer can hold the class on any remaining day and time; the timetable only suggests the default
 * day, time, length and room. The allowance resets every Monday and unused sessions do not carry over.
 */
export function CreateEventDrawer({ open, onClose, onCreate, courses, timetable, rooms = [], events, now }) {
  const id = useId();
  const [course, setCourse] = useState(courses[0]?.code ?? '');
  const [date, setDate] = useState('');
  const [start, setStart] = useState('09:00');
  const [length, setLength] = useState(120);
  const [venue, setVenue] = useState('');
  const [title, setTitle] = useState('');
  const [radius, setRadius] = useState(50);
  const [requireBle, setRequireBle] = useState(true);
  const gps = useGpsLock();
  const { reset } = gps;

  useEffect(() => {
    if (open) {
      setCourse(courses[0]?.code ?? '');
      setTitle('');
      setRadius(50);
      setRequireBle(true);
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reset]);

  const allowance = useMemo(() => (course ? weekAllowance(course, timetable, events, now) : null), [course, timetable, events, now]);
  // The timetable slot this session uses up: the first one this week without a session.
  const suggestion = allowance?.rows.find((r) => !r.session) ?? null;
  const courseInfo = courses.find((c) => c.code === course);
  const today = isoDate(now);
  const nowTime = hhmm(now);
  const days = weekDates(now);

  // Start from the timetable's suggestion whenever the course (or its usage) changes.
  useEffect(() => {
    if (!suggestion) return;
    const s = suggestion.slot;
    setDate(suggestion.date >= today ? suggestion.date : today);
    setStart(s.start);
    setLength(toMinutes(s.end) - toMinutes(s.start));
    setVenue(s.venue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course, allowance?.used, open]);

  const end = addMinutes(start, length);
  const dow = date ? new Date(`${date}T00:00`).getDay() : null;
  const inPast = date < today || (date === today && start <= nowTime);
  const clashOwn = events.find((e) => e.date === date && e.status !== 'closed' && overlaps(start, end, e.time, e.end ?? addMinutes(e.time, 60)));
  const roomBusy = venue.trim() && rooms.some((r) => r.day === dow && r.venue.toLowerCase() === venue.trim().toLowerCase() && overlaps(start, end, r.start, r.end));
  const moved = suggestion && (date !== suggestion.date || start !== suggestion.slot.start);

  const locked = gps.status === 'locked' && gps.coords && gps.accuracy !== null;
  const ready = !!suggestion && !!date && !inPast && !clashOwn && venue.trim() && locked;

  function submit() {
    if (!ready) return;
    const s = suggestion.slot;
    onCreate({
      title: title.trim() || courseInfo.title,
      code: course,
      date,
      start,
      end,
      venue: venue.trim(),
      slotId: s.id,
      movedFrom: moved ? `${DAY_SHORT[s.day]} ${s.start}` : null,
      capacity: courseInfo?.enrolled ?? 0,
      radius,
      coords: gps.coords,
      accuracy: gps.accuracy,
      requireBle,
    });
  }

  const hint = !courses.length
    ? 'You are not listed as the lecturer of any course.'
    : !allowance?.perWeek
      ? `${displayCode(course)} is not on the timetable.`
      : !suggestion
        ? `${displayCode(course)} meets ${allowance.perWeek} time${allowance.perWeek === 1 ? '' : 's'} a week and you have used them all. It resets on Monday.`
        : inPast
          ? 'Pick a time later than now.'
          : clashOwn
            ? `You already have ${displayCode(clashOwn.code)} from ${clashOwn.time} to ${clashOwn.end} that day.`
            : !venue.trim()
              ? 'Name the room.'
              : !locked
                ? 'Capture the room location to continue.'
                : '';

  return (
    <Overlay
      open={open}
      onClose={onClose}
      side="right"
      title="New session"
      description="Set the room’s boundary, then open it when class starts."
      footer={
        <div>
          <p aria-live="polite" className="mb-3 min-h-[18px] text-[13px] text-stone">
            {hint}
          </p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn btn-outline">
              Cancel
            </button>
            <button type="button" onClick={submit} disabled={!ready} className="btn btn-primary flex-1">
              Create session
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-6 pt-2">
        <fieldset>
          <legend className="label">Course</legend>
          <div className="space-y-2">
            {courses.map((c) => {
              const a = weekAllowance(c.code, timetable, events, now);
              return (
                <label key={c.code} className={cn('flex cursor-pointer items-center gap-3 rounded-field border px-4 py-3 transition-colors', course === c.code ? 'border-action-hi bg-action/10' : 'border-ash hover:border-dim')}>
                  <input type="radio" name={`${id}-course`} value={c.code} checked={course === c.code} onChange={() => setCourse(c.code)} className="sr-only" />
                  <CourseChip code={c.code} />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.title}</span>
                  <span className={cn('shrink-0 text-[13px] tabular-nums', a.left ? 'text-stone' : 'text-signal')}>{a.left ? `${a.left} of ${a.perWeek} left` : 'Full this week'}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-2.5 text-[13px] leading-snug text-dim">Only courses you lecture appear here. If you have taken over a course, ask ICT to add you as its lecturer.</p>
        </fieldset>

        {suggestion && (
          <fieldset>
            <legend className="label">When</legend>
            <p className="-mt-1 mb-3 text-[13px] leading-snug text-dim">
              On the timetable: {DAY_NAMES[suggestion.slot.day]}, {suggestion.slot.start} to {suggestion.slot.end}. You can move it to any day left this week.
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((d) => {
                const iso = isoDate(d);
                const past = iso < today;
                const onTimetable = iso === suggestion.date;
                const active = iso === date;
                return (
                  <label
                    key={iso}
                    className={cn(
                      'relative flex h-16 flex-col items-center justify-center rounded-field border text-[13px] transition-colors',
                      past ? 'cursor-not-allowed border-line text-dim/60' : active ? 'cursor-pointer border-action-hi bg-action/10 text-bone' : 'cursor-pointer border-ash text-stone hover:border-dim',
                    )}
                  >
                    <input type="radio" name={`${id}-day`} value={iso} disabled={past} checked={active} onChange={() => setDate(iso)} className="sr-only" />
                    <span className="font-medium">{DAY_SHORT[d.getDay()]}</span>
                    <span className="tabular-nums">{d.getDate()}</span>
                    {onTimetable && <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-current" aria-label="On the timetable" />}
                  </label>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={`${id}-start`} className="mb-1.5 block text-[12px] text-dim">
                  Starts
                </label>
                <input id={`${id}-start`} type="time" step="300" value={start} onChange={(e) => setStart(e.target.value || start)} className="input [color-scheme:dark]" />
              </div>
              <div>
                <label htmlFor={`${id}-length`} className="mb-1.5 block text-[12px] text-dim">
                  Length
                </label>
                <select id={`${id}-length`} value={length} onChange={(e) => setLength(Number(e.target.value))} className="input appearance-none">
                  {[...new Set([...LENGTHS, length])].sort((a, b) => a - b).map((m) => (
                    <option key={m} value={m}>
                      {durationLabel('00:00', addMinutes('00:00', m))}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3">
              <label htmlFor={`${id}-venue`} className="mb-1.5 block text-[12px] text-dim">
                Room
              </label>
              <input id={`${id}-venue`} value={venue} onChange={(e) => setVenue(e.target.value)} className="input" />
            </div>

            <p className="mt-3 text-[13px] leading-snug text-stone">
              {date && `${DAY_NAMES[dow]} ${formatDay(date)}, ${start} to ${end}`}
              {moved && <span className="text-signal"> · moved from {DAY_SHORT[suggestion.slot.day]} {suggestion.slot.start}</span>}
            </p>
            {roomBusy && !clashOwn && <p className="mt-1 text-[13px] leading-snug text-signal">Another class is timetabled in this room then. Check it is free before you go ahead.</p>}
          </fieldset>
        )}

        <div>
          <label htmlFor={`${id}-title`} className="label">
            Title <span className="font-normal text-dim">(optional)</span>
          </label>
          <input id={`${id}-title`} className="input" placeholder={courseInfo ? `${courseInfo.title}, week 8` : ''} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>

        <div>
          <span className="label">Geofence radius</span>
          <Segmented fill label="Geofence radius" value={radius} onChange={setRadius} options={RADII.map((r) => ({ value: r, label: `${r} m` }))} />
          <p className="mt-2.5 text-[13px] leading-snug text-stone">Students more than {radius} m from the room point are flagged as out of bounds.</p>
        </div>

        <div>
          <span className="label">Room location</span>
          <div className="overflow-hidden rounded-[20px] border border-line bg-obsidian">
            <GeofenceDial radius={radius} accuracy={gps.accuracy} status={gps.status} />

            <div className="border-t border-line p-4">
              {gps.status === 'idle' && (
                <button type="button" onClick={gps.capture} className="btn btn-primary h-14 w-full text-base">
                  <LocateFixed size={20} />
                  Capture current room location
                </button>
              )}

              {gps.status === 'error' && (
                <div>
                  <p role="alert" className="text-[13px] leading-snug text-madder">{gps.error}</p>
                  <button type="button" onClick={gps.capture} className="btn btn-outline mt-3 h-12 w-full">
                    <LocateFixed size={18} />
                    Try again
                  </button>
                </div>
              )}

              {gps.status === 'acquiring' && (
                <div>
                  <button type="button" disabled className="btn btn-primary h-14 w-full text-base">
                    <Loader2 size={20} className="animate-spin" />
                    Locking GPS
                  </button>
                  <Readout coords={gps.coords} accuracy={gps.accuracy} radius={radius} settled={false} />
                </div>
              )}

              {gps.status === 'locked' && (
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-sm font-medium text-verdant">
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-verdant text-obsidian">
                        <Check size={14} strokeWidth={3} />
                      </span>
                      Location locked
                    </span>
                    <button type="button" onClick={gps.capture} className="h-9 rounded-full px-3 text-[13px] text-stone hover:bg-graphite hover:text-bone">
                      Capture again
                    </button>
                  </div>
                  <Readout coords={gps.coords} accuracy={gps.accuracy} radius={radius} settled />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-[20px] border border-line bg-obsidian p-4">
          <div>
            <p id={`${id}-ble`} className="text-[15px] font-medium">
              Require Bluetooth room beacon
            </p>
            <p className="mt-1 text-[13px] leading-snug text-stone">Students must also detect the room’s beacon. Catches check-ins from the next room.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={requireBle}
            aria-labelledby={`${id}-ble`}
            onClick={() => setRequireBle((v) => !v)}
            className={cn('relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors', requireBle ? 'bg-action' : 'bg-ash')}
          >
            <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', requireBle ? 'left-6' : 'left-1')} />
          </button>
        </div>
      </div>
    </Overlay>
  );
}

function Readout({ coords, accuracy, radius, settled }) {
  if (!coords || accuracy === null) return null;
  const quality = accuracy <= 5 ? 'Excellent' : accuracy <= 10 ? 'Good' : 'Still settling';
  const lo = Math.max(0, radius - accuracy).toFixed(1);
  const hi = (radius + accuracy).toFixed(1);
  return (
    <dl className={cn('mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] tabular-nums', !settled && 'text-stone')}>
      <div>
        <dt className="text-stone">Latitude</dt>
        <dd className="mt-0.5 text-[15px] text-bone">{formatCoord(coords.lat, 'lat')}</dd>
      </div>
      <div>
        <dt className="text-stone">Longitude</dt>
        <dd className="mt-0.5 text-[15px] text-bone">{formatCoord(coords.lng, 'lng')}</dd>
      </div>
      <div>
        <dt className="text-stone">GPS accuracy</dt>
        <dd className="mt-0.5 text-[15px] text-bone">
          ±{accuracy.toFixed(1)} m <span className="text-[13px] text-stone">{quality}</span>
        </dd>
      </div>
      <div>
        <dt className="text-stone">Fence edge</dt>
        <dd className="mt-0.5 text-[15px] text-bone">
          {lo} to {hi} m
        </dd>
      </div>
    </dl>
  );
}

/** Range rings with the geofence (solid) and GPS uncertainty (dashed while settling). */
function GeofenceDial({ radius, accuracy, status }) {
  const MAX = 150;
  const R = 88;
  const scale = (m) => (m / MAX) * R;
  const cx = 160;
  const cy = 100;
  return (
    <svg viewBox="0 0 320 200" className="block w-full" role="img" aria-label={`Geofence radius ${radius} metres`}>
      {[50, 100, 150].map((m) => (
        <g key={m}>
          <circle cx={cx} cy={cy} r={scale(m)} fill="none" stroke="#F3EFF7" strokeOpacity=".08" />
          <text x={cx + scale(m) + 4} y={cy + 3} fontSize="9" fill="#998E96">
            {m}
          </text>
        </g>
      ))}
      <path d={`M${cx - 6} ${cy}H${cx + 6}M${cx} ${cy - 6}V${cy + 6}`} stroke="#F3EFF7" strokeOpacity=".35" />
      <circle cx={cx} cy={cy} r={scale(radius)} fill="#6D4DFF" fillOpacity=".16" stroke="#8166FF" strokeWidth="2" style={{ transition: 'r .35s cubic-bezier(.22,1,.36,1)' }} />
      {accuracy !== null && (
        <circle
          cx={cx}
          cy={cy}
          r={Math.max(2.5, scale(accuracy))}
          fill={status === 'locked' ? '#4CC38A' : '#F0B44C'}
          fillOpacity=".2"
          stroke={status === 'locked' ? '#4CC38A' : '#F0B44C'}
          strokeDasharray={status === 'locked' ? undefined : '3 3'}
        />
      )}
      <rect x={cx - 2.5} y={cy - 2.5} width="5" height="5" rx="2.5" fill={status === 'idle' ? '#998E96' : '#F3EFF7'} />
    </svg>
  );
}
