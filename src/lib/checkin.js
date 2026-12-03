/**
 * Check-in payloads. The host room renders buildCheckInUrl() as a QR code and
 * rotates the token; the attendee scanner calls parseCheckInUrl() on whatever
 * it decodes. Validate tokens on your server, never in the client.
 */
export const CHECKIN_ORIGIN = 'https://attend.example.edu.ng';

export function buildCheckInUrl(eventId, token) {
  return `${CHECKIN_ORIGIN}/c/${encodeURIComponent(eventId)}?t=${token}`;
}

export function parseCheckInUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.origin !== CHECKIN_ORIGIN) return null;
    const match = url.pathname.match(/^\/c\/([^/]+)$/);
    const token = url.searchParams.get('t');
    if (!match || !token) return null;
    return { eventId: decodeURIComponent(match[1]), token };
  } catch {
    return null;
  }
}

export function randomToken(length = 8) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
