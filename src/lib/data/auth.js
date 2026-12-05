import { BACKEND } from './backend.js';
import { DEMO_STAFF_PASSWORD, ATTENDEE } from '../mock.js';

/**
 * Sign-in for both backends.
 *
 * Local: staff are checked against the store's staff list and a demo password (never shipped with
 * Supabase on). Students are taken on trust except for the pass rules (src/lib/data/pass.js). Demo only.
 * Supabase: staff use email + password. Students type their university address (it carries the matric
 * number) and a contact email; a 6-digit code goes to the contact email, then claim_pass() ties the
 * matric, that email and this phone together on the server.
 * The role always comes from the server's `staff` table, never from the browser.
 */

/** The university domain, suggested in placeholders. Staff may use any address ICT lists in the directory. */
export const STAFF_DOMAIN = '@veritas.edu.ng';
export const isEmail = (s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);

/**
 * A student user from their university address and contact email. The name comes from the records we
 * already hold, else the matric number stands in.
 */
export function studentFromAddress(student, contact, logs = [], name = null) {
  const { matric, address } = student;
  const known = name || (logs.find((l) => l.matric === matric)?.student ?? (matric === ATTENDEE.matric ? ATTENDEE.name : null));
  return { id: matric, matric, name: known ?? matric, first: known ? known.split(' ')[0] : null, address, email: contact };
}

export async function signInStaff(email, password, staff) {
  const address = email.trim().toLowerCase();
  if (!isEmail(address)) throw new Error('Type the email address ICT registered for you.');
  if (BACKEND === 'supabase') {
    const { staffSignIn } = await import('./remote.js');
    return staffSignIn(address, password);
  }
  await new Promise((r) => setTimeout(r, 500));
  const person = staff.find((s) => s.email === address);
  if (!person) throw new Error('This address is not in the staff directory. Ask ICT to add you.');
  if (!person.active) throw new Error('This account is switched off. Ask ICT to turn it back on.');
  if (!DEMO_STAFF_PASSWORD) throw new Error('Demo staff sign-in is off. Set VITE_DEMO_STAFF_PASSWORD in .env.local.');
  if (password !== DEMO_STAFF_PASSWORD) throw new Error('Email or password is wrong.');
  return person;
}

/** Supabase only: email a one-time code to the student. */
export async function sendStudentCode(email) {
  const { studentSendCode } = await import('./remote.js');
  return studentSendCode(email.trim().toLowerCase());
}

/** Supabase only: check the code. Signs the contact email in; claimStudentPass() then makes it a student. */
export async function verifyStudentCode(email, code) {
  const { studentVerifyCode } = await import('./remote.js');
  return studentVerifyCode(email.trim().toLowerCase(), code.trim());
}

/** "  ada   obi " -> "Ada Obi". Two names or more, letters with spaces, hyphens, apostrophes or dots. */
export const tidyName = (raw) => raw.trim().replace(/\s+/g, ' ');
export const nameProblem = (raw) => {
  const n = tidyName(raw);
  if (!n) return 'Type your name.';
  if (n.split(' ').length < 2) return 'Type your first name and surname.';
  if (n.length > 60) return 'That’s too long. Use the name on your class list.';
  if (!/^\p{L}[\p{L}\p{M}' .-]*$/u.test(n)) return 'Use letters only (hyphens and apostrophes are fine).';
  return '';
};

/** Supabase only: save the student's name on their row (students may change only their name). */
export async function setStudentName(matric, name) {
  const { studentSetName } = await import('./remote.js');
  return studentSetName(matric, tidyName(name));
}

/** Supabase only: tie the matric, the signed-in contact email and this phone. Returns { kind, user? }. */
export async function claimStudentPass(address, move = false) {
  const { studentClaim } = await import('./remote.js');
  return studentClaim(address, move);
}

/** Supabase only: send a code to the email this student address's pass uses, without saying what it is. */
export async function remindStudentContact(address) {
  const { studentRemind } = await import('./remote.js');
  return studentRemind(address.trim().toLowerCase());
}

export async function staffResetPassword(email) {
  if (BACKEND !== 'supabase') throw new Error('Password reset needs the live server. In this demo every staff password is the demo one.');
  const { staffSendReset } = await import('./remote.js');
  return staffSendReset(email.trim().toLowerCase());
}

export function signOutEverywhere() {
  if (BACKEND === 'supabase') import('./remote.js').then((m) => m.signOut()).catch(() => {});
}
