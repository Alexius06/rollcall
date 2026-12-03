import { cn } from '../../lib/cn.js';

/**
 * Status = a round glyph plus a plain-language word, never colour alone.
 * Filled = confirmed, half-filled = waiting on someone, struck = refused, hollow = inactive.
 * `pill` wraps it in a soft capsule for hero cards and headers.
 */
const META = {
  verified: { label: 'Verified', text: 'text-verdant' },
  approved: { label: 'Approved', text: 'text-verdant' },
  pending: { label: 'Awaiting review', text: 'text-signal' },
  rejected: { label: 'Rejected', text: 'text-madder' },
  excused: { label: 'Excused', text: 'text-bone' },
  'excuse-pending': { label: 'Excuse pending', text: 'text-signal' },
  'excuse-declined': { label: 'Excuse declined', text: 'text-madder' },
  // Session states (see sessionPhase() in lib/courses.js): Ongoing, Paused, Starting soon, Upcoming, Ended.
  live: { label: 'Ongoing', text: 'text-signal' },
  paused: { label: 'Paused', text: 'text-bone' },
  soon: { label: 'Starting soon', text: 'text-signal' },
  closed: { label: 'Ended', text: 'text-stone' },
  scheduled: { label: 'Upcoming', text: 'text-stone' },
  absent: { label: 'Not checked in', text: 'text-stone' },
  missed: { label: 'Missed', text: 'text-madder' },
  'removal-requested': { label: 'Removal asked', text: 'text-signal' },
  terminated: { label: 'Removed', text: 'text-stone' },
  declined: { label: 'Declined', text: 'text-stone' },
};

function Glyph({ kind }) {
  const common = { width: 10, height: 10, viewBox: '0 0 10 10', 'aria-hidden': true, className: 'shrink-0' };
  switch (kind) {
    case 'verified':
    case 'approved':
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="5" fill="currentColor" />
        </svg>
      );
    case 'pending':
    case 'excuse-pending':
    case 'removal-requested':
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M5 0.6a4.4 4.4 0 0 0 0 8.8z" fill="currentColor" />
        </svg>
      );
    case 'rejected':
    case 'terminated':
    case 'excuse-declined':
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M2 8 8 2" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'missed':
      // Missed: an empty ring with a gap, the seat that stayed empty.
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="20 7.6" />
        </svg>
      );
    case 'excused':
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M2.8 5h4.4" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'live':
      // Live: a filled core inside a ring, with one slow, faint pulse behind it (animate-beacon, stops under reduced motion).
      return (
        <span className="relative inline-flex h-[10px] w-[10px] shrink-0" aria-hidden>
          <span className="absolute inset-[2.6px] animate-beacon rounded-full bg-current" />
          <svg {...common} className="relative shrink-0">
            <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="5" cy="5" r="2.4" fill="currentColor" />
          </svg>
        </span>
      );
    case 'paused':
      return (
        <svg {...common}>
          <rect x="1.5" width="2.6" height="10" rx="1.2" fill="currentColor" />
          <rect x="5.9" width="2.6" height="10" rx="1.2" fill="currentColor" />
        </svg>
      );
    case 'soon':
      // Starting soon: the dashed upcoming ring with a filled quarter, about to turn into Ongoing.
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 1.6" />
          <path d="M5 5V0.6a4.4 4.4 0 0 1 4.4 4.4z" fill="currentColor" />
        </svg>
      );
    case 'scheduled':
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 1.6" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
  }
}

export function StatusMark({ kind, label, className, invert, pill }) {
  const meta = META[kind] || META.closed;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-medium',
        invert ? 'text-ink' : meta.text,
        pill && 'h-8 rounded-full bg-black/25 px-3 ring-1 ring-inset ring-white/10 backdrop-blur-sm',
        className,
      )}
    >
      <Glyph kind={kind} />
      {label ?? meta.label}
    </span>
  );
}
