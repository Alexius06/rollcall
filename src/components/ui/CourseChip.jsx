import { courseChip, displayCode } from '../../lib/courses.js';
import { cn } from '../../lib/cn.js';

/** Course code chip, tinted with the course's department colour. `onField` sits on a hero light field. */
export function CourseChip({ code, onField, className }) {
  return (
    <span
      className={cn('inline-flex h-6 shrink-0 items-center rounded-[8px] px-2 text-[12px] font-semibold tracking-wide', onField && 'bg-white/15 text-white', className)}
      style={onField ? undefined : courseChip(code)}
    >
      {displayCode(code)}
    </span>
  );
}
