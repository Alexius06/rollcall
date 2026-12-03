// RollCall check-in: the only way a student's attendance record is written.
// The browser sends what it saw (the rotating code) and where it is (GPS); this function decides.
//
// POST { sessionId, token, lat, lng, accuracy, rssi?, device }  with the student's Supabase JWT
// -> { ok: true, status: 'verified', record } | { ok: false, flagged: true, reason } | { ok: false, error }
//
// Plain JavaScript (the project avoids TypeScript); Deno runs it as-is.
import { createClient } from 'npm:@supabase/supabase-js@2';

const MAX_ACCURACY = 30; // metres; worse than this goes to the lecturer's review queue
const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function sha256(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function metresBetween(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: auth } = await admin.auth.getUser(jwt);
  if (!auth?.user) return json({ ok: false, error: 'Sign in again.' }, 401);

  const { data: student } = await admin.from('students').select('matric, name, device_hash').eq('auth_id', auth.user.id).single();
  if (!student) return json({ ok: false, error: 'Only students can check in.' }, 403);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'Bad request' }, 400);
  }
  const { sessionId, token, lat, lng, accuracy, device } = body ?? {};
  const rssi = null; // Bluetooth was dropped from check-in; never store a client-sent value
  if (typeof sessionId !== 'string' || typeof token !== 'string' || token.length > 64) return json({ ok: false, error: 'Bad request' }, 400);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json({ ok: false, error: 'Missing code or location.' }, 400);
  // The pass lives on one phone (claim_pass in 0005_student_pass.sql). Any other phone is refused.
  if (typeof device !== 'string' || !student.device_hash || (await sha256(device)) !== student.device_hash) return json({ ok: false, error: 'Your pass is on another phone. Check in on that phone, or move your pass here.' }, 403);
  if (!sessionId || !token || typeof lat !== 'number' || typeof lng !== 'number') return json({ ok: false, error: 'Missing code or location.' }, 400);

  const { data: session } = await admin.from('sessions').select('id, status, lat, lng, radius').eq('id', sessionId).single();
  if (!session || session.status !== 'live') return json({ ok: false, error: 'This room is not open for check-in.' }, 409);

  // The rotating code: must match the current or the previous one, and not be expired.
  const { data: room } = await admin.from('room_tokens').select('token_hash, prev_hash, expires_at').eq('session_id', sessionId).single();
  const hash = await sha256(`${sessionId}:${token}`);
  const fresh = room && new Date(room.expires_at).getTime() > Date.now() - 5000;
  if (!fresh || (hash !== room.token_hash && hash !== room.prev_hash)) return json({ ok: false, error: 'That code has expired. Scan the screen again.' }, 409);

  // Already counted? One record per student per session.
  const { data: existing } = await admin.from('attendance').select('id, status').eq('session_id', sessionId).eq('matric', student.matric).maybeSingle();
  if (existing) return json({ ok: true, status: existing.status, record: existing, already: true });

  if (session.lat == null || session.lng == null) return json({ ok: false, error: 'The lecturer has not pinned the room location.' }, 409);
  const distance = metresBetween({ lat, lng }, { lat: session.lat, lng: session.lng });
  const name = student.name ?? student.matric;

  // Clearly inside: verified. Near the edge or with a poor fix: the lecturer decides. Clearly outside: refused.
  let reason = null;
  if (typeof accuracy !== 'number' || accuracy > MAX_ACCURACY) reason = 'low-accuracy';
  else if (distance > session.radius * 1.5) return json({ ok: false, distance, limit: session.radius, error: 'You are outside the room’s area.' });
  else if (distance > session.radius) reason = 'out-of-bounds';

  if (reason) {
    // One open review per student per session, and at most three tries in all, so nobody can flood
    // the lecturer's queue by retrying.
    const { data: earlier } = await admin.from('checkin_flags').select('decision').eq('session_id', sessionId).eq('matric', student.matric);
    if (earlier?.some((f) => f.decision === 'pending')) return json({ ok: false, flagged: true, reason, distance, limit: session.radius, already: true });
    if ((earlier?.length ?? 0) >= 3) return json({ ok: false, error: 'Your lecturer has already reviewed your check-ins for this class. Speak to them.' }, 429);
    await admin.from('checkin_flags').insert({ session_id: sessionId, matric: student.matric, student_name: name, reason, distance, accuracy, rssi });
    return json({ ok: false, flagged: true, reason, distance, limit: session.radius });
  }

  const { data: record, error } = await admin
    .from('attendance')
    .insert({ session_id: sessionId, matric: student.matric, student_name: name, distance, accuracy, rssi, status: 'verified' })
    .select()
    .single();
  if (error) return json({ ok: false, error: 'Could not save. Try again.' }, 500);
  return json({ ok: true, status: 'verified', record, distance, limit: session.radius });
});
