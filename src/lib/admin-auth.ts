import { createClient } from '@supabase/supabase-js';

/**
 * Is this access token a signed-in admin? Asks the database's own is_admin()
 * rule with the user's token, so two-factor requirements apply here too.
 */
export type Role = 'super' | 'admin';

/** 'super' (you), 'admin' (a Markmix admin) or null, from the database's own mm_role() rule. */
export async function tokenRole(token: string | null | undefined): Promise<{ role: Role | null; userId?: string; email?: string }> {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return { role: null };
  try {
    const db = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
      ...(typeof globalThis.WebSocket === 'undefined' ? { realtime: { transport: (await import('ws')).default as unknown as typeof WebSocket } } : {}),
    });
    const [{ data, error }, { data: u }] = await Promise.all([db.rpc('mm_role'), db.auth.getUser(token)]);
    if (error || (data !== 'super' && data !== 'admin')) return { role: null };
    return { role: data, userId: u.user?.id, email: u.user?.email ?? undefined };
  } catch {
    return { role: null };
  }
}

/** Anyone who may edit the Markmix site (you or a Markmix admin). */
export async function isAdminToken(token: string | null | undefined): Promise<boolean> {
  return (await tokenRole(token)).role !== null;
}

/** Only you: is this token the lordbismark.me admin (two-factor rules apply)? */
export async function isSuperToken(token: string | null | undefined): Promise<boolean> {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return false;
  try {
    const db = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
      ...(typeof globalThis.WebSocket === 'undefined' ? { realtime: { transport: (await import('ws')).default as unknown as typeof WebSocket } } : {}),
    });
    const { data, error } = await db.rpc('is_admin');
    return !error && data === true;
  } catch {
    return false;
  }
}

export const bearer = (request: Request) => request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || null;
