/**
 * This phone's key: a random value made on first use and kept in localStorage. A student's pass is
 * tied to it on sign-in (one phone per student, one student per phone). The server only ever stores
 * its SHA-256 hash.
 *
 * Clearing site data makes a new key, which counts as a new phone: the student then moves their pass
 * here, and moves are limited (see src/lib/data/pass.js), so wiping storage can't be used to swap
 * accounts back and forth.
 */
const KEY = 'rollcall:device';

function fresh() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // randomUUID needs a secure context; a phone on the dev server's LAN address doesn't have one.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function deviceId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = fresh();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Storage blocked (some private modes): a key for this page load only, so the pass can't stick.
    return (deviceId.temp ??= fresh());
  }
}

/** Development only: act as a different phone in this browser. */
export function forgetDevice() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export async function deviceHash(id = deviceId()) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
