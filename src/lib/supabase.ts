import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import WebSocketImpl from 'ws';

// supabase-js creates a realtime (WebSocket) client up front. Node 22+ has WebSocket built in;
// on older runtimes (e.g. Vercel set to Node 20) it would crash, so fall back to the `ws` package.
const realtime = typeof globalThis.WebSocket === 'undefined'
  ? { transport: WebSocketImpl as unknown as typeof WebSocket }
  : undefined;
const serverOptions = { auth: { persistSession: false, autoRefreshToken: false }, ...(realtime && { realtime }) };

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && anonKey);

/** Read-only client for public data (published posts/projects). Safe on server and in the browser. */
export function publicClient(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  try { return createClient(url, anonKey, serverOptions); } catch (e) { console.error('[supabase] public client', e); return null; }
}

/** Server-only client with the service-role key (bypasses RLS). Never import into client code. */
export function serviceClient(): SupabaseClient | null {
  const key = import.meta.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
  if (!url || !key) return null;
  try { return createClient(url, key, serverOptions); } catch (e) { console.error('[supabase] service client', e); return null; }
}
