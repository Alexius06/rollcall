# Connecting RollCall to Supabase

Without keys the app runs in **local demo mode**: records are saved in the browser (localStorage), every open tab stays in sync, and sign-in is simulated. Adding a Supabase project switches it to the real backend. Nothing in the views changes.

> **Status (1 Dec 2026):** the RollCall project (`yzimudphfcgpupanduxv`, eu-west-1, free plan) is set up.
> - **Done:** migrations 0001–0010 applied (0008: first code sign-ins were refused by the 0006 trigger; 0009: no email hints, contact reminder; 0010: ICT resets a student pass), `remind-contact` and `room-token` v2 (8-character codes) deployed (0006: security fixes from the December 2026 audit; 0007: enrolment, course-form courses, ICT imports), `check-in` v3 deployed. Earlier: migrations 0001–0005 applied (0004: staff may use any address listed in the directory; 0005: the student pass, see below), seed loaded, `check-in` (v2, refuses other phones) and `room-token` deployed, `.env.local` written.
> - **Student pass (0005):** students type their university address and get a code at a contact email; `claim_pass()` ties matric, contact email and phone. Tested in the database: claim, repeat sign-in, second matric refused, other phone, move, 7-day wait, someone else's matric refused, someone else's phone refused, bad address, direct edits refused.
> - **Tested in the database:** access rules for student, lecturer, other lecturer and signed-out visitors, plus the co-lecturer, delete, add-course and removal permissions.
> - **Not tested yet:** signing in through the app. That needs real inboxes and the Auth settings in step 4, which only the project owner can set.
>
> To go back to local demo mode, rename `.env.local` and restart `npm run dev`.

## 1. Create the project

1. Create a project at supabase.com. A region close to Abuja helps: `eu-west-2` (London) or `af-south-1`.
2. Install the CLI: `npm i -g supabase`, then `supabase login` and `supabase link --project-ref <your-ref>`.

## 2. Database

```powershell
supabase db push
```

This runs `supabase/migrations/0001_rollcall_schema.sql`, which sets up:
- tables, with row-level security on every one
- the sign-up trigger
- the action functions
- the audit log
- realtime

Then load the starting staff, courses and timetable:

```powershell
supabase db execute --file supabase/seed.sql
```

You can also paste `supabase/seed.sql` into the SQL editor. The people in it are synthetic, so replace them with the HR and registry import before real use.

## 3. Edge Functions

```powershell
supabase functions deploy check-in
supabase functions deploy room-token
supabase secrets set ALLOWED_ORIGIN=https://your-app-domain
```

Both functions are plain JavaScript, and their entry points are set in `supabase/config.toml`. The service-role key reaches them automatically and never goes to the browser.

## 4. Auth

- **Students:** Authentication > Providers > Email: turn email OTP on. The email template must include `{{ .Token }}`, so students get a 6-digit code rather than a link. The code goes to the student's contact email (the portal address can't receive mail); the student row is created by `claim_pass()` after the code, not by the sign-up.
- **Staff:** Authentication > Users > Invite user, with their university address. The trigger links the account to their row in `staff`, which holds their role. Someone who isn't in `staff` gets no staff access.
- **Mail:** set the Site URL and redirect URLs to your app's address. Use a custom SMTP sender (Authentication > SMTP), because the built-in one is limited to a few emails an hour.
- **Rate limits:** Authentication > Rate Limits. Keep the OTP and sign-in limits low.

## 5. Point the app at it

Copy `.env.example` to `.env.local` and fill in the values from Project Settings > API:

```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
```

`.env.local` is git-ignored. The anon key is meant to be public; row-level security is what protects the data. **Never** put the service-role key in the app.

Then restart `npm run dev`. In Supabase mode:
- the demo-account buttons and "Reset demo data" disappear
- the live room's simulated arrivals stop
- flagged check-ins come from the `checkin_flags` table

## What still blocks real check-ins

The student app still uses a simulated camera and GPS (step 3 of AUDIT.md). The `check-in` function needs three things from the phone:
- the scanned room code
- a real GPS fix
- the session's pinned location, which comes from the lecturer's "Capture current room location"

That capture is saved on the session now, but its coordinates are still simulated (`src/lib/geo.js`). Until both are real, the server will correctly refuse check-ins.

## Licensed font (Replica Bold)

Replica Bold is licensed, so it is not in the repo (it is in `.gitignore`). Builds that don't have the file
(Vercel) download it before `vite build` (`npm run prebuild` -> `scripts/fetch-font.mjs`) from the
**private** Storage bucket `fonts`, through a signed URL:

1. Supabase > Storage > `fonts` (private, 2 MB limit, already created): upload `Replica-Bold.ttf`.
2. Click the file > **Get URL**, choose a long expiry (e.g. 5 years), copy the signed URL.
3. Vercel > Project > Settings > Environment Variables: `FONT_URL` = that URL (Production and Preview).
   It is a build-time variable only (no `VITE_` prefix), so it never reaches the browser.
4. When the URL expires the build fails with a clear message: make a new signed URL and update `FONT_URL`.

The built site serves the font to visitors as a web font, as the licence's web use allows; the repo never
holds a copy.
