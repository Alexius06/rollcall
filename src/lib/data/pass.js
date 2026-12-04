/**
 * The student pass: one matric number, one contact email, one phone.
 *
 * - The first sign-in for a matric claims it with that contact email and this phone.
 * - A phone holds one student. Signing someone else in on your phone is refused, so lending your
 *   account means losing your own phone's use of the app.
 * - A contact email belongs to one matric. Someone typing a classmate's address with their own email
 *   is refused, and the real student sees their matric is taken the first time they sign in.
 * - A new phone (lost, replaced, or site data cleared) moves the pass, at most once every 7 days.
 *
 * The same rules run on the server in claim_pass() (supabase/migrations/0005_student_pass.sql).
 */
export const MOVE_EVERY_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

/** "adaeze.o@gmail.com" -> "ad•••@gmail.com" */

/**
 * What signing in on this phone would do.
 * new | ok | other-phone (canMoveAt: ms, 0 = now) | phone-taken | matric-taken | contact-taken
 */
export function passCheck(passes = [], { matric, contact, device }, now = Date.now()) {
  const mine = passes.find((p) => p.matric === matric);
  if (mine && mine.contact !== contact) return { kind: 'matric-taken' };
  if (!mine && passes.some((p) => p.contact === contact)) return { kind: 'contact-taken' };
  const phone = passes.find((p) => p.device === device);
  if (phone && phone.matric !== matric) return { kind: 'phone-taken' };
  if (!mine) return { kind: 'new' };
  if (mine.device === device) return { kind: 'ok' };
  const canMoveAt = mine.movedAt ? mine.movedAt + MOVE_EVERY_DAYS * DAY : 0;
  return { kind: 'other-phone', canMoveAt: canMoveAt > now ? canMoveAt : 0 };
}

/** The sentence a student reads for each refusal. */
export function passMessage(r) {
  switch (r.kind) {
    case 'matric-taken':
      return 'This matric number is already set up with a different email. Sign in with the email you used the first time.';
    // One sentence for both, so the screen never says whether an address is a staff account or another student's.
    case 'contact-taken':
    case 'staff':
      return 'That email can’t hold a student pass. Use a personal email that only you read.';
    case 'phone-taken':
      return 'This phone already holds another student’s pass. One phone, one student: sign in on your own phone.';
    case 'bad-address':
      return 'That isn’t a Veritas student address.';
    default:
      return 'Couldn’t sign you in. Try again.';
  }
}
