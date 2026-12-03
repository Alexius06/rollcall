import { useEffect, useId, useMemo, useState } from 'react';
import { Check, ChevronDown, Settings2, Undo2, X } from 'lucide-react';
import { Segmented } from '../components/ui/Segmented.jsx';
import { StatusMark } from '../components/ui/StatusMark.jsx';
import { CourseChip } from '../components/ui/CourseChip.jsx';
import { formatDay } from '../lib/mock.js';
import { displayCode, durationLabel, toMinutes } from '../lib/courses.js';
import { cn } from '../lib/cn.js';
import { AnimatePresence, m } from 'motion/react';
import { rise } from '../lib/motion.js';
import { Reveal } from '../components/ui/Reveal.jsx';

const initials = (name) =>
  name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

const KIND = { pending: 'excuse-pending', approved: 'excused', declined: 'excuse-declined' };
const ordinal = (n) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;

/** Requests from one group sent this close together count as a surge (a class-wide event, a rehearsal…). */
const SURGE_WINDOW = 15;
const PREVIEW = 4;

export const excuseCounts = (items) => ({
  pending: items.filter((i) => i.status === 'pending').length,
  approved: items.filter((i) => i.status === 'approved').length,
  declined: items.filter((i) => i.status === 'declined').length,
});

/**
 * Lecturer rules that settle common excuses without a decision. They act on new requests;
 * the panel offers to apply them to what is already waiting. Every auto decision is reversible.
 */
export const EXCUSE_RULES = [
  { key: 'officialDuty', label: 'Approve official university duty', detail: 'Chapel, sports, student government and other university-called duties.', match: (x) => x.reason === 'Official university duty' },
  { key: 'lastMinutes', label: 'Approve leaving in the last 15 minutes', detail: 'The student has already sat through almost all of the class.', match: (x, ev) => !!ev?.end && toMinutes(ev.end) - toMinutes(x.leavingAt) <= 15 },
];

export const ruleFor = (rules, x, ev) => EXCUSE_RULES.find((r) => rules?.[r.key] && r.match(x, ev)) ?? null;

/**
 * Class excuse requests for the lecturer to settle. Built for volume: pending requests are grouped
 * by reason (a surge of the same reason is flagged and settled in one action), rows are compact
 * until opened, any set can be selected and decided together, bulk actions can be undone, and the
 * lecturer can set rules that approve routine requests automatically.
 *
 * Used in the live room (one session) and in the host console's Excuses tab (`showSession`).
 */
