// RollCall room code: the live room asks for a fresh code every rotation.
// Only the course's lecturer can get one; only a hash is stored, so the database never holds a usable code.
//
// POST { sessionId } with the lecturer's Supabase JWT -> { token, expiresAt, period }
import { createClient } from 'npm:@supabase/supabase-js@2';

const PERIOD = 20; // seconds
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: auth } = await admin.auth.getUser(jwt);
  if (!auth?.user) return json({ error: 'Sign in again.' }, 401);

  const { sessionId } = await req.json().catch(() => ({}));
  const { data: staff } = await admin.from('staff').select('id, role, active').eq('auth_id', auth.user.id).single();
  const { data: session } = await admin.from('sessions').select('id, code, status').eq('id', sessionId).single();
  if (!staff?.active || !session) return json({ error: 'Not allowed.' }, 403);
  const { data: teaches } = await admin.from('course_lecturers').select('code').eq('code', session.code).eq('staff_id', staff.id).maybeSingle();
  if (!teaches && staff.role !== 'ict') return json({ error: 'Not your session.' }, 403);
  if (session.status !== 'live') return json({ error: 'The room is not open.' }, 409);

  const bytes = crypto.getRandomValues(new Uint8Array(8)); // 8 characters: what the typed-code box takes
  const token = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
  const expiresAt = new Date(Date.now() + PERIOD * 1000).toISOString();
  const { data: prev } = await admin.from('room_tokens').select('token_hash').eq('session_id', sessionId).maybeSingle();
  await admin.from('room_tokens').upsert({ session_id: sessionId, token_hash: await sha256(`${sessionId}:${token}`), prev_hash: prev?.token_hash ?? null, expires_at: expiresAt });
  return json({ token, expiresAt, period: PERIOD });
});
