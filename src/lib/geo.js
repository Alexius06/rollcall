import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Real GPS through navigator.geolocation. Needs a secure page (https or localhost) and the
 * person's permission. Phones settle over a few seconds, so both hooks keep the best fix seen.
 */

/** A fix this good locks at once; otherwise the best fix after LOCK_WAIT_MS is used. */
export const GOOD_ACCURACY = 15;
const LOCK_WAIT_MS = 12000;
const round1 = (n) => Math.round(n * 10) / 10;
const WATCH = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };

export const gpsSupported = () => typeof navigator !== 'undefined' && 'geolocation' in navigator;

/** The sentence for a geolocation error. */
export function gpsProblem(err) {
  if (!gpsSupported()) return 'This browser can’t read your location.';
  if (!window.isSecureContext) return 'Location only works on a secure (https) page.';
  if (err?.code === 1) return 'Location is blocked. Allow it for this site in your browser settings, then try again.';
  if (err?.code === 3) return 'No GPS fix yet. Move near a window or outside the corridor and try again.';
  return 'Couldn’t read your location. Turn on location services and try again.';
}

const fixOf = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: round1(p.coords.accuracy), at: p.timestamp });

/**
 * Lecturer: "Capture current room location". Watches until the fix is good or LOCK_WAIT_MS passes,
 * then locks on the best one. status: idle | acquiring | locked | error.
 */
export function useGpsLock() {
  const [status, setStatus] = useState('idle');
  const [accuracy, setAccuracy] = useState(null);
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState('');
  const watch = useRef(null);
  const timer = useRef(null);
  const best = useRef(null);

  const stop = () => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    clearTimeout(timer.current);
    watch.current = null;
  };

  const lock = useCallback(() => {
    stop();
    if (!best.current) return;
    setStatus('locked');
  }, []);

  const capture = useCallback(() => {
    stop();
    best.current = null;
    setError('');
    if (!gpsSupported() || !window.isSecureContext) {
      setStatus('error');
      setError(gpsProblem());
      return;
    }
    setStatus('acquiring');
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const fix = fixOf(p);
        if (!best.current || fix.accuracy <= best.current.accuracy) best.current = fix;
        setCoords({ lat: best.current.lat, lng: best.current.lng });
        setAccuracy(best.current.accuracy);
        if (fix.accuracy <= GOOD_ACCURACY) lock();
      },
      (err) => {
        stop();
        if (best.current) return setStatus('locked');
        setStatus('error');
        setError(gpsProblem(err));
      },
      WATCH,
    );
    timer.current = setTimeout(() => {
      if (best.current) lock();
    }, LOCK_WAIT_MS);
  }, [lock]);

  const reset = useCallback(() => {
    stop();
    best.current = null;
    setStatus('idle');
    setAccuracy(null);
    setCoords(null);
    setError('');
  }, []);

  useEffect(() => () => stop(), []);

  return { status, accuracy, coords, error, capture, reset };
}

/**
 * Student: keeps a live fix while the check-in screen is open.
 * status: off | searching | locked (accuracy within GOOD_ACCURACY*2) | weak | error.
 */
export function useLiveGps(active) {
  const [state, setState] = useState({ status: 'off', fix: null, error: '' });

  useEffect(() => {
    if (!active) return undefined;
    if (!gpsSupported() || !window.isSecureContext) {
      setState({ status: 'error', fix: null, error: gpsProblem() });
      return undefined;
    }
    setState((s) => ({ ...s, status: s.fix ? s.status : 'searching', error: '' }));
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const fix = fixOf(p);
        setState({ status: fix.accuracy <= GOOD_ACCURACY * 2 ? 'locked' : 'weak', fix, error: '' });
      },
      (err) => setState((s) => (s.fix && err.code === 3 ? s : { status: 'error', fix: s.fix, error: gpsProblem(err) })),
      WATCH,
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [active]);

  return state;
}

/** Great-circle distance in metres (same formula as the check-in Edge Function). */
export function metresBetween(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function formatCoord(value, axis) {
  const dir = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${Math.abs(value).toFixed(5)}° ${dir}`;
}