export function ExcuseReview({ items, allItems, byId, rules, onRulesChange, onDecide, onDecideMany, showSession, bare, className }) {
  const [tab, setTab] = useState('pending');
  const [selected, setSelected] = useState(() => new Set());
  const [bulkNote, setBulkNote] = useState('');
  const [undo, setUndo] = useState(null); // { ids, label }
  const [showRules, setShowRules] = useState(false);
  const counts = excuseCounts(items);
  const list = items.filter((i) => i.status === tab);

  // How many excuses each student has sent to this lecturer this semester.
  const perStudent = useMemo(() => {
    const m = {};
    (allItems ?? items).forEach((x) => (m[x.matric] = (m[x.matric] ?? 0) + 1));
    return m;
  }, [allItems, items]);

  const groups = useMemo(() => {
    const by = {};
    list.forEach((x) => (by[x.reason] ??= []).push(x));
    return Object.entries(by)
      .map(([reason, rows]) => {
        const times = rows.map((r) => toMinutes(r.sentAt)).sort((a, b) => a - b);
        let surge = 0;
        for (let i = 0, j = 0; j < times.length; j++) {
          while (times[j] - times[i] > SURGE_WINDOW) i++;
          surge = Math.max(surge, j - i + 1);
        }
        return { reason, rows: rows.sort((a, b) => toMinutes(a.sentAt) - toMinutes(b.sentAt)), surge: surge >= 3 ? surge : 0 };
      })
      .sort((a, b) => b.rows.length - a.rows.length);
  }, [list]);

  // Drop selections that are no longer on screen.
  useEffect(() => {
    setSelected((s) => new Set([...s].filter((id) => list.some((x) => x.id === id))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, items]);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);

  function toggle(ids, on) {
    setSelected((s) => {
      const next = new Set(s);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  }

  function bulk(ids, decision, note = '') {
    if (!ids.length) return;
    onDecideMany(ids, decision, note);
    setSelected(new Set());
    setBulkNote('');
    setUndo({ ids, label: `${decision === 'approved' ? 'Approved' : 'Declined'} ${ids.length} excuse${ids.length === 1 ? '' : 's'}.` });
  }

  const ruleCount = EXCUSE_RULES.filter((r) => rules?.[r.key]).length;
  const waitingMatches = items.filter((x) => x.status === 'pending' && ruleFor(rules, x, byId?.[x.eventId]));

  return (
    <section aria-label="Excuse requests" className={cn(!bare && 'card', 'relative', className)}>
      <header className="border-b border-line px-5 pb-4 pt-5">
        <div className={cn('flex items-baseline justify-between gap-4', bare && 'sr-only')}>
          <h2 className="text-[15px] font-medium">Excuse requests</h2>
          <p className="text-[13px] text-stone">{counts.pending ? `${counts.pending} need${counts.pending === 1 ? 's' : ''} a decision` : 'Nothing waiting'}</p>
        </div>
        <div className={cn('flex items-center gap-2', !bare && 'mt-4')}>
          <Segmented
            fill
            size="sm"
            className="flex-1"
            label="Excuse filter"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'pending', label: `Pending ${counts.pending}` },
              { value: 'approved', label: `Approved ${counts.approved}` },
              { value: 'declined', label: `Declined ${counts.declined}` },
            ]}
          />
          {onRulesChange && (
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              aria-expanded={showRules}
              className={cn('inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors', showRules ? 'bg-bone text-obsidian' : 'bg-obsidian text-stone ring-1 ring-inset ring-line hover:text-bone')}
            >
              <Settings2 size={15} />
              Rules{ruleCount ? ` · ${ruleCount} on` : ''}
            </button>
          )}
        </div>

        {showRules && onRulesChange && (
          <div className="mt-4 rounded-[20px] bg-obsidian p-4 ring-1 ring-inset ring-line">
            <p className="text-[13px] text-stone">Settle routine requests automatically. You can still reverse any of them.</p>
            <ul className="mt-3 divide-y divide-line">
              {EXCUSE_RULES.map((r) => (
                <RuleRow key={r.key} rule={r} on={!!rules?.[r.key]} onChange={(on) => onRulesChange({ ...rules, [r.key]: on })} />
              ))}
            </ul>
            {waitingMatches.length > 0 && (
              <button type="button" onClick={() => bulk(waitingMatches.map((x) => x.id), 'approved', '')} className="btn btn-soft mt-3 h-10 w-full text-sm">
                Apply to the {waitingMatches.length} waiting that match
              </button>
            )}
          </div>
        )}
      </header>

      <AnimatePresence initial={false}>
      {undo && (
        <m.div key="undo" variants={rise} initial="hidden" animate="show" exit="exit" role="status" className="flex items-center justify-between gap-3 border-b border-line bg-graphite/60 px-5 py-2.5 text-[13px]">
          <span>{undo.label}</span>
          <button
            type="button"
            onClick={() => {
              onDecideMany(undo.ids, 'pending', '');
              setUndo(null);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-medium text-bone hover:bg-ash"
          >
            <Undo2 size={14} />
            Undo
          </button>
        </m.div>
      )}
      </AnimatePresence>

      <div className={cn(!showSession && 'scroll-quiet max-h-[720px] overflow-y-auto')}>
        {list.length === 0 && (
          <div className="px-5 py-12 text-center">
            <p className="font-display text-[26px] tracking-display">{tab === 'pending' ? 'No excuses waiting' : `No ${tab} excuses`}</p>
            <p className="mx-auto mt-2 max-w-[32ch] text-[13px] text-stone">
              {tab === 'pending' ? 'When a student asks to leave early or miss class, the request appears here.' : 'Decisions you make show up here, and you can reverse them.'}
            </p>
          </div>
        )}

        {tab === 'pending'
          ? groups.map((g, idx) => (
              <ReasonGroup
                key={g.reason}
                index={idx}
                group={g}
                byId={byId}
                perStudent={perStudent}
                selected={selected}
                onToggle={toggle}
                onBulk={bulk}
                onDecide={onDecide}
                showSession={showSession}
              />
            ))
          : (
            <ul className="divide-y divide-line">
              {list.map((i) => (
                <DecidedRow key={i.id} item={i} event={byId?.[i.eventId]} count={perStudent[i.matric]} onDecide={onDecide} showSession={showSession} />
              ))}
            </ul>
          )}
      </div>

      <AnimatePresence>
      {selected.size > 0 && (
        <m.div key="bulk" variants={rise} initial="hidden" animate="show" exit="exit" className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t border-ash bg-graphite px-4 py-3">
          <span className="mr-auto text-[14px] font-medium tabular-nums">{selected.size} selected</span>
          <label className="sr-only" htmlFor="excuse-bulk-note">
            Note for these students
          </label>
          <input id="excuse-bulk-note" value={bulkNote} onChange={(e) => setBulkNote(e.target.value)} placeholder="Note (optional)" className="input h-10 w-full rounded-full sm:w-56" />
          <button type="button" onClick={() => setSelected(new Set())} className="h-10 rounded-full px-3 text-[13px] text-stone hover:text-bone">
            Clear
          </button>
          <button type="button" onClick={() => bulk([...selected], 'declined', bulkNote.trim())} className="btn btn-danger h-10 px-4 text-sm">
            <X size={16} />
            Decline
          </button>
          <button type="button" onClick={() => bulk([...selected], 'approved', bulkNote.trim())} className="btn btn-primary h-10 px-4 text-sm">
            <Check size={16} />
            Approve
          </button>
        </m.div>
      )}
      </AnimatePresence>
    </section>
  );
}

function RuleRow({ rule, on, onChange }) {
  const id = useId();
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div>
        <p id={id} className="text-[14px] font-medium">
          {rule.label}
        </p>
        <p className="mt-0.5 text-[13px] leading-snug text-stone">{rule.detail}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} onClick={() => onChange(!on)} className={cn('relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors', on ? 'bg-action' : 'bg-ash')}>
        <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-6' : 'left-1')} />
      </button>
    </li>
  );
}

