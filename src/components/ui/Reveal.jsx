import { m } from 'motion/react';
import { rise } from '../../lib/motion.js';

const TAGS = { div: m.div, li: m.li, section: m.section, header: m.header, ul: m.ul, p: m.p };

/**
 * The one entrance. Content rises TRAVEL px and fades in, delayed by its place in the sequence
 * (`i` x STAGGER, capped). Used for every view's opening sequence and for list rows, so every
 * page enters with the same rhythm. Under reduced motion Motion drops the rise and keeps the fade.
 */
export function Reveal({ as = 'div', i = 0, children, ...rest }) {
  const Tag = TAGS[as] ?? m.div;
  return (
    <Tag variants={rise} custom={i} initial="hidden" animate="show" {...rest}>
      {children}
    </Tag>
  );
}
