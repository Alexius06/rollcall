// RollCall demo tour: records the local-mode app with captions and title cards.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = 'http://localhost:5180/';
const OUT = path.resolve(process.argv[2] || './video');
const PDF = Buffer.from(fs.readFileSync(path.resolve('../form.b64'), 'utf8').trim(), 'base64');
const SPOT = { latitude: 9.0765, longitude: 7.3986, accuracy: 5 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];

async function scene(name, fn) {
  try {
    await fn();
  } catch (err) {
    problems.push(`${name}: ${err.message.split('\n')[0]}`);
    console.log('SCENE FAILED', name, err.message.split('\n').slice(0, 6).join(' | '));
    await globalThis.mainPage?.screenshot({ path: `fail-${name.replace(/ /g, '-')}.png` }).catch((e) => console.log('shot failed', e.message));
  }
}

async function caption(page, title, sub = '') {
  await page.evaluate(([t, s]) => {
    let el = document.getElementById('demo-cap');
    if (!el) {
      el = document.createElement('div');
      el.id = 'demo-cap';
      document.documentElement.appendChild(el);
      Object.assign(el.style, {
        position: 'fixed', left: '24px', bottom: '24px', zIndex: 2147483646, width: '370px',
        background: 'rgba(14,9,18,.94)', color: '#f4efe9', padding: '16px 20px', borderRadius: '20px',
        font: '500 15px/1.4 Geist, system-ui, sans-serif', boxShadow: '0 14px 40px rgba(0,0,0,.55)',
        border: '1px solid rgba(167,139,250,.35)', pointerEvents: 'none', transition: 'opacity .3s',
      });
    }
    el.innerHTML = `<div style="font-weight:700;font-size:18px;letter-spacing:-.2px">${t}</div>${s ? `<div style="opacity:.78;margin-top:6px">${s}</div>` : ''}`;
    el.style.opacity = '1';
  }, [title, sub]);
}

async function card(page, kicker, title, lines = [], ms = 4200) {
  await page.evaluate(([k, t, ls]) => {
    const el = document.createElement('div');
    el.id = 'demo-card';
    Object.assign(el.style, {
      position: 'fixed', inset: '0', zIndex: 2147483647, display: 'flex', flexDirection: 'column', justifyContent: 'center',
      padding: '0 120px', color: '#f4efe9', font: '500 20px/1.5 Geist, system-ui, sans-serif',
      background: 'radial-gradient(120% 90% at 20% 10%, #3b2470 0%, #170f1f 55%, #0e0912 100%)',
    });
    el.innerHTML = `<div style="color:#c4b5fd;font-size:16px;letter-spacing:2px;text-transform:uppercase">${k}</div>
      <div style="font-family:Replica, Geist, sans-serif;font-weight:700;font-size:72px;line-height:.95;letter-spacing:-3px;margin-top:14px">${t}</div>
      <ul style="margin-top:28px;padding:0;list-style:none">${ls.map((l) => `<li style="margin:8px 0;opacity:.85">${l}</li>`).join('')}</ul>`;
    document.documentElement.appendChild(el);
  }, [kicker, title, lines]);
  await wait(ms);
  await page.evaluate(() => document.getElementById('demo-card')?.remove());
}

async function hideCaption(page) {
  await page.evaluate(() => { const el = document.getElementById('demo-cap'); if (el) el.style.opacity = '0'; });
}

