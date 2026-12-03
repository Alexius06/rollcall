# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students (attendees)** at Veritas University, Abuja. On their own phone, standing in or arriving at a lecture hall, often in a hurry between classes. Job: prove they are in the room in a few seconds, and check their record later.
- **Lecturers and session hosts.** On a laptop at the front of the room, with a projector attached. Job: open a session, put a check-in code on the wall, watch the room fill, and settle doubtful check-ins before the session closes.

## Product Purpose

RollCall records who was physically present at a lecture or event. Success: a student checks in within seconds without queueing, a host trusts the final count without a paper register, and proxy attendance (signing in for an absent friend) stops working.

## Positioning

Presence is proven by three independent signals at once: a GPS geofence around the venue, a Bluetooth beacon in the room, and a QR code on the projector that rotates every few seconds. A screenshot, a forwarded code, or a phone outside the room fails at least one of them. Anything ambiguous lands in the host's vetting queue rather than being silently accepted or rejected.

## Operating Context

- Lecture halls, labs, seminar rooms and the main auditorium; capacities from about 30 to 520.
- The host screen is projected, so the check-in code must read from the back of a large hall (projector mode).
- Students may need to leave early and file a class excuse that the host approves.
- University email format for students: `vug/...@veritas.edu.ng`; matric numbers look like `VUG/CSC/22/1043`.

## Capabilities and Constraints

- Views: auth gateway (attendee pass / host portal), host console (sessions, attendance logs, new-session drawer with GPS capture and geofence radius), live room (rotating QR, telemetry, ACTIVE/PAUSED/TERMINATED, vetting queue, projector mode), attendee portal (scan, sensor locks, success / out-of-bounds / excuse sheets, history).
- Front end only: realtime feed, sensors, GPS and fixtures are simulated (see CLAUDE.md for replacement order).
- Stack: React (JSX), Vite, Tailwind CSS 3, Lucide icons. No TypeScript, no router.
- BLE needs a native wrapper on iOS; GPS + rotating QR ship first.

## Brand Commitments

- Name: RollCall, built for Veritas University, Abuja (formerly "Veritas Attendance Matrix").
- Status vocabulary: verified, live/waiting, rejected, approved, excused. Each status shows a glyph plus a word, never colour alone.
- Display face: Replica Bold (licensed, installed by the owner), set tight at -5px letter spacing on large display type. Confirmed by the owner, 2026-11-30.
- Dark interface retained by the owner's choice; the mobile layout borrows the owner's reference (greeting header, hero time card with stats, large ring check-in button).

## Evidence on Hand

- Fixture data in `src/lib/mock.js` (synthetic courses, students and logs). No real attendance data, customers or metrics exist; do not invent any.

## Product Principles

1. Seconds to prove presence: the check-in action is the largest, most reachable thing on the student's screen.
2. Show the evidence: every verdict shows the signals behind it (distance, accuracy, beacon strength).
3. Doubt goes to a human: ambiguous check-ins are queued for the host, never auto-decided invisibly.
4. Legible from the back row: anything projected must survive a washed-out projector.

## Accessibility & Inclusion

- Status never relies on colour alone.
- Thumb-zone actions on mobile; touch targets at least 44px.
- Projector mode exists for distance legibility.
