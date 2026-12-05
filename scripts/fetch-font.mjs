// Runs before `npm run build`. Replica Bold is licensed, so it is not in the repo: a build machine
// (Vercel) downloads it from the private Supabase storage bucket `fonts` through a signed URL kept
// in the FONT_URL environment variable (a build-time secret, never sent to the browser).
// On a machine that already has the file (your own), this does nothing.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const target = 'src/assets/fonts/Replica-Bold.ttf';

if (existsSync(target)) process.exit(0);

const url = process.env.FONT_URL;
if (!url) {
  console.error(`\n${target} is missing and FONT_URL is not set.\nSet FONT_URL to the font's signed URL (see SUPABASE.md, "Licensed font"), or copy the file in by hand.\n`);
  process.exit(1);
}

const res = await fetch(url);
if (!res.ok) {
  console.error(`Couldn't download the font (HTTP ${res.status}). The signed URL may have expired: make a new one (SUPABASE.md, "Licensed font").`);
  process.exit(1);
}
const bytes = new Uint8Array(await res.arrayBuffer());
// A TrueType file starts with 00 01 00 00 (or "true"); anything else is an error page, not the font.
const ttf = (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0) || String.fromCharCode(...bytes.slice(0, 4)) === 'true';
if (!ttf) {
  console.error('The download is not a TrueType font. Check FONT_URL.');
  process.exit(1);
}
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, bytes);
console.log(`Fetched ${target} (${bytes.length} bytes).`);
