# RollCall system audit

> **Update, 1 Dec 2026 (step 1 done in local mode, Supabase written but not yet connected):**
> - One shared store: a student's check-in is now the same record the lecturer, live room, exports and the student's History read.
> - Headcounts are counted from records. Records survive a refresh and sync across tabs.
> - The live room's open, pause and end now reach students and the console. Review-queue decisions write records.
> - Lecturers add their own courses with weekly slots, edit slots, ask to join an existing course as co-lecturer, approve requests, and leave shared courses. Only a sole lecturer (or ICT) can delete.
> - ICT gains a staff directory (add, switch off) and the co-lecturer queue.
> - Supabase schema, RLS, SQL actions, audit log, and the `check-in` and `room-token` Edge Functions are in `supabase/` (see SUPABASE.md). The student email-code sign-in and staff password reset are wired for Supabase mode.
> - Still to do: connect a real project, then step 3 (camera, GPS).

Audited 1 Dec 2026 against the code in `src/`. Nothing here is committed.

Legend for "Works?":
- **Yes**: the feature does what it says inside this browser tab.
- **Sim**: it looks and behaves right, but the data is invented by a timer or fixture.
- **Part**: some of it works, with a gap that is noted.
- **No**: shown on screen, but nothing happens.

Every "Yes" holds only until the page is refreshed. There is no backend and no storage, so a refresh resets all data to the fixtures.

---

## 1. What is built, what it is for, and whether it works

### Sign-in (`AuthGateway.jsx`)

| Built on screen | Intended function | Works? | Notes |
|---|---|---|---|
| Student / Staff switch | Pick the sign-in path | Yes | |
| Student email field with live `vug/…@veritas.edu.ng` checks | Only students with university addresses get in | Part | The format check works. Any address that passes signs you in as the one demo student (Adaeze), whatever you typed. No code is sent and nothing proves you own the address. |
| Staff email + password | Lecturers and ICT sign in; the role decides which pages open | Sim | Checks against the fixed demo staff list and one shared demo password. That password is inside the shipped JavaScript. |
| "Forgot password" | Reset a staff password | No | The button does nothing. |
| Statement panel (desktop) | Explains the three checks | Yes | Marketing copy only. |

### Student app (`AttendeePortal.jsx`)

| Built on screen | Intended function | Works? | Notes |
|---|---|---|---|
| Greeting, clock, class card | Show the class happening now | Part | The class is hard-wired to CSC 412 week 7. It should come from the timetable or from the code the student scans. |
| GPS and beacon lock indicators | Show that the phone is in the room | Sim | Both lock on timers after 1.7s and 3s. |
| Check-in disc with camera lens | Scan the lecturer's rotating code | Sim | The camera is animated; there is no real camera or QR reader. `parseCheckInUrl` exists but nothing calls it with real input. |
| Verify, then success or "outside the room" sheet | Server decides whether the scan counts | Sim | `verifyCheckIn` waits 1s and returns a fixed answer. "Demo: scan from outside the room" forces the failure. |
| **A successful check-in** | Creates the attendance record the lecturer sees | **No** | It is added only to the student's own list. It never reaches the lecturer's records, the live room headcount or exports. **The two ends are not the same record yet** (see section 3). |
| Class excuse sheet | Ask the lecturer to excuse leaving early or missing class | Yes | It reaches the lecturer's queue, and the decision comes back to History. Always for the hard-wired class. |
| History tab, search, attendance dial | The student's record and attendance rate | Part | Excuses come from shared state. Check-ins come from a separate student-only fixture (`ATTENDEE_HISTORY`), not from the lecturer's records. |
| Sign out | | Yes | |

### Lecturer console (`HostConsole.jsx`, `CreateEventDrawer.jsx`, `RecordDialogs.jsx`)

