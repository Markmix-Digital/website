import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Where this dashboard is running.
 *   • On markmix-digital.vercel.app/dashboard: for you and the Markmix admins you add.
 *   • Inside ctrl.lordbismark.me/md: the same dashboard, loaded by your lordbismark.me dashboard
 *     (it passes in its signed-in database connection, its address and the switch-back link).
 */
export interface Runtime {
  embedded: boolean;
  /** Path prefix for section addresses, e.g. "/md" → /md/leads. null = work it out (/dashboard or own host). */
  basePath: string | null;
  /** The Markmix website, for "View site" links, images and API calls. */
  siteOrigin: string;
  client: SupabaseClient | null;
  switchHref: string;
  switchLabel: string;
}

export const runtime: Runtime = { embedded: false, basePath: null, siteOrigin: '', client: null, switchHref: '', switchLabel: '' };

export function configure(p: Partial<Runtime>) {
  Object.assign(runtime, p, { embedded: true });
}

/** An address on the Markmix server: relative normally, absolute when running inside ctrl.lordbismark.me. */
export const api = (path: string) => (runtime.embedded ? runtime.siteOrigin + path : path);
/** A file from the Markmix website (logo etc.). */
export const asset = api;
