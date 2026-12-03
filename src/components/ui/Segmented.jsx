import { useId } from 'react';
import { m } from 'motion/react';
import { SPRING } from '../../lib/motion.js';
import { cn } from '../../lib/cn.js';

/** Radio-group segmented control with arrow-key navigation. The selected pill slides to its new place on the one spring. */
export function Segmented({ options, value, onChange, label, className, fill, size = 'md' }) {
  const pill = useId();
  function onKeyDown(e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
    onChange(options[next].value);
    e.currentTarget.querySelectorAll('[role=radio]')[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('inline-flex gap-1 rounded-full bg-obsidian p-1 ring-1 ring-inset ring-line', fill && 'flex w-full', className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium tabular-nums transition-colors duration-press ease-motion',
              size === 'md' ? 'h-10 px-4 text-sm' : 'h-8 px-3 text-[13px]',
              fill && 'flex-1',
              active ? 'text-obsidian' : 'text-stone hover:bg-graphite hover:text-bone',
            )}
          >
            {active && <m.span layoutId={pill} transition={SPRING} className="absolute inset-0 rounded-full bg-bone" aria-hidden />}
            <span className="relative inline-flex items-center gap-2">
              {o.icon}
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
