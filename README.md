# RollCall

University class attendance for Veritas University. Pure React (JSX, no TypeScript), Vite, Tailwind CSS 3, Lucide icons, Motion. No router: `src/App.jsx` holds one `view` state, and the signed-in role decides which pages exist.

```powershell
npm install
npm run dev
```

With no environment keys the app runs in **local demo mode**:
- Records are saved in this browser and stay in sync across tabs.
- To see both ends of a check-in, sign in as a student in one tab and as a lecturer in another.
- Use "Reset demo data" on the sign-in page to start over.

To use the real backend, see [SUPABASE.md](SUPABASE.md).

## Pages

| Role | Page | Component |
| --- | --- | --- |
| Everyone | Sign-in (student email code, staff password) | `views/AuthGateway.jsx` |
| Student | Check in, class excuse, History | `views/AttendeePortal.jsx` |
| Lecturer | Console: sessions, records, excuses, courses (add, timetable, co-lecturers) | `views/HostConsole.jsx`, `CreateEventDrawer.jsx`, `CourseDrawer.jsx` |
| Lecturer | Live room: rotating code, headcount, review queue, projector mode (`P`) | `views/LiveRoom.jsx` |
| ICT / QA | Oversight: record removals, co-lecturer requests, catalogue, staff directory | `views/Oversight.jsx` |

## Data

- `src/lib/data/reducer.js` defines every change to the shared records as an action, with the same rules the database enforces.
- `src/lib/data/store.js` holds the records: localStorage in demo mode, Supabase when configured (`remote.js`).
- `supabase/` holds the schema, row-level security, SQL actions, the `check-in` and `room-token` Edge Functions, and the seed.

What is still simulated, and the build order: [AUDIT.md](AUDIT.md). Design system: [DESIGN.md](DESIGN.md).
