/**
 * RollCall motion language. Every animated value in the app comes from here:
 * Motion (Framer Motion) imports the JS values, Tailwind imports the CSS ones (tailwind.config.js).
 *
 * One spring, one easing curve, one stagger. Transform and opacity only. Short travel.
 * Keep this file free of React imports: tailwind.config.js loads it in Node.
 */

/** The one easing curve: an unhurried start and a long, soft landing. Entrances use it; exits use it shorter. */
export const EASE = [0.22, 1, 0.36, 1];

/** The one spring: a touch of overshoot (damping ratio ~0.81) and a calm settle (~0.5s). Sheets, presses, the check-in disc, sliders. */
export const SPRING = { type: 'spring', stiffness: 260, damping: 26, mass: 1 };

/** Seconds. Exit is always quicker than entrance. */
export const DURATION = {
  press: 0.18, // CSS press and hover colour
  state: 0.32, // routine state change
  enter: 0.6, // content arriving
  exit: 0.3, // anything leaving
};

/** The one stagger: 70ms between siblings, capped so a long list never makes anyone wait. */
export const STAGGER = 0.07;
export const STAGGER_CAP = 8;

/** Travel distance for arriving content (px). */
export const TRAVEL = 16;

/**
 * Focus-in that supports every fade: content arrives slightly soft and sharpens as it lands.
 * It is not movement, so it stays when reduced motion is on (where the rise is dropped).
 */
export const FOCUS_BLUR = 6;

/**
 * The two pulses, slow and quiet: the "Live" glyph's ring and the halo behind the Check in disc.
 * They only run while that state is true and stop entirely under reduced motion.
 */
export const PULSE = {
  live: { duration: 2.8, scale: 1.9, opacity: 0.5 }, // a 10px dot's ring, so 1.9x is a few pixels
  halo: { duration: 3.6, scale: 1.08, opacity: 0.32 },
};

/** Press feedback scale. */
export const PRESS_SCALE = 0.97;

/** Bottom sheets close when dragged this far (px) or flicked this fast (px/s). */
export const SHEET_DISMISS = { offset: 120, velocity: 520 };

/** CSS mirrors for Tailwind (`ease-motion`, `duration-press`, `duration-state`, `animate-rise`, `animate-tick`). */
export const CSS = {
  ease: `cubic-bezier(${EASE.join(', ')})`,
  press: `${DURATION.press * 1000}ms`,
  state: `${DURATION.state * 1000}ms`,
  enter: `${DURATION.enter * 1000}ms`,
  travel: `${TRAVEL}px`,
  pulse: PULSE,
};

/* ------------------------------------------------------------------ */
/* Shared variants                                                     */
/* ------------------------------------------------------------------ */

/** Arrive: fade and rise TRAVEL px. `custom` is the sibling index; delay = min(i, cap) x STAGGER. */
export const rise = {
  hidden: { opacity: 0, y: TRAVEL, filter: `blur(${FOCUS_BLUR}px)` },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: DURATION.enter, ease: EASE, delay: Math.min(i, STAGGER_CAP) * STAGGER },
    // Drop the filter once settled: a lingering filter would trap fixed-position children.
    transitionEnd: { filter: 'none' },
  }),
  exit: { opacity: 0, filter: `blur(${FOCUS_BLUR / 2}px)`, transition: { duration: DURATION.exit, ease: EASE } },
};

/** View change: the outgoing view eases back and fades; the incoming one settles forward from 98.5%, then its content rises in sequence. */
export const view = {
  hidden: { opacity: 0, scale: 0.985 },
  show: { opacity: 1, scale: 1, transition: { duration: DURATION.enter, ease: EASE } },
  exit: { opacity: 0, scale: 0.995, transition: { duration: DURATION.exit, ease: EASE } },
};
