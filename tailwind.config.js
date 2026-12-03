/**
 * Palette notes (warm consumer app, dark)
 * - Ground is a warm plum-black; cards sit one step lighter with soft corners.
 * - Action violet appears only on things you can press and on the selected/active control state.
 *   Live status is amber (signal), part of the status vocabulary.
 * - Verdant = verified, signal (amber) = live or waiting on someone, madder = rejected.
 *   Status always pairs a glyph with a word, never colour alone.
 * - Parchment is the projector paper: projectors wash out dark UIs, so the
 *   projected room inverts to dark ink on a pale lavender sheet.
 * Token names are kept from the previous world so every view picks up the new values.
 */
import { CSS as MOTION } from './src/lib/motion.js';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#141216', // ground
        charcoal: '#1F1B24', // card
        graphite: '#2A2531', // raised / hover
        ash: '#3A3343', // border
        line: '#2B2631', // hairline divider
        bone: '#F3EFF7', // primary ink
        stone: '#B8AEB4', // secondary ink, warm
        dim: '#998E96', // tertiary ink, placeholders, warm
        parchment: '#F4F1FA', // projector sheet
        ink: '#17131D', // projector ink
        action: { DEFAULT: '#6D4DFF', hi: '#8166FF', lo: '#5A3BE6' },
        iris: { 50: '#EEEAFF', 100: '#D9D1FF', 300: '#A897FF', 700: '#3B2C86', 800: '#2B2160', 900: '#211A40' },
        verdant: '#4CC38A',
        signal: '#F0B44C',
        madder: '#F06A5D',
      },
      fontFamily: {
        sans: ['"Geist Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Replica', '"Geist Variable"', 'ui-sans-serif', 'sans-serif'],
      },
      letterSpacing: {
        // Owner pin: Replica Bold at -5px on large display type (56px and up).
        crush: '-5px',
        display: '-0.035em',
      },
      borderRadius: {
        card: '24px',
        field: '16px',
      },
      boxShadow: {
        card: '0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 40px -24px rgba(0,0,0,0.8)',
        lift: '0 12px 28px -14px rgba(0,0,0,0.85)',
      },
      transitionTimingFunction: { motion: MOTION.ease },
      transitionDuration: { press: MOTION.press, state: MOTION.state },
      keyframes: {
        scan: {
          '0%': { transform: 'translateY(0)' },
          '100%': { transform: 'translateY(calc(100% - 2px))' },
        },
        // Motion values come from src/lib/motion.js. `fade` and `tick` are CSS mirrors of the one entrance.
        fade: { from: { opacity: '0', transform: `translateY(${MOTION.travel})` }, to: { opacity: '1', transform: 'none' } },
        tick: { from: { opacity: '0.35', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        // The two pulses (values in motion.js PULSE): grow a little, fade out, then rest before the next.
        beacon: {
          '0%': { transform: 'scale(1)', opacity: String(MOTION.pulse.live.opacity) },
          '70%, 100%': { transform: `scale(${MOTION.pulse.live.scale})`, opacity: '0' },
        },
        halo: {
          '0%': { transform: 'scale(1)', opacity: String(MOTION.pulse.halo.opacity) },
          '75%, 100%': { transform: `scale(${MOTION.pulse.halo.scale})`, opacity: '0' },
        },
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
        drift: {
          '0%': { transform: 'translate(0,0) rotate(-1.5deg)' },
          '50%': { transform: 'translate(7px,-5px) rotate(1.2deg)' },
          '100%': { transform: 'translate(-4px,4px) rotate(-1.5deg)' },
        },
        blob: {
          '0%': { transform: 'translate(0,0) scale(1)' },
          '100%': { transform: 'translate(40px,-30px) scale(1.15)' },
        },
        spinSlow: { to: { transform: 'rotate(360deg)' } },
      },
      animation: {
        scan: 'scan 2.2s cubic-bezier(.45,0,.55,1) infinite alternate',
        fade: `fade ${MOTION.enter} ${MOTION.ease} both`,
        tick: `tick ${MOTION.enter} ${MOTION.ease} both`,
        beacon: `beacon ${MOTION.pulse.live.duration}s ${MOTION.ease} infinite`,
        halo: `halo ${MOTION.pulse.halo.duration}s ${MOTION.ease} infinite`,
        pulseSoft: 'pulseSoft 1.1s ease-in-out infinite',
        drift: 'drift 4.5s ease-in-out infinite alternate',
        blob: 'blob 9s ease-in-out infinite alternate',
        spinSlow: 'spinSlow 2.4s linear infinite',
      },
    },
  },
  plugins: [],
};
