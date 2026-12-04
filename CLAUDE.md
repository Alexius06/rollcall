# RollCall

University event attendance system. Front end only so far: every backend piece is simulated.

## Hard constraints
- Pure React with standard JSX. No TypeScript, no Next.js, no routing library.
- Navigation is one `view` state in `src/App.jsx`, gated by the signed-in role (`ACCESS`): student -> auth + attendee; host -> auth + host console + live room; ict -> auth + oversight (removals, co-lecturer requests, courses, staff). No page switcher; each role only reaches its own pages.
- Tailwind CSS 3 for styling, Lucide for icons, Vite as the build tool.

## Design rules
- World: warm consumer app, dark. Warm plum-black ground, soft cards (24px corners, hairline borders), plain-language labels. Never slate or zinc, never neon. Full system in DESIGN.md; direction contract in `.impeccable/surfaces/src-app-jsx.md`.
- One action colour: violet (`action`) only on things you can press and on the active/live state. Hero cards use their course's light field (`courseField()` in `src/lib/courses.js`): one hue per department prefix (SEN violet, CSC teal, PCH orchid, MTH cobalt, GST copper, BCH moss; unknown prefixes hash onto spare hues). The auth panel keeps `.violet-field`.
- Status = round glyph + word (`components/ui/StatusMark.jsx`), never colour alone; `pill` only on hero cards and headers. Verdant = verified, signal (amber) = live or waiting, madder = rejected.
- Type: Replica Bold (licensed, `src/assets/fonts/`, Bold only) for display; `tracking-crush` (-5px, owner pin) on display type 56px and up, `tracking-display` below that. Geist for UI and body. Tokens live in `tailwind.config.js`.
- Projector mode (`P` key in the live room) inverts to dark ink on a pale lavender sheet for legibility.
- Attendee view is mobile-first (greeting, hero session card, the check-in ring, thumb-zone tab bar; 430px frame on desktop). The ring's centre becomes the camera lens while scanning.
- Course codes: stored as `^[A-Z]{3}[0-9]{3}$` (CSC412, no space) for tables, keys and backend logic; every label people read shows `displayCode()` ("CSC 412"), including CSV/Excel/PDF exports (JSON keeps CSC412). `normalizeCourseCode()` strips spaces, upper-cases and keeps the first three-letters-three-digits run ("rftbch76890" -> BCH768; "9ihj76" -> none). Codes are unique in the catalogue.
- Hosts only receive their own courses, sessions and records, and can create at most as many sessions per week as the course has timetable slots (`weekAllowance()`, resets Monday, no carry-over). Within that allowance they may move a class to any remaining day, time, length or room this week; the timetable only supplies defaults. Moves are marked "Moved from Tue 09:00"; overlaps with the lecturer's own sessions are blocked, room clashes with other timetabled classes only warn. ICT/QA owns the staff directory, can correct the catalogue and lecturer lists, and decides record removals; hosts can only ask for a removal.
- Class excuses: students send them from the attendee hero card; they live in the shared store (`excuses`) and go only to that session's lecturer, who settles them in the live room (Excuse requests card) or the console's Excuses tab. Approved = excused (the matching log turns `excused`, counts as attended); decisions show in the student's History and can be moved back to pending. Built for volume (`src/views/ExcuseReview.jsx`): pending requests are grouped by reason (3+ of one reason within 15 min is flagged as a surge), rows stay one line until opened, any set can be selected and decided together, bulk actions show an Undo, rows show each student's running excuse count (3rd+ in amber), and each lecturer can switch on auto-approve rules (`EXCUSE_RULES`: official university duty; leaving in the last 15 minutes) that settle new requests on arrival, with an offer to apply them to what is waiting.
- The check-in disc, its halos and satisfied arcs (GPS, room code) wear the current course's light field and hue (`courseField`, `courseAccent`), matching the class card.
- Motion: Motion (`motion/react`, `m` components under `LazyMotion` in App.jsx, features code-split in `src/lib/motionFeatures.js`) for springs, sheets, drawers, presses, view transitions and staggered reveals (`components/ui/Reveal.jsx`); CSS for hover/colour/press on `.btn` and the two pulses. No GSAP. One spring, one ease, one 70 ms stagger, all in `src/lib/motion.js`; transform, opacity and the entrance focus-in blur only. The owner wants it unhurried; the only loops are the two slow pulses (Live glyph, Check in halo). See DESIGN.md Motion.
- No focus rings anywhere (owner decision): no `:focus-visible` outline, no `focus:ring-*`. Inputs still change border colour on focus.
- Projector mode only turns on while a second display is connected (`src/lib/display.js`, `screen.isExtended`).
- Student sign-in: a university address that carries the matric number, either the portal form `vug/sen/22/7311@nas.veritas.edu.ng` (every student; subdomain = faculty; receives no mail) or the inbox form `vugsen227311@veritas.edu.ng` (only some students). Portal users add a contact email for codes and notices. The pass ties matric + contact email + phone (`src/lib/data/pass.js`, server `claim_pass()` in 0005): first claim locks the matric, one matric per contact email, one student per phone, moving to a new phone at most once every 7 days. No ICT step. A first sign-in asks for the student's full name (first name and surname; `nameProblem()` in `src/lib/data/auth.js`); it is saved with the pass locally and on `students.name` in Supabase. A registry import should later override self-typed names. The phone key is `src/lib/device.js` (localStorage; only its hash goes to the server).

