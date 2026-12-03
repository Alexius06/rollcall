import { cn } from '../lib/cn.js';

/** A "V" on a 3x3 matrix: filled cells are present, hollow cells are absent. */
export function Mark({ size = 28, className }) {
  const filled = new Set(['0,0', '2,0', '0,1', '2,1', '1,2']);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => {
          const on = filled.has(`${col},${row}`);
          return (
            <rect
              key={`${col}${row}`}
              x={col * 8.5 + 0.75}
              y={row * 8.5 + 0.75}
              width={5.5}
              height={5.5}
              rx={1.6}
              fill={on ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeOpacity={on ? 1 : 0.35}
            />
          );
        }),
      )}
    </svg>
  );
}

export function Wordmark({ className, compact }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-action text-white">
        <Mark size={22} />
      </span>
      <div className="leading-none">
        <span className="font-display text-[20px] tracking-display">RollCall</span>
        {!compact && <span className="mt-1 block text-[12px] text-stone">Veritas University</span>}
      </div>
    </div>
  );
}
