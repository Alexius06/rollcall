import { useCallback, useEffect, useRef, useState } from 'react';
import { buildCheckInUrl, randomToken } from './checkin.js';
import { demoNow, hhmm } from './hooks.js';
import { BACKEND } from './data/backend.js';
import { publishLocalRoomCode } from './sensors.js';

/**
 * Live room data. useRoomFeed simulates a websocket so the UI can be reviewed
 * without a backend. To go live, replace the intervals with:
 *
 *   const ws = new WebSocket(`${WS_URL}/rooms/${eventId}`);
 *   ws.onmessage = (m) => apply(JSON.parse(m.data));
 *
 * and send { type: 'decision', id, decision } back on approve / reject.
 */
export const REASON_COPY = {
  'ble-weak': 'Room beacon is faint. This device may be in the next room.',
  'out-of-bounds': 'Device is outside the geofence.',
  'low-accuracy': 'GPS accuracy is too low to confirm the position.',
  'duplicate-device': 'Another device already checked in with this student ID.',
};

const NAMES = [
  'Adaeze Okonkwo', 'Tunde Bakare', 'Ifeoma Nwosu', 'Emeka Eze', 'Hauwa Abdullahi', 'Chinedu Obi',
  'Blessing Etim', 'Musa Danjuma', 'Folake Adeyemi', 'Ngozi Okafor', 'Ibrahim Sani', 'Osas Igbinedion',
  'Kelechi Anene', 'Zainab Yusuf', 'Tobenna Madu', 'Amaka Nnadi', 'Yusuf Garba', 'Chiamaka Ude',
  'Segun Oladipo', 'Rukayat Lawal', 'Daniel Ekong', 'Mercy Iwu',
];
const DEPTS = ['CSC', 'SEN', 'CSC', 'MTH'];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => Math.round(a + Math.random() * (b - a));
const matric = () => `VUG/${pick(DEPTS)}/${pick([21, 22, 22, 23])}/${String(between(100, 1399)).padStart(4, '0')}`;
const uid = () => `${Date.now().toString(36)}-${Math.floor(Math.random() * 9999)}`;

const SEED_QUEUE = [
  { id: 'q-seed-1', name: 'Daniel Ekong', matric: 'VUG/CSC/22/0688', distance: 41, accuracy: 4.2, rssi: -91, reason: 'ble-weak', at: '09:06', decision: 'pending' },
  { id: 'q-seed-2', name: 'Mercy Iwu', matric: 'VUG/CSC/22/0915', distance: 62, accuracy: 5.8, rssi: -74, reason: 'out-of-bounds', at: '09:11', decision: 'pending' },
  { id: 'q-seed-3', name: 'Uche Okeke', matric: 'VUG/CSC/21/0742', distance: 33, accuracy: 28.4, rssi: -66, reason: 'low-accuracy', at: '09:13', decision: 'pending' },
];

const SEED_SERIES = [2, 3, 5, 4, 6, 8, 7, 9, 6, 5, 7, 4, 3, 5, 6, 4, 2, 3, 4, 2, 3, 2, 3, 2];

function makeFlag(radius) {
  const reason = pick(['ble-weak', 'ble-weak', 'out-of-bounds', 'low-accuracy', 'duplicate-device']);
  const base = { id: `q-${uid()}`, name: pick(NAMES), matric: matric(), at: hhmm(demoNow()), decision: 'pending', reason };
  switch (reason) {
    case 'ble-weak':
      return { ...base, distance: between(30, Math.max(31, radius - 2)), accuracy: between(3, 8), rssi: between(-95, -86) };
    case 'out-of-bounds':
      return { ...base, distance: between(radius + 6, radius + 40), accuracy: between(3, 9), rssi: between(-82, -70) };
    case 'low-accuracy':
      return { ...base, distance: between(20, radius), accuracy: between(22, 40), rssi: between(-72, -60) };
    default:
      return { ...base, distance: between(8, 30), accuracy: between(3, 6), rssi: between(-65, -52) };
  }
}

/**
 * `onArrive(logs)` receives each batch of clean check-ins as attendance records, so the room's
 * headcount is the session's real record count. Flagged ones wait in `queue` until the lecturer decides.
 */
