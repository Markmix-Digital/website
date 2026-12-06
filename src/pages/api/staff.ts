import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import { corsJson, preflight, readBody, clean, isEmail } from '../../lib/api';
import { tokenRole, bearer } from '../../lib/admin-auth';
import { serviceClient } from '../../lib/supabase';

export const prerender = false;

/**
 * Markmix admins (super admin only).
 *   GET  → sign-in details for each admin (last sign-in, 2FA on, invite accepted)
 *   POST { email, name } → invites the person by email (or adds an existing account) and gives them access
 *   POST { action: 'resend', email } → sends the invite / a set-password link again
 * Turning access on/off and removing people is done straight from the dashboard (and logged).
 */
const siteUrl = () => ((import.meta.env.SITE as string | undefined) || 'https://markmix-digital.vercel.app').replace(/\/$/, '');

async function findUser(svc: NonNullable<ReturnType<typeof serviceClient>>, email: string) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await svc.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return null;
    const hit = data.users.find((u) => (u.email || '').toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

export const OPTIONS: APIRoute = ({ request }) => preflight(request);

export const GET: APIRoute = async ({ request }) => {
  const me = await tokenRole(bearer(request));
  if (me.role !== 'super') return corsJson(request, { error: 'Only the super admin can manage admins.' }, 401);
  const svc = serviceClient();
  if (!svc) return corsJson(request, { error: 'SUPABASE_SERVICE_ROLE_KEY is missing in Vercel.' }, 503);
  const { data: staff } = await svc.from('mm_staff').select('user_id');
  const info: Record<string, { lastSignIn: string | null; accepted: boolean; twoFactor: boolean }> = {};
  await Promise.all((staff ?? []).map(async ({ user_id }: { user_id: string }) => {
    const { data } = await svc.auth.admin.getUserById(user_id);
    const u = data.user;
    if (u) info[user_id] = { lastSignIn: u.last_sign_in_at ?? null, accepted: Boolean(u.email_confirmed_at || u.last_sign_in_at), twoFactor: (u.factors ?? []).some((f) => f.status === 'verified') };
  }));
  return corsJson(request, { info });
};

export const POST: APIRoute = async ({ request }) => {
  const token = bearer(request);
  const me = await tokenRole(token);
  if (me.role !== 'super') return corsJson(request, { error: 'Only the super admin can manage admins.' }, 401);
  const svc = serviceClient();
  if (!svc) return corsJson(request, { error: 'SUPABASE_SERVICE_ROLE_KEY is missing in Vercel.' }, 503);
  const body = await readBody(request);
  const email = clean(body.email, 254).toLowerCase();
  const name = clean(body.name, 120);
  if (!isEmail(email)) return corsJson(request, { error: 'Enter a valid email address.' }, 400);
  const redirectTo = `${siteUrl()}/dashboard`;

  if (body.action === 'resend') {
    const existing = await findUser(svc, email);
    if (!existing) return corsJson(request, { error: 'No account with that email.' }, 404);
    const { error } = existing.last_sign_in_at
      ? await svc.auth.resetPasswordForEmail(email, { redirectTo })
      : await svc.auth.admin.inviteUserByEmail(email, { redirectTo });
    return corsJson(request, error ? { error: error.message } : { ok: true, sent: existing.last_sign_in_at ? 'password-link' : 'invite' }, error ? 502 : 200);
  }

  let user = await findUser(svc, email);
  let invited = false;
  if (!user) {
    const { data, error } = await svc.auth.admin.inviteUserByEmail(email, { redirectTo, data: { name } });
    if (error) return corsJson(request, { error: `Couldn't send the invite: ${error.message}` }, 502);
    user = data.user;
    invited = true;
  }
  if (!user) return corsJson(request, { error: 'Couldn’t create the account.' }, 500);

  // Saved with *your* sign-in, so the change log shows who added them.
  const url = import.meta.env.PUBLIC_SUPABASE_URL as string;
  const asMe = createClient(url, import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { error } = await asMe.from('mm_staff').upsert({ user_id: user.id, email, name, active: true, added_by: me.userId }, { onConflict: 'user_id' });
  if (error) return corsJson(request, { error: error.message }, 500);
  return corsJson(request, { ok: true, invited, userId: user.id });
};