/** Ring the element briefly, then click it, so viewers see what was pressed. */
async function tap(locator, pause = 700) {
  await locator.waitFor({ state: 'visible', timeout: 15000 });
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const ring = document.createElement('div');
    Object.assign(ring.style, {
      position: 'fixed', left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px`,
      border: '3px solid #a78bfa', borderRadius: '16px', zIndex: 2147483645, pointerEvents: 'none', boxShadow: '0 0 0 6px rgba(167,139,250,.25)',
    });
    document.documentElement.appendChild(ring);
    setTimeout(() => ring.remove(), 1100);
  });
  await wait(pause);
  await locator.click();
}

async function type(locator, text) {
  await locator.click();
  await locator.pressSequentially(text, { delay: 45 });
}

async function staffSignIn(page, chip) {
  await tap(page.getByRole('tab', { name: 'Staff' }), 400);
  await wait(500);
  await tap(page.getByRole('button', { name: chip }), 500);
  await wait(500);
  await tap(page.locator('form button[type=submit]'), 500);
  await wait(2200);
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: OUT, size: { width: 1280, height: 800 } },
  permissions: ['geolocation'],
  geolocation: SPOT,
  colorScheme: 'dark',
});

// Background tab: the lecturer's live room keeps the rotating code published for the student tab.
const room = await context.newPage();
const main = await context.newPage();
globalThis.mainPage = main;
await main.goto(URL);
await main.waitForLoadState('networkidle');
await wait(800);

await card(main, 'Veritas University · RollCall', 'Attendance that checks itself.', [
  'A demo of what works today, in local mode on this computer.',
  'Students check in with a rotating room code and their GPS fix.',
  'Lecturers run the room; ICT / QA keeps the lists right.',
], 5200);

// ---------------------------------------------------------------- lecturer opens the room
await scene('lecturer room', async () => {
  await caption(main, 'One sign-in page, three roles', 'Students, lecturers and ICT / QA each reach only their own pages. Here a lecturer signs in.');
  await wait(2500);
  await staffSignIn(main, 'Okafor, Computer');
  await caption(main, 'Lecturer console', 'Only Dr Okafor’s own courses, sessions and records. Distributed Systems is on right now.');
  await wait(4000);
  await main.mouse.wheel(0, 500);
  await wait(2000);
  await main.mouse.wheel(0, -500);
  await wait(800);
  await tap(main.getByRole('button', { name: 'Open room' }).first());
  await wait(1800);
  await caption(main, 'The live room', 'Before anyone can check in, the lecturer pins where the room is. Students are measured against this point.');
  await wait(3000);
  const capture = main.getByRole('button', { name: 'Capture room location' });
  if (await capture.isVisible().catch(() => false)) {
    await tap(capture);
    await wait(3500);
  }
  await caption(main, 'Rotating room code', 'The QR and the 8-character code change every few seconds, so a photo sent to a friend stops working.');
  await wait(5000);
  await main.mouse.wheel(0, 600);
  await caption(main, 'Arrivals, reviews and excuses', 'Check-ins land here live. Weak GPS fixes wait for the lecturer’s review; excuse requests are settled in place.');
  await wait(5000);
  await main.mouse.wheel(0, -600);
  await wait(800);
});

// Keep a room open in the background tab once the location is pinned.
await scene('background room', async () => {
  await room.goto(URL);
  await room.waitForLoadState('networkidle');
  await staffSignIn(room, 'Okafor, Computer');
  await room.getByRole('button', { name: 'Open room' }).first().click();
  await wait(1500);
});

// ---------------------------------------------------------------- student
await scene('student sign-in', async () => {
  await main.bringToFront();
  await tap(main.getByRole('button', { name: 'Console' }));
  await wait(1500);
  await hideCaption(main);
  await tap(main.locator('button:visible', { hasText: 'Sign out' }).first());
  await wait(1500);
  await caption(main, 'Student sign-in', 'Students use their university address, which carries their matric number. No password.');
  await tap(main.getByRole('tab', { name: 'Student' }), 400);
  await type(main.getByPlaceholder('vug/sen/22/7311@nas.veritas.edu.ng'), 'vug/sen/22/7311@nas.veritas.edu.ng');
  await wait(1500);
  await caption(main, 'Portal addresses get no mail', 'So the student adds an email they read. The pass ties matric + email + this phone together.');
  await type(main.getByPlaceholder('you@gmail.com'), 'student.demo@example.com');
  await wait(1200);
  await tap(main.locator('form button[type=submit]'));
  await wait(1800);
  await caption(main, 'First sign-in only', 'Their name, as lecturers will see it next to the matric number.');
  await type(main.getByPlaceholder('Adaeze Okonkwo'), 'Chiamaka Obi');
  await wait(800);
  await tap(main.locator('form button[type=submit]'));
  await wait(2200);
});

await scene('course form', async () => {
  await caption(main, 'Course form, first visit', 'The student adds their registration form. It is read on the phone and never uploaded.');
  await wait(3500);
  await main.locator('input[type=file][accept*="pdf"]').setInputFiles({ name: 'course-form.pdf', mimeType: 'application/pdf', buffer: PDF });
  await wait(2500);
  await caption(main, 'Codes found on the form', 'The matric on the form must match the student’s. Courses not on RollCall yet are kept and match up once ICT adds them.');
  await wait(5500);
  await tap(main.getByRole('button', { name: /^Save \d+ course/ }));
  await wait(2500);
});

await scene('check in', async () => {
  await caption(main, 'Today’s class', 'Only the student’s own courses show. The ring checks GPS (left) and the room code (right).');
  await wait(5000);
  await caption(main, 'Scanning or typing', 'On a phone the ring’s centre becomes the camera. Here we type the code shown under the QR instead.');
  await tap(main.getByRole('button', { name: 'Type the code instead' }));
  await wait(1200);
  const token = await main.evaluate(() => JSON.parse(localStorage.getItem('rollcall:room-code:evt-csc412-w7'))?.token);
  await type(main.getByPlaceholder('abcd 2345'), token);
  await wait(800);
  await tap(main.locator('button:visible:not([disabled])', { hasText: /^Check in$/ }).last());
  await wait(2500);
  await caption(main, 'Verified', 'Right code, inside the room radius, on the phone that holds the pass. Students never write records: the server (here, the same rules locally) does.');
  await wait(5000);
  await hideCaption(main);
  await tap(main.getByRole('button', { name: 'View history' }));
  await wait(1800);
  await caption(main, 'History', 'Every ended class of the student’s courses counts. No record means Missed; an approved excuse turns it into Excused.');
  await wait(4500);
  await main.mouse.wheel(0, 500);
  await wait(3000);
  await main.mouse.wheel(0, -500);
  await wait(800);
});

// ---------------------------------------------------------------- lecturer sees it
await scene('lecturer after', async () => {
  await hideCaption(main);
  await tap(main.locator('button:visible', { hasText: 'Sign out' }).first());
  await wait(1500);
  await staffSignIn(main, 'Okafor, Computer');
  await tap(main.getByRole('button', { name: 'Open room' }).first());
  await wait(1500);
  await main.mouse.wheel(0, 600);
  await caption(main, 'The arrival, live', 'Chiamaka’s check-in is already in Dr Okafor’s room, with distance and time.');
  await wait(5000);
  await main.mouse.wheel(0, -600);
  await tap(main.getByRole('button', { name: /Back|Console/ }).first());
  await wait(1500);
  await tap(main.getByRole('tab', { name: /Courses/ }).or(main.getByRole('button', { name: /^Courses/ })).first());
  await wait(1500);
  await caption(main, 'Who is expected', 'Each course has its list: the registry’s import, students’ own forms, and names the lecturer pastes in.');
  await tap(main.getByRole('button', { name: 'Students' }).first());
  await wait(2000);
  const filter = main.getByPlaceholder('Find matric');
  if (await filter.isVisible().catch(() => false)) await type(filter, '7311');
  await wait(3500);
  await main.keyboard.press('Escape');
  await wait(1200);
  await caption(main, 'Exports with absentees', 'CSV, Excel or PDF. Closed classes list every expected student with no record as Absent.');
  await tap(main.locator('button:visible', { hasText: 'Export' }).first());
  await wait(4500);
  await main.keyboard.press('Escape');
  await wait(1000);
});

// ---------------------------------------------------------------- ICT / QA
await scene('ict', async () => {
  await hideCaption(main);
  await tap(main.locator('button:visible', { hasText: 'Sign out' }).first());
  await wait(1500);
  await staffSignIn(main, 'ICT / QA');
  await caption(main, 'ICT / QA oversight', 'Record removals are decided here; lecturers can only ask.');
  await wait(4500);
  await tap(main.getByRole('tab', { name: /Co-lecturers/ }).or(main.getByRole('radio', { name: /^Co-lecturers/ })).first());
  await caption(main, 'Co-lecturer requests', 'When a lecturer adds a course that already exists, it becomes a request.');
  await wait(3500);
  await tap(main.getByRole('tab', { name: /^Courses/ }).or(main.getByRole('radio', { name: /^Courses/ })).first());
  await caption(main, 'The catalogue', 'Search it, and spot courses with no lecturer yet.');
  await wait(1200);
  const search = main.getByRole('searchbox').or(main.getByPlaceholder(/search/i)).first();
  await type(search, 'CSC');
  await wait(3000);
  await tap(main.getByRole('tab', { name: /^Staff/ }).or(main.getByRole('radio', { name: /^Staff/ })).first());
  await caption(main, 'Staff directory', 'Search by name or email, filter by department. ICT decides who can sign in, and as what.');
  await wait(1200);
  const s2 = main.getByRole('searchbox').or(main.getByPlaceholder(/search/i)).first();
  await type(s2, 'bello');
  await wait(3000);
  await s2.fill('');
  await wait(1500);
  await tap(main.getByRole('tab', { name: 'Import' }).or(main.getByRole('radio', { name: 'Import' })).first());
  await caption(main, 'Bulk import', 'Start of semester: one CSV of courses and lecturer emails, one of registrations. Previewed before anything is saved.');
  await wait(3500);
  await tap(main.getByRole('button', { name: 'Try it with this sample' }));
  await wait(4000);
  await tap(main.getByRole('button', { name: /^Import \d+/ }));
  await wait(3500);
});

await hideCaption(main);
await card(main, 'Working today', 'What you just saw', [
  'Role-gated sign-in · student pass tied to matric, email and phone',
  'Course form read on the phone (PDF text, photo OCR) · enrolment lists',
  'Live room · pinned location · rotating QR and typed code · GPS rules',
  'History with Missed and Excused · excuse requests and bulk review',
  'Lecturer exports with absentees · ICT removals, catalogue, staff, imports',
  'Supabase backend built: RLS, check-in server function, security fixes applied',
], 7500);

await card(main, 'As development continues', 'Coming next', [
  'Live mode for everyone: emailed sign-in codes once the mail server (SMTP) is set up',
  'Real phones in a real room: camera QR scanning and GPS tested on devices',
  'Registry import of student names and contact emails',
  'Real arrivals replacing the simulated feed and demo clock',
  'Projector mode on a second display for the lecture hall',
  'Design pass in Figma, then the code brought in line',
], 7500);

const video = main.video();
await room.close();
await main.close();
await context.close();
await browser.close();
const file = await video.path();
const target = path.join(OUT, 'rollcall-demo.webm');
fs.renameSync(file, target);
for (const f of fs.readdirSync(OUT)) if (f !== 'rollcall-demo.webm' && f.endsWith('.webm')) fs.unlinkSync(path.join(OUT, f));
console.log('VIDEO', target);
console.log('PROBLEMS', JSON.stringify(problems));
