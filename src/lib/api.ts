import { Resend } from 'resend';
import { renderEmail } from './email-html';
import { getContent } from './content';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;

export const clean = (v: unknown, max = 5000) => String(v ?? '').trim().slice(0, max);

export function looksLikeGibberish(text: string) {
  const t = text.trim();
  return /^[a-z0-9]{15,}$/i.test(t) || (!/\s/.test(t) && t.length > 24);
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const type = request.headers.get('content-type') || '';
  try {
    if (type.includes('application/json')) return (await request.json()) as Record<string, unknown>;
    const fd = await request.formData();
    const out: Record<string, unknown> = {};
    for (const [k, v] of fd.entries()) {
      if (k in out) out[k] = ([] as unknown[]).concat(out[k], v);
      else out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

/** Very small in-memory rate limit per serverless instance (best effort against bursts). */
const hits = new Map<string, number[]>();
export function rateLimited(request: Request, bucket: string, limit = 5, windowMs = 10 * 60_000) {
  const ip = `${bucket}:${request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'}`;
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > limit;
}

/**
 * Cloudflare Turnstile check. Passes when TURNSTILE_SECRET_KEY isn't set (feature off).
 * The token arrives in the cf-turnstile-response header (added by the site's script) or body.
 */
export async function verifyTurnstile(request: Request, body: Record<string, unknown> = {}): Promise<boolean> {
  const secret = import.meta.env.TURNSTILE_SECRET_KEY as string | undefined;
  if (!secret) return true;
  const token = request.headers.get('cf-turnstile-response') || String(body['cf-turnstile-response'] ?? '');
  if (!token) return false;
  try {
    const form = new URLSearchParams({ secret, response: token });
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    if (ip) form.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/** Replace {placeholders} in an email template. */
export const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

// ── Email ───────────────────────────────────────────────────────────────────
// Settings come from Dashboard → Email (super admin). Anything left blank there falls back to the
// Vercel environment variables, which are the same ones lordbismark.me uses for now.
const envFrom = () => (import.meta.env.CONTACT_FROM_EMAIL as string | undefined) || 'Markmix Digital <onboarding@resend.dev>';
const addressOf = (v: string) => (v.match(/<([^>]+)>/)?.[1] ?? v).trim();
export const ownerAddress = () => ((import.meta.env.CONTACT_TO_EMAIL as string | undefined) || 'iamlordbismark@gmail.com').split(',')[0].trim();

export async function mailConfig() {
  const { mail, site } = await getContent();
  const fromAddr = (mail.fromEmail || '').trim() && isEmail(mail.fromEmail.trim()) ? mail.fromEmail.trim() : addressOf(envFrom());
  const name = (mail.fromName || '').replace(/[<>"\r\n]/g, '').trim() || 'Markmix Digital';
  const listed = (mail.notifyTo ?? []).map((e) => String(e).trim()).filter(isEmail);
  const envTo = ((import.meta.env.CONTACT_TO_EMAIL as string | undefined) || '').split(',').map((e) => e.trim()).filter(isEmail);
  const notify = listed.length ? listed : envTo.length ? envTo : isEmail(site.email || '') ? [site.email] : [ownerAddress()];
  const replyTo = [mail.replyTo, site.email].map((e) => (e || '').trim()).find(isEmail) || notify[0];
  return {
    from: `${name} <${fromAddr}>`,
    notify,
    replyTo,
    notifyOnLead: mail.notifyOnLead !== false,
    autoReply: mail.autoReply !== false,
    signature: mail.signature || name,
    brand: name,
    configured: Boolean(import.meta.env.RESEND_API_KEY),
  };
}

/** Send an email (lead alerts, automatic replies, security notices). */
/** The public site address, for links and images in emails and PDFs. */
export const siteBase = () => ((import.meta.env.SITE_URL as string | undefined) || 'https://markmix-digital.vercel.app').replace(/\/$/, '');

export async function sendTo(opts: { to: string | string[]; subject: string; text: string; replyTo?: string; headers?: Record<string, string> }) {
  const key = import.meta.env.RESEND_API_KEY as string | undefined;
  if (!key) return { ok: false, skipped: true, error: 'RESEND_API_KEY is not set in Vercel' };
  const cfg = await mailConfig();
  // Every email also goes out as a branded HTML version of the same text (see lib/email-html.ts).
  const html = renderEmail({ text: opts.text, subject: opts.subject, siteUrl: siteBase(), brand: cfg.brand });
  const { data, error } = await new Resend(key).emails.send({
    from: cfg.from, to: Array.isArray(opts.to) ? opts.to : [opts.to], replyTo: opts.replyTo ?? cfg.replyTo, subject: opts.subject, text: opts.text, html, headers: opts.headers,
  });
  if (error) console.error('[mail]', error);
  return { ok: !error, id: data?.id, error: error?.message };
}

/** Email the people in Dashboard → Email → "Send alerts to". */
export async function sendMail(opts: { subject: string; text: string; replyTo?: string }) {
  const cfg = await mailConfig();
  return sendTo({ to: cfg.notify, subject: opts.subject, text: opts.text, replyTo: opts.replyTo });
}

// ── Cross-site requests from ctrl.lordbismark.me (the super admin dashboard) ──
const ADMIN_ORIGINS = () => ((import.meta.env.ADMIN_ORIGINS as string | undefined) || 'https://ctrl.lordbismark.me,https://lordbismark.me')
  .split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);

/** CORS headers for an allowed dashboard origin (none for anything else). */
export function corsFor(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  const ok = ADMIN_ORIGINS().includes(origin) || (import.meta.env.DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '600', Vary: 'Origin' } : {};
}
export const preflight = (request: Request) => new Response(null, { status: 204, headers: corsFor(request) });
export const corsJson = (request: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsFor(request) } });

/** The dashboard's address, for links in emails: dashboardLink('/guest'). */
export function dashboardLink(path = ''): string {
  const host = ((import.meta.env.DASHBOARD_HOST as string | undefined) || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const site = ((import.meta.env.SITE as string | undefined) || 'https://markmix-digital.vercel.app').replace(/\/$/, '');
  return host ? `https://${host}${path || '/'}` : `${site}/dashboard${path}`;
}
