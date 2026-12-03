/**
 * Which backend is in use. Set both variables in `.env.local` (never commit it) to use Supabase:
 *   VITE_SUPABASE_URL=https://<project>.supabase.co
 *   VITE_SUPABASE_ANON_KEY=<the project's anon key>
 * The anon key is safe in the browser only because every table has row-level security on.
 */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
export const BACKEND = SUPABASE_URL && SUPABASE_ANON_KEY ? 'supabase' : 'local';