| Built on screen | Intended function | Works? | Notes |
|---|---|---|---|
| Only your own courses, sessions and records | Data isolation | Part | Filtered in the browser. The browser still holds everyone's data, so it is not real isolation. |
| Live now strip, metrics | What is on right now | Yes | Reads fixture sessions. |
| Sessions list, search, filters | Find a session | Yes | |
| New session drawer: course, day, time, length, room, title, radius, beacon toggle | Schedule a session within the weekly allowance | Yes | Allowance, Monday reset, "Moved from" label, blocking your own overlaps and room-clash warnings all work. |
| Capture room location (GPS) | Pin the geofence centre | Sim | Fake coordinates that settle after 2.6s. |
| Records table, filters | Every check-in for your courses | Yes | Fixture rows only, because student check-ins never arrive (above). |
| Request removal of a record | Ask ICT to remove a bad record | Yes | Goes to Oversight. |
| Export: course, range, CSV/XLSX/PDF/JSON | Download records | Yes | Real files. The semester start is fixed at 14 Sep 2026. PDF goes through the print dialog. |
| Delete course (type the code to confirm) | Remove a course and its records | Part | Works. It conflicts with the rule that ICT owns the catalogue: a lecturer can currently delete a whole course and its records. |
| Excuses tab (grouping, surge flag, bulk, undo, auto-approve rules) | Settle excuses at volume | Yes | |
| Courses tab | Your courses and their timetable | Yes | |

### Live room (`LiveRoom.jsx`)

| Built on screen | Intended function | Works? | Notes |
|---|---|---|---|
| Rotating QR code with countdown | A code that expires so a photo is useless | Part | Rotates every 20s with a random token. No server knows the token, so nothing can check it. The origin is a placeholder (`attend.example.edu.ng`). |
| Headcount, arrivals ticker, sparkline, latency | Live attendance | Sim | Made up by timers, separate from the session's real records. |
| Review queue (flagged check-ins: faint beacon, outside the fence, poor GPS, duplicate device) | Lecturer approves or rejects borderline scans | Part | The decision changes the row on screen. It does not create or update an attendance record. |
| Active / Pause / End | Control the session | Part | Works on screen. Ending does not mark the session closed elsewhere (console list, exports). |
| Excuse requests card | Settle excuses during class | Yes | |
| Projector mode (P), only with a second display | Legible code on a projector | Yes | Needs Chrome or Edge to detect the second screen. |

### ICT / QA oversight (`Oversight.jsx`)

| Built on screen | Intended function | Works? | Notes |
|---|---|---|---|
| Removal requests: approve or decline with a note | ICT settles record removals | Yes | Approved records turn "terminated" and can't be excused. |
| Course catalogue: lecturer dropdown per course | Assign lecturers | Part | The dropdown reads the fixed staff list. Nothing can add, edit or remove staff. |
| Add course: code (normalised), title, lecturer, registered count | Grow the catalogue | Part | The course is added, but with **no timetable slots** and no screen to add them, so its lecturer can never schedule a session. The registered count is typed by hand. |
| Export, delete course | Same as the lecturer versions | Yes | |

### Cross-cutting

| Item | Works? | Notes |
|---|---|---|
| Role gating (each role reaches only its own pages) | Part | Correct in the UI. All data and checks live in the browser, so anyone can bypass them with dev tools. |
| Course codes stored `CSC412`, shown `CSC 412` | Yes | |
| Course colours, status glyph and word | Yes | |
| Motion system, reduced motion | Yes | |
| Demo clock fixed at Tue 13 Oct 2026, 09:04 | Sim | Must become the real time. |
| Saving anything | No | No storage of any kind. |
| README | Out of date | Still mentions the old view switcher and the old typeface. |

---

## 2. Requirements checklist

`[x]` built and working · `[~]` built but simulated or partial · `[ ]` not built

### Functional

**Accounts and access**
- [~] Student sign-in restricted to `vug/…@veritas.edu.ng`. Format only; ownership isn't proven.
- [~] Prove the student owns the address (emailed code or magic link, or university SSO).
- [~] Staff sign-in with password. Demo password only.
- [~] Password reset. Wired to Supabase; not yet run live.
- [ ] One device per student account (device binding plus a re-bind request that ICT approves).
- [ ] Sessions that expire, and signing out everywhere.
- [~] Role-based pages (student, lecturer, ICT). UI only.
- [~] Server-enforced roles and row-level access. Written (supabase/migrations); not yet run live.

**Staff and courses**
- [~] Staff directory: add, set role, switch off. Invites happen in Supabase Auth; department moves not built.
- [x] Course catalogue with unique, normalised codes, saved.
- [x] Lecturers add their own courses; an existing code becomes a co-lecturer request.
- [x] Timetable slots per course, editable by its lecturers.
- [x] Course registration roster: students' course forms, lecturer additions and the ICT registry import (migration 0007). Missed classes show in History; exports list absentees.
- [x] Weekly session allowance, free rescheduling within the week, clash rules.