export function useRoomFeed({ running, radius, onArrive, onRetract }) {
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  const retract = useRef(onRetract);
  retract.current = onRetract;
  const [queue, setQueue] = useState(SEED_QUEUE);
  const [ticker, setTicker] = useState([]);
  const [verified, setVerified] = useState(0);
  const [series, setSeries] = useState(SEED_SERIES);
  const [latency, setLatency] = useState(38);
  const bucket = useRef(0);

  useEffect(() => {
    if (!running) return;
    const arrivals = setInterval(() => {
      const r = Math.random();
      const count = r < 0.3 ? 1 : r < 0.8 ? 2 : 3;
      const clean = [];
      const flagged = [];
      for (let i = 0; i < count; i++) {
        if (Math.random() < 0.82) {
          clean.push({ id: `t-${uid()}-${i}`, name: pick(NAMES), matric: matric(), at: hhmm(demoNow()), distance: between(4, Math.max(8, radius - 8)), rssi: between(-68, -50) });
        } else flagged.push(makeFlag(radius));
      }
      bucket.current += count;
      if (clean.length) {
        setVerified((v) => v + clean.length);
        setTicker((t) => [...clean, ...t].slice(0, 6));
        arrive.current?.(clean.map((c) => ({ id: `l-${c.id}`, student: c.name, matric: c.matric, time: c.at, distance: c.distance, rssi: c.rssi, status: 'verified' })));
      }
      if (flagged.length) setQueue((q) => [...flagged, ...q]);
      setLatency(between(31, 64));
    }, 1700);

    const buckets = setInterval(() => {
      setSeries((s) => [...s.slice(1), bucket.current]);
      bucket.current = 0;
    }, 5000);

    return () => {
      clearInterval(arrivals);
      clearInterval(buckets);
    };
  }, [running, radius]);

  /** Approve or reject a flagged check-in. Either way it becomes an attendance record with that status. */
  const latest = useRef(queue);
  latest.current = queue;
  const decide = useCallback((id, decision) => {
    // Write the record outside the state updater: updaters must not touch other components' state.
    const item = latest.current.find((i) => i.id === id);
    if (item && item.decision === 'pending' && decision !== 'pending') {
      arrive.current?.([{ id: `l-${item.id}`, student: item.name, matric: item.matric, time: item.at, distance: item.distance, rssi: item.rssi, status: decision === 'approved' ? 'approved' : 'rejected' }]);
    }
    if (item && item.decision !== 'pending' && decision === 'pending') retract.current?.(`l-${item.id}`);
    setQueue((q) => q.map((i) => (i.id === id ? { ...i, decision } : i)));
  }, []);

  return { queue, ticker, verified, series, latency, decide };
}

/**
 * Rotating QR token. Anyone photographing the screen gets a code that expires.
 * Local mode makes the token here; with Supabase the room-token Edge Function issues it and keeps a hash.
 */
export function useRotatingCode(eventId, active, period = 20) {
  const [token, setToken] = useState(() => randomToken());
  const [remaining, setRemaining] = useState(period);
  const expires = useRef(Date.now() + period * 1000);
  const last = useRef(null);

  useEffect(() => {
    const fresh = () => {
      expires.current = Date.now() + period * 1000;
      setRemaining(period);
      if (BACKEND !== 'supabase') {
        // Stands in for the room-token function: other tabs in this browser can check scans against it.
        const next = randomToken();
        if (active) publishLocalRoomCode(eventId, next, last.current, expires.current);
        last.current = next;
        setToken(next);
        return;
      }
      if (!active) return;
      import('./data/remote.js')
        .then((mod) => mod.roomToken(eventId))
        .then((t) => {
          setToken(t.token);
          expires.current = new Date(t.expiresAt).getTime();
        })
        .catch((err) => console.error('RollCall: could not get a room code', err));
    };
    fresh();
    if (!active) return;
    const id = setInterval(() => {
      const left = (expires.current - Date.now()) / 1000;
      if (left <= 0) fresh();
      else setRemaining(left);
    }, 200);
    return () => clearInterval(id);
  }, [active, period, eventId]);

  return { url: buildCheckInUrl(eventId, token), token, remaining, period };
}
