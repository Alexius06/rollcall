// RollCall: "Forgot which email you used?"
// POST { address } (a student address) -> always { ok: true }.
//
// If that matric number has a pass, a sign-in code goes to the contact email it uses (at most once
// per 10 minutes, see contact_reminder() in 0009). The code email says which address it was sent
// to, so the student finds out from their own inbox. The answer never changes, so this can't be
// used to learn whether a matric number exists or which email it uses.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const ok = () => new Response(JSON.stringify({ ok: true }), { headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return ok();
  const { address } = await req.json().catch(() => ({}));
  if (typeof address !== 'string' || address.length > 120) return ok();

  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const { data: email } = await admin.rpc('contact_reminder', { p_address: address });
  if (typeof email === 'string' && email) {
    // An ordinary sign-in code to an existing account: the same email students already get.
    await admin.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }).catch(() => {});
  }
  return ok();
});