**Check-in**
- [ ] Real camera and QR reading.
- [~] Server-issued rotating token, checked on the server. Edge Functions written; not yet run live.
- [ ] Real GPS position checked against the room's geofence on the server.
- [ ] Room beacon (needs a native wrapper; not for the first release).
- [x] Each check-in creates one attendance record that both student and lecturer read.
- [x] One check-in per student per session (store rule plus unique index).
- [x] Borderline scans go to the lecturer's review queue; decisions write records.
- [~] Live headcount counted from records; Supabase realtime written, not yet run live.
- [x] Pause, end session; students and the console see it.

**Excuses and corrections**
- [x] Student sends an excuse; only that session's lecturer sees it.
- [x] Approve, decline, bulk, undo, auto-approve rules, back to pending.
- [x] Record removal: lecturer asks, ICT decides.
- [ ] Notifications (student told of a decision, lecturer told of new requests).

**Records and reporting**
- [x] Export to CSV, XLSX, PDF, JSON with readable course codes.
- [~] Semester range. The date is hard-coded.
- [~] Student attendance rate comes from the shared records; per-course view not built.
- [~] Audit log of every change. In the schema; no screen yet.

### Non-functional

**Security**
- [ ] All verification on the server; the browser is never trusted.
- [~] No secrets in the bundle. The demo password is only used in local mode.
- [ ] Rate limits on sign-in and check-in.
- [ ] HTTPS only, security headers (CSP, HSTS, frame-ancestors).
- [ ] Tokens short-lived and single-use per student.
- [ ] Privacy: store location only as "inside or outside, distance", not raw tracks; set a retention period (NDPR).
- [ ] Backups and a restore test.

**Reliability**
- [~] Data survives refresh and sign-out (local). Device change needs Supabase.
- [ ] Handles a weak network at check-in (retry, a clear "sending…" state).
- [ ] Load: one GST lecture with 520 students checking in within about 5 minutes.

**Usability and accessibility**
- [x] Mobile-first student app, thumb-zone tabs.
- [x] Status shown as glyph plus word, not colour alone.
- [x] Respects reduced motion.
- [~] Keyboard use. Works, but there are no visible focus rings (owner decision), so keyboard users can't see where they are.
- [ ] Errors for real failures (camera denied, location denied, offline).
- [ ] Installable on phones (PWA manifest, icon).

**Maintainability**
- [x] One motion config, one colour system, documented in DESIGN.md.
- [ ] Automated tests (none exist).
- [x] Environment config (`.env.local`, `.env.example`).
- [x] Up-to-date README.

---

## 3. Decisions from this review

**Forged course forms.** Agreed: it is low risk. Attendance only counts with a scan inside the room during that session, so listing extra courses gives a student nothing, and listing fewer only hurts them. One thing still matters. The roster is what "absent" is measured against, so lecturers and exports should use the official registration list when it exists, with student-declared courses as the fallback.

**Lecturers adding their own courses.** Reasonable, and it fixes the missing-timetable gap. My suggested shape:
- **Adding:** a lecturer adds a course with its code, title and weekly slots.
- **Code already taken:** it becomes a "join as co-lecturer" request that the current lecturer or ICT approves, so nobody can take over someone else's course.
- **ICT:** keeps the ability to correct and remove.

**Records on both ends.** Agreed, and this is the most important gap today. The student's History and the lecturer's records must be the same database row, written once by the server at check-in and read by both. Right now they are two separate lists, and a student's check-in never reaches the lecturer.

---

## 4. Suggested build order

1. **Backend and shared records.** Use Supabase (database, auth, row-level security, realtime). One `attendance` table that student and lecturer both read. Persistence for everything.
2. **Real sign-in.** Student email code or SSO, staff accounts and password reset, sessions. Remove the demo password from the bundle.
3. **Real check-in.** Camera QR reader, server-issued rotating token, GPS checked in an Edge Function, one record per student per session, the review queue writing to records, a realtime headcount.
4. **Staff directory and lecturer-owned courses**, with timetable slots and the co-lecturer request.
5. **Device binding, rate limits, audit log, notifications.**
6. **Hardening.** Security headers, privacy and retention, error states, PWA, tests, a load test for 500+ students.
7. **Later:** a native wrapper for beacon support.
