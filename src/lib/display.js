import { useEffect, useState } from 'react';

/**
 * Is a second display (projector) connected? Uses `screen.isExtended` from the Window Management
 * API (Chrome and Edge 100+), which flips when a projector is plugged in or unplugged. Browsers
 * without it report `supported: false`, and projector mode stays off.
 *
 * Next step: with `window.getScreenDetails()` (asks the user once) the projected view can open
 * full screen on the projector itself while the console stays on the laptop.
 */
export function useExternalDisplay() {
  const supported = typeof window !== 'undefined' && 'isExtended' in window.screen;
  const [extended, setExtended] = useState(() => (supported ? window.screen.isExtended : false));
  const [simulated, setSimulated] = useState(false);

  useEffect(() => {
    if (!supported) return;
    const update = () => setExtended(window.screen.isExtended);
    window.screen.addEventListener?.('change', update);
    const poll = setInterval(update, 2000); // some builds do not fire `change`
    return () => {
      window.screen.removeEventListener?.('change', update);
      clearInterval(poll);
    };
  }, [supported]);

  return { connected: extended || simulated, supported, simulated, setSimulated };
}
