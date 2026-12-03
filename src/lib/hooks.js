import { useEffect, useState } from 'react';

/**
 * Demo clock. The fixtures describe Monday 13 October 2026, so the prototype runs on that day,
 * starting at 09:04 and advancing in real time. Replace with `new Date()` once data is live.
 */
const DEMO_START = new Date(2026, 9, 13, 9, 4, 0).getTime();
const LOADED_AT = Date.now();
export const demoNow = () => new Date(DEMO_START + (Date.now() - LOADED_AT));
export const demoDate = () => {
  const d = demoNow();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function useClock() {
  const [now, setNow] = useState(() => demoNow());
  useEffect(() => {
    const id = setInterval(() => setNow(demoNow()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
