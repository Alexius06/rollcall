import { useEffect, useState } from 'react';

/**
 * Veritas student addresses come in two forms. Both carry the matric number.
 * - Portal: vug/sen/22/7311@nas.veritas.edu.ng. Every student has one; the part before
 *   veritas.edu.ng is their faculty (nas = Natural and Applied Sciences). It receives no mail.
 * - Inbox:  vugsen227311@veritas.edu.ng. Only some students have one, but it receives mail.
 */
export const PORTAL_REGEX = /^vug\/([a-z]{3})\/([0-9]{2})\/([0-9]{3,5})@(?:([a-z]+)\.)?veritas\.edu\.ng$/;
export const INBOX_REGEX = /^vug([a-z]{3})([0-9]{2})([0-9]{3,5})@veritas\.edu\.ng$/;

export const normalizeEmail = (raw) => raw.trim().toLowerCase();

/** { kind: 'portal' | 'inbox', matric: 'VUG/SEN/22/7311', faculty, address, mailable } or null. */
export function readStudentAddress(raw) {
  const address = normalizeEmail(raw);
  const portal = address.match(PORTAL_REGEX);
  if (portal) {
    const [, dept, year, num, faculty = null] = portal;
    return { kind: 'portal', matric: `VUG/${dept}/${year}/${num}`.toUpperCase(), faculty, address, mailable: false };
  }
  const inbox = address.match(INBOX_REGEX);
  if (inbox) {
    const [, dept, year, num] = inbox;
    return { kind: 'inbox', matric: `VUG/${dept}/${year}/${num}`.toUpperCase(), faculty: null, address, mailable: true };
  }
  return null;
}

/** Returns { ok, message, parts: { prefix, domain }, student } for a raw input string. */
export function diagnoseEmail(raw) {
  const value = normalizeEmail(raw);
  const student = readStudentAddress(value);
  const prefix = value.startsWith('vug');
  const domain = /veritas\.edu\.ng$/.test(value);
  const parts = { prefix, domain };

  if (student) return { ok: true, parts, student, message: `Matric number ${student.matric}.` };
  if (!value.includes('@')) return { ok: false, parts, message: 'Add the rest of the address, for example …@nas.veritas.edu.ng' };
  if (!domain) return { ok: false, parts, message: 'Use your Veritas address, ending in veritas.edu.ng.' };
  if (!prefix) return { ok: false, parts, message: 'Student addresses start with vug, for example vug/sen/22/7311@nas.veritas.edu.ng.' };
  return { ok: false, parts, message: 'That doesn’t match a student address. Check the matric number part.' };
}

/** Debounced live validation: idle -> validating -> valid | error. */
export function useEmailValidation(raw, delay = 420) {
  const [state, setState] = useState({ status: 'idle', message: '' });

  useEffect(() => {
    if (!raw.trim()) {
      setState({ status: 'idle', message: '' });
      return;
    }
    setState({ status: 'validating', message: 'Checking format…' });
    const t = setTimeout(() => {
      const d = diagnoseEmail(raw);
      setState({ status: d.ok ? 'valid' : 'error', message: d.message });
    }, delay);
    return () => clearTimeout(t);
  }, [raw, delay]);

  return state;
}