function Check0({ checked, onChange, label }) {
  return (
    <label className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-graphite">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} className="h-[18px] w-[18px] cursor-pointer accent-[#6D4DFF]" />
    </label>
  );
}

function ReasonGroup({ group, index = 0, byId, perStudent, selected, onToggle, onBulk, onDecide, showSession }) {
  const [expanded, setExpanded] = useState(false);
  const ids = group.rows.map((r) => r.id);
  const all = ids.every((id) => selected.has(id));
  const some = !all && ids.some((id) => selected.has(id));
  const visible = expanded ? group.rows : group.rows.slice(0, PREVIEW);

  return (
    <Reveal i={index} className="border-b border-line last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-obsidian/40 py-2.5 pl-2 pr-4">
        <Check0 checked={all} onChange={(on) => onToggle(ids, on)} label={`Select all ${group.reason}`} />
        <div className="mr-auto min-w-0">
          <p className="text-[15px] font-semibold">
            {group.reason} <span className="font-normal tabular-nums text-stone">· {group.rows.length}</span>
            {some && <span className="sr-only">, some selected</span>}
          </p>
          {group.surge > 0 && <p className="text-[12px] text-signal">{group.surge} sent within {SURGE_WINDOW} minutes. Likely one shared reason.</p>}
        </div>
        {group.rows.length > 1 && (
          <div className="flex gap-2">
            <button type="button" onClick={() => onBulk(ids, 'declined')} className="h-9 rounded-full px-3.5 text-[13px] font-medium text-madder ring-1 ring-inset ring-madder/40 hover:bg-madder/10">
              Decline all {group.rows.length}
            </button>
            <button type="button" onClick={() => onBulk(ids, 'approved')} className="h-9 rounded-full bg-action px-3.5 text-[13px] font-medium text-white hover:bg-action-lo">
              Approve all {group.rows.length}
            </button>
          </div>
        )}
      </div>
      <ul className="divide-y divide-line">
        {visible.map((i) => (
          <PendingRow key={i.id} item={i} event={byId?.[i.eventId]} count={perStudent[i.matric]} checked={selected.has(i.id)} onCheck={(on) => onToggle([i.id], on)} onDecide={onDecide} showSession={showSession} />
        ))}
      </ul>
      {group.rows.length > PREVIEW && (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="flex h-11 w-full items-center justify-center gap-1.5 text-[13px] text-stone hover:bg-graphite/50 hover:text-bone">
          {expanded ? 'Show fewer' : `Show ${group.rows.length - PREVIEW} more`}
          <ChevronDown size={15} className={cn('transition-transform duration-state ease-motion', expanded && 'rotate-180')} />
        </button>
      )}
    </Reveal>
  );
}

/** Compact by default: one line per student. Open it for the note, the evidence and a personal reply. */
function PendingRow({ item, event, count, checked, onCheck, onDecide, showSession }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const missed = event?.end && item.leavingAt < event.end ? durationLabel(item.leavingAt, event.end) : '';
  const frequent = count >= 3;

  return (
    <li className={cn('transition-colors', checked && 'bg-action/[0.07]')}>
      <div className="flex items-center gap-1 py-2 pl-2 pr-3">
        <Check0 checked={checked} onChange={onCheck} label={`Select ${item.student}`} />
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={`${id}-detail`} className="flex min-w-0 flex-1 items-center gap-3 rounded-field py-1.5 pl-1 pr-2 text-left hover:bg-graphite/50">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-graphite text-[12px] font-semibold text-stone">{initials(item.student)}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="truncate text-[15px] font-medium">{item.student}</span>
              {count > 1 && <span className={cn('shrink-0 text-[12px]', frequent ? 'text-signal' : 'text-dim')}>{ordinal(count)} excuse</span>}
            </span>
            <span className="block truncate text-[13px] tabular-nums text-stone">
              {showSession && event ? `${displayCode(event.code)} · ` : ''}Leaving {item.leavingAt}
              {missed ? ` · misses ${missed}` : ''} · sent {item.sentAt}
            </span>
          </span>
          <ChevronDown size={16} className={cn('shrink-0 text-dim transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={() => onDecide(item.id, 'declined', '')} aria-label={`Decline ${item.student}`} className="grid h-10 w-10 place-items-center rounded-full text-madder hover:bg-madder/10">
            <X size={18} />
          </button>
          <button type="button" onClick={() => onDecide(item.id, 'approved', '')} aria-label={`Approve ${item.student}`} className="grid h-10 w-10 place-items-center rounded-full bg-action text-white hover:bg-action-lo">
            <Check size={18} />
          </button>
        </div>
      </div>

      {open && (
        <div id={`${id}-detail`} className="animate-fade px-5 pb-4 pl-[60px]">
          <p className="text-[13px] text-stone">
            {item.matric}
            {showSession && event && (
              <>
                {' · '}
                {event.title}, {formatDay(event.date)}
              </>
            )}
          </p>
          {item.note ? <p className="mt-2 text-[14px] leading-relaxed">{item.note}</p> : <p className="mt-2 text-[14px] text-dim">No note.</p>}
          <dl className="mt-3 grid grid-cols-3 divide-x divide-line border-y border-line py-2.5 text-[13px] tabular-nums">
            <Metric label="Checked in" value={item.checkedInAt ? `${item.checkedInAt}, ${item.distance} m` : 'Not yet'} />
            <Metric label="Leaving at" value={item.leavingAt} />
            <Metric label="Excuses sent" value={String(count)} warn={frequent} />
          </dl>
          <label htmlFor={`${id}-note`} className="sr-only">
            Note for the student
          </label>
          <div className="mt-3 flex gap-2">
            <input id={`${id}-note`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reply to the student (optional)" className="input h-10 flex-1" />
            <button type="button" onClick={() => onDecide(item.id, 'declined', note.trim())} className="btn btn-danger h-10 px-4 text-sm">
              Decline
            </button>
            <button type="button" onClick={() => onDecide(item.id, 'approved', note.trim())} className="btn btn-primary h-10 px-4 text-sm">
              Approve
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function DecidedRow({ item, event, count, onDecide, showSession }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-graphite text-[12px] font-semibold text-stone">{initials(item.student)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">
          {item.student} <span className="text-[13px] font-normal text-stone">· {item.reason}</span>
        </p>
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-[13px] text-stone">
          {showSession && event && <CourseChip code={event.code} />}
          <StatusMark kind={KIND[item.status]} />
          {item.auto ? 'by your rule' : item.decidedAt ? `at ${item.decidedAt}` : ''}
          {item.decisionNote && !item.auto && <span className="truncate">“{item.decisionNote}”</span>}
          {count > 2 && <span className="text-signal">{ordinal(count)} excuse</span>}
        </p>
      </div>
      <button type="button" onClick={() => onDecide(item.id, 'pending', '')} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] text-stone hover:bg-graphite hover:text-bone">
        <Undo2 size={15} />
        Move back
      </button>
    </li>
  );
}

function Metric({ label, value, warn }) {
  return (
    <div className="px-3 first:pl-0 last:pr-0">
      <dt className="text-[11px] text-dim">{label}</dt>
      <dd className={cn('mt-0.5 text-[14px]', warn ? 'text-signal' : 'text-bone')}>{value}</dd>
    </div>
  );
}
