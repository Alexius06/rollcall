import { BACKEND } from './data/backend.js';
import { metresBetween } from './geo.js';
import { demoNow, hhmm } from './hooks.js';

/**
 * Check-in: the scanned room code plus a real GPS fix.
 *
 * Supabase mode sends both to the `check-in` Edge Function, which decides and writes the record.
 * Local mode applies the same rules here against the code the live room published in this browser
 * (see publishLocalRoomCode), so a lecturer tab and a student tab can run a real check-in together.
 *
 * Result: { kind: 'verified' | 'review' | 'outside' | 'refused', distance, limit, accuracy, time, message }
 */
export const MAX_ACCURACY = 30; // metres; a worse fix goes to the lecturer's review queue (as on the server)

const roomKey = (eventId) => `rollcall:room-code:${eventId}`;

/** Local mode only: the live room shares its current and previous code with other tabs. */
export function publishLocalRoomCode(eventId, token, prev, expiresAt) {
  try {
    localStorage.setItem(roomKey(eventId), JSON.stringify({ token, prev, expiresAt }));
  } catch {
    /* storage blocked: local check-ins will be refused, which is the safe side */
  }
}

/** Local mode, development only: the code on the room screen right now (for the demo buttons). */
export function peekLocalRoomCode(eventId) {
  try {
    return JSON.parse(localStorage.getItem(roomKey(eventId)))?.token ?? null;
  } catch {
    return null;
  }
}

export async function submitCheckIn({ event, token, fix }) {
  const time = hhmm(demoNow());
  const limit = event.radius ?? 50;
  if (!fix) return { kind: 'refused', message: 'Waiting for your location. Turn on location and try again.' };

  if (BACKEND === 'supabase') {
    const { checkIn } = await import('./data/remote.js');
    const data = await checkIn({ eventId: event.id, token, lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy });
    if (data.ok) return { kind: 'verified', distance: data.distance ?? 0, limit: data.limit ?? limit, accuracy: fix.accuracy, time, already: data.already };
    if (data.flagged) return { kind: 'review', reason: data.reason, distance: data.distance, limit: data.limit ?? limit, accuracy: fix.accuracy, time };
    if (data.distance != null) return { kind: 'outside', distance: data.distance, limit: data.limit ?? limit, accuracy: fix.accuracy, time };
    return { kind: 'refused', message: data.error ?? 'Check-in refused. Try again.' };
  }

  // Local mode: the same checks the Edge Function makes.
  await new Promise((r) => setTimeout(r, 500));
  let room = null;
  try {
    room = JSON.parse(localStorage.getItem(roomKey(event.id)));
  } catch {
    /* none */
  }
  const fresh = room && room.expiresAt > Date.now() - 5000;
  if (!fresh || (token !== room.token && token !== room.prev)) return { kind: 'refused', message: 'That code has expired. Scan the screen again.' };
  if (event.lat == null || event.lng == null) return { kind: 'refused', message: 'Your lecturer hasn’t pinned the room location yet. Ask them to pin it in the live room.' };

  const distance = metresBetween(fix, { lat: event.lat, lng: event.lng });
  const base = { distance, limit, accuracy: fix.accuracy, time };
  if (fix.accuracy > MAX_ACCURACY) return { ...base, kind: 'review', reason: 'low-accuracy' };
  if (distance > limit * 1.5) return { ...base, kind: 'outside' };
  if (distance > limit) return { ...base, kind: 'review', reason: 'out-of-bounds' };
  return { ...base, kind: 'verified' };
}
