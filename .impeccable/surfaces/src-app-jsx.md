---
version: 1
slug: "src-app-jsx"
primary_target: "src/App.jsx"
related_targets: ["src/views/AttendeePortal.jsx","src/views/HostConsole.jsx","src/views/LiveRoom.jsx","src/views/AuthGateway.jsx","src/views/CreateEventDrawer.jsx"]
---

# Surface brief: RollCall app (all views)

Scope: the whole app, mode Operate. Attendee portal (mobile-first, 430px frame on desktop); auth gateway, host console, new-session drawer, live room and projector mode (desktop).
Audience and task: students proving presence in seconds; hosts opening sessions, projecting the code and settling doubtful check-ins.
Constraints: every existing behaviour, state and copy-level fact preserved; owner pins: dark, the owner's reference mobile layout, Replica Bold at -5px on large display type.
Memorable moment: the check-in ring that becomes the camera lens while scanning.

## Direction contract

THESIS: A friendly consumer app that happens to be rigorous: soft cards, plain words and one violet that only ever marks what you can press, wrapped around a check-in that visibly proves itself. Refuses the grey admin dashboard and the camera-viewfinder-first scanner.

OWN-WORLD: Warm plum-black ground (#141216), soft cards (#1F1B24) with 24px corners and hairline borders, one saturated violet (#6D4DFF) reserved for actions and the selected/active control state; live status stays amber because amber = live or waiting is the product's status vocabulary, violet light-field on the hero card only. Replica Bold set tight (-5px) for clocks, counts and screen titles; Geist for everything you read. Round status glyphs plus words (filled, half, struck). Pills only for status and secondary actions.

STORY: The student sees the time, the session and both sensor locks, presses one huge button and gets a distance-backed verdict. The host sees what is live now, opens the room, projects the code and clears the review queue.

FIRST VIEWPORT: Phone: greeting row; violet hero card with status pill, 72px Replica clock, session line, stat row (starts / GPS / beacon) and a full-width "Class excuse" pill; below, a 280px concentric ring with the violet Check in disc at centre; bottom tab bar. Desktop console: left rail (brand, New session, Sessions, Attendance logs, account), title with three compact counters beside it, the live-now hero card with headcount bars and Open room, then the filterable table card.

FORM: Challenger "Warm Consumer App, dark" (catalog digital-design-canon-warm-consumer-app-surface), chosen by the owner over the assigned direction (position 7). seed:8db6b52e6e769031

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
