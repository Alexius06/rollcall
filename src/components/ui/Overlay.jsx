import { useEffect, useId, useRef } from 'react';
import { AnimatePresence, m, useDragControls } from 'motion/react';
import { X } from 'lucide-react';
import { DURATION, EASE, SHEET_DISMISS, SPRING, TRAVEL } from '../../lib/motion.js';
import { cn } from '../../lib/cn.js';

/** Open overlays, newest last: Escape only closes the top one. */
const OPEN = [];

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Drawer (side="right") or slide-up sheet (side="bottom").
 * position="fixed" covers the viewport; "absolute" stays inside the nearest
 * positioned parent (used to keep sheets inside the phone frame).
 *
 * Motion: both arrive on the one spring. The drawer travels a short way (TRAVEL x 2) while it fades in;
 * the sheet rises from the bottom edge it is anchored to and can be dragged down by its handle
 * to close. Exits are quick tweens. Reduced motion: fades only.
 */
export function Overlay({ open, onClose, ...props }) {
  const previous = useRef(null);
  useEffect(() => {
    if (open) previous.current = document.activeElement;
  }, [open]);

  return (
    <AnimatePresence onExitComplete={() => previous.current?.focus?.()}>
      {open && <Panel key="overlay" onClose={onClose} {...props} />}
    </AnimatePresence>
  );
}

function Panel({ onClose, side, title, description, children, position = 'fixed', footer, className }) {
  const panel = useRef(null);
  const titleId = useId();
  const drag = useDragControls();
  const sheet = side === 'bottom';
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Escape closes the topmost open overlay wherever focus is (it can fall to <body> when the
  // focused row is removed, so the panel's own onKeyDown would never see the key).
  useEffect(() => {
    const me = {};
    OPEN.push(me);
    function onEscape(e) {
      if (e.key !== 'Escape' || OPEN[OPEN.length - 1] !== me) return;
      if (panel.current?.contains(e.target)) return; // handled by onKeyDown below
      e.stopPropagation();
      onCloseRef.current();
    }
    window.addEventListener('keydown', onEscape, true);
    return () => {
      window.removeEventListener('keydown', onEscape, true);
      OPEN.splice(OPEN.indexOf(me), 1);
    };
  }, []);

  useEffect(() => {
    panel.current?.focus();
    if (position !== 'fixed') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [position]);

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll(FOCUSABLE));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const leave = { duration: DURATION.exit, ease: EASE };
  const motionProps = sheet
    ? {
        initial: { y: '100%' },
        animate: { y: 0, transition: SPRING },
        exit: { y: '100%', transition: { ...leave, duration: DURATION.exit + 0.06 } },
        drag: 'y',
        dragControls: drag,
        dragListener: false,
        dragConstraints: { top: 0, bottom: 0 },
        dragElastic: { top: 0, bottom: 0.7 },
        onDragEnd: (_, info) => {
          if (info.offset.y > SHEET_DISMISS.offset || info.velocity.y > SHEET_DISMISS.velocity) onClose();
        },
      }
    : {
        initial: { opacity: 0, x: TRAVEL * 2 },
        animate: { opacity: 1, x: 0, transition: { ...SPRING, opacity: { duration: DURATION.state, ease: EASE } } },
        exit: { opacity: 0, x: TRAVEL * 2, transition: leave },
      };

  return (
    <div className={cn(position, 'inset-0 z-50')} onKeyDown={onKeyDown}>
      <m.div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: DURATION.state, ease: EASE } }}
        exit={{ opacity: 0, transition: leave }}
      />
      <m.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        {...motionProps}
        className={cn(
          'absolute flex flex-col border-line bg-charcoal outline-none',
          side === 'right' && 'right-0 top-0 h-full w-full max-w-[540px] border-l sm:inset-y-3 sm:right-3 sm:h-auto sm:rounded-card sm:border',
          // The surface continues below the edge so the spring's small overshoot never shows a gap.
          sheet && 'inset-x-0 bottom-0 max-h-[92%] rounded-t-[28px] border-t after:absolute after:inset-x-0 after:top-full after:h-8 after:bg-charcoal',
          className,
        )}
      >
        {sheet && (
          <div onPointerDown={(e) => drag.start(e)} className="flex h-6 shrink-0 cursor-grab touch-none items-end justify-center active:cursor-grabbing" aria-hidden>
            <span className="h-1.5 w-11 rounded-full bg-ash" />
          </div>
        )}
        <header onPointerDown={sheet ? (e) => !e.target.closest('button') && drag.start(e) : undefined} className={cn('flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-4 sm:px-6 sm:pt-6', sheet && 'touch-none pt-2 sm:pt-3')}>
          <div>
            <h2 id={titleId} className="font-display text-[30px] leading-[1.02] tracking-display">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm leading-relaxed text-stone">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-graphite text-stone transition-colors duration-press ease-motion hover:bg-ash hover:text-bone"
          >
            <X size={20} />
          </button>
        </header>
        <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6">{children}</div>
        {footer && (
          <footer className="shrink-0 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
            {footer}
          </footer>
        )}
      </m.div>
    </div>
  );
}
