// Scheduled emails (daily lead reminders, Monday summary). Called by GitHub Actions
// (.github/workflows/scheduled.yml) with the CRON_SECRET shared between GitHub and Vercel.
import { timingSafeEqual } from 'node:crypto';

export function cronAllowed(request: Request): boolean {
  const secret = ((import.meta.env.CRON_SECRET as string | undefined) || '').trim();
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (secret.length < 16 || !got) return false;
  const a = Buffer.from(secret), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const unauthorized = () => new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
export const done = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
