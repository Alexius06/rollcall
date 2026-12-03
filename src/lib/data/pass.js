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
export const maskEmail = (e) => e.replace(/^(.{1,2}).*(@.*)$/, '$1•••$2');

/**
 * What signing in on this phone would do.
 * new | ok | other-phone (canMoveAt: ms, 0 = now) | phone-taken | matric-taken (hint) | contact-taken
 */
export function passCheck(passes = [], { matric, contact, device }, now = Date.now()) {
  const mine = passes.find((p) => p.matric === matric);
  if (mine && mine.contact !== contact) return { kind: 'matric-taken', hint: maskEmail(mine.contact) };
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
      return `This matric number is already set up with ${r.hint}. Use that email. If it isn’t yours, someone has used your address: report it to ICT.`;
    case 'contact-taken':
      return 'That contact email already belongs to another student. Use an email only you read.';
    case 'phone-taken':
      return 'This phone already holds another student’s pass. One phone, one student: sign in on your own phone.';
    case 'bad-address':
      return 'That isn’t a Veritas student address.';
    case 'staff':
      return 'This email belongs to a staff account. Use a personal email for your student pass.';
    default:
      return 'Couldn’t sign you in. Try again.';
  }
}