## Data and backend
- One store of shared records (`src/lib/data/`): every change is an action through `reducer.js`; `store.js` runs it. Never keep a second copy of records in a view.
- Local mode (no env keys): records persist in localStorage and sync across tabs; `seed.js` is first-run data. Supabase mode (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` in `.env.local`): `remote.js` loads RLS-scoped rows and sends each action to a table write or SQL function. Keep `reducer.js` and `supabase/migrations` rules in step.
- One attendance record per student per session, read by both student History and the lecturer. Headcounts are counted from records, never stored.
- Students never write attendance: the `check-in` Edge Function does (plain JS, `supabase/functions`). Room codes come from `room-token`; only hashes are stored.
- Lecturers add their own courses with weekly slots and edit slots; an existing code becomes a co-lecturer request the course's lecturers or ICT decide. Co-lecturers leave; only a sole lecturer (or ICT) deletes. ICT owns the staff directory (who can sign in, as what).
- Enrolment (`enrolments`, `src/lib/enrolment.js`, migration 0007): one row per student per course, source `form` (the student's course form) < `lecturer` < `registry` (ICT import). Codes need not be in the catalogue yet; they match when the course is added. The attendee only sees their courses' classes once they have any. A closed session of an enrolled course with no record is "Missed" in History (an approved excuse makes it Excused); lecturers' exports add "Absent" rows. Nothing about absence is stored. Every ended class of a course counts, including ones before the student added their form (owner decision, Dec 2026).
- Course form (`src/views/CourseForm.jsx`): opens on a student's first visit with no courses. Read on the phone (pdf.js for portal PDFs, tesseract.js OCR for photos or scanned PDFs, both lazy-loaded); file type is checked by its first bytes; the form's matric must match the student's; only confirmed codes are sent (`set_my_courses()`), never the file.
- ICT Import tab (`src/views/ImportPanel.jsx`, `src/lib/csv.js`): CSV of courses + lecturer emails (`import_catalogue()`: adds missing staff as lecturers, adds courses, links lecturers, removes nothing) and of registrations (`import_enrolments()`). Previewed before saving. Staff directory has search + department filter; departments come from `src/lib/departments.js` plus any already used, with "Another department…".
- Lecturers manage each course's list from Courses > Students (paste matric numbers, remove wrong entries).
- Security rules (0006): staff rows link to an auth user only after the email is confirmed; no account may arrive already confirmed without an invite (0008; staff are invited, students use codes); a closed session can't be reopened and a session with records can only be deleted by ICT; student names are letters only (tone marks allowed) on the server too; one open review flag per student per session, three tries in all; CSV export cells starting with = + - @ are prefixed with ' (formula injection).
- Setup: SUPABASE.md.

## Check-in (real)
- Student: the ring's centre is the live back camera (`src/lib/qr.js`: BarcodeDetector, else jsQR); GPS from `useLiveGps` (`src/lib/geo.js`). `submitCheckIn` (`src/lib/sensors.js`) posts code + fix to the `check-in` Edge Function, or in local mode checks the code the live room published in this browser. Fallback: "Type the code instead" (8 characters shown under the QR; rotates too; GPS still decides). Ring arcs: left GPS, right room code.
- Lecturer: sessions need a pinned room point (`event/pin`): the live room's "Pin the room location" card, or the capture in New session. Without it the server refuses check-ins.
- Rules (same in both modes): fix worse than ±30 m or 1-1.5x the radius -> lecturer review; beyond 1.5x -> refused.
- Session words: `sessionPhase()` -> Ongoing, Paused, Starting soon (30 min before start), Upcoming, Ended.

## Still simulated
1. `src/lib/roomFeed.js` `useRoomFeed`: simulated arrivals and flags (local mode only; off with Supabase)
2. `src/lib/hooks.js` demo clock: local mode only (13 Oct 2026 09:04); real time with Supabase
BLE was dropped from check-in (no Web Bluetooth on iOS Safari); the phone-bound pass replaces it as the third check.

## Figma workflow (planned)
Use the Figma MCP server (remote): capture each view and state via code to canvas, clean up variables, Auto Layout and components in Figma, then reconcile code with the revised frames. Keep behaviour unchanged when applying design tweaks.

## Commands
- `npm install`, `npm run dev`, `npm run build`
