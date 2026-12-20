import { defaults, SETTINGS_KEYS, type SiteContent } from '../content/defaults';
import { publicClient, serviceClient } from './supabase';
import { merge } from './content-merge';
import { inPreview } from './preview-scope';
export { merge };

export interface Project {
  id: string;
  results?: { value: string; label: string }[];
  seo_title?: string;
  seo_description?: string;
  noindex?: boolean;
  slug: string;
  title: string;
  category: string;
  client: string;
  year: string;
  summary: string;
  body: string;
  cover_url: string;
  gallery: string[];
  tags: string[];
  link_url: string;
  link_label: string;
  featured: boolean;
  published: boolean;
  sort_order: number;
  updated_at?: string;
}

export interface SitePage {
  slug: string;
  seo_title?: string;
  og_image?: string;
  title: string;
  description: string;
  body: string;
  published: boolean;
  noindex: boolean;
  sort_order: number;
  updated_at?: string;
}

/** Addresses that belong to code, so a dashboard page can't take them. */
export const RESERVED_SLUGS = ['', 'index', 'api', 'dashboard', 'services', 'work', 'pricing', 'about', 'contact', 'tools', 'donate', '404', '_astro', '_image', 'sitemap-index.xml', 'robots.txt', 'og'];

const reader = () => publicClient() ?? serviceClient();
let cache: { at: number; value: SiteContent } | null = null;

/**
 * When the database doesn't answer, pages use the last version this server read successfully,
 * never the built-in defaults, an empty Work list or a "not found". Otherwise visitors (and the
 * page cache) could get default text or missing pages. With nothing read yet, the page fails and
 * Vercel keeps serving its previous good copy; a build fails instead of publishing defaults.
 */
class DatabaseDown extends Error {}
const lastGood = {
  settings: null as SiteContent | null,
  projects: null as Project[] | null,
  project: new Map<string, Project | null>(),
  page: new Map<string, SitePage | null>(),
  pages: null as SitePage[] | null,
};
function fallback<T>(what: string, e: unknown, last: T | null | undefined, known: boolean): T {
  console.error(`[content] ${what}`, e);
  if (known) return last as T;
  throw new Error(`${what} could not be read from the database`);
}

/** All site content: what's saved in the dashboard, merged over the built-in defaults. */
export async function getContent(opts: { preview?: boolean } = {}): Promise<SiteContent> {
  const preview = opts.preview || inPreview();
  if (!preview && cache && Date.now() - cache.at < 15_000) return cache.value;
  let saved: Record<string, unknown> = {};
  const savedAt: Record<string, string> = {};
  try {
    const db = reader();
    if (db) {
      const { data, error } = await db.from('mm_settings').select('key,value,updated_at').in('key', SETTINGS_KEYS);
      if (error) throw new DatabaseDown(error.message);
      for (const r of (data ?? []) as { key: string; value: unknown; updated_at: string }[]) { saved[r.key] = r.value; savedAt[r.key] = r.updated_at; }
    }
    if (preview) saved = { ...saved, ...(await loadDrafts('settings:', savedAt)) };
  } catch (e) {
    if (reader()) return fallback('Site settings', e, lastGood.settings, !!lastGood.settings);
    console.error('[content] settings', e);
  }
  const value = Object.fromEntries(SETTINGS_KEYS.map((k) => [k, merge(defaults[k], saved[k])])) as unknown as SiteContent;
  if (!preview) { cache = { at: Date.now(), value }; lastGood.settings = value; }
  return value;
}

/**
 * Unsaved drafts from the dashboard's Preview (mm_drafts), keyed by what follows the prefix. A draft
 * only counts while it is newer than the saved version, so an old preview never hides newer work.
 */
export async function loadDrafts(prefix: string, savedAt: Record<string, string | null | undefined> = {}): Promise<Record<string, unknown>> {
  const db = serviceClient();
  if (!db) return {};
  const { data } = await db.from('mm_drafts').select('key,value,updated_at').like('key', `${prefix}%`);
  const fresh = (data ?? []).filter((r: { key: string; updated_at: string | null }) => {
    const saved = savedAt[r.key.slice(prefix.length)];
    return !saved || !r.updated_at || new Date(r.updated_at).getTime() > new Date(saved).getTime();
  });
  return Object.fromEntries(fresh.map((r: { key: string; value: unknown }) => [r.key.slice(prefix.length), r.value]));
}

export async function getProjects(): Promise<Project[]> {
  try {
    const db = reader();
    if (!db) return [];
    const { data, error } = await db.from('mm_projects').select('*').eq('published', true).order('sort_order').order('created_at', { ascending: false });
    if (error) throw new DatabaseDown(error.message);
    lastGood.projects = (data as Project[]) ?? [];
    return lastGood.projects;
  } catch (e) {
    return fallback('Projects', e, lastGood.projects, !!lastGood.projects);
  }
}

export async function getProject(slug: string): Promise<Project | null> {
  try {
    const db = reader();
    if (!db) return null;
    const preview = inPreview();
    const admin = preview ? serviceClient() : null;
    let q = (admin ?? db).from('mm_projects').select('*').eq('slug', slug);
    if (!admin) q = q.eq('published', true);
    const { data, error } = await q.maybeSingle();
    if (error) throw new DatabaseDown(error.message);
    if (admin) {
      const saved = data as Project | null;
      const draft = (await loadDrafts(`project:${saved?.id ?? slug}`, { '': saved?.updated_at }))[''] as Project | undefined;
      return draft ? ({ ...(saved ?? {}), ...draft } as Project) : saved;
    }
    lastGood.project.set(slug, (data as Project) ?? null);
    return (data as Project) ?? null;
  } catch (e) {
    return fallback(`Project ${slug}`, e, lastGood.project.get(slug), lastGood.project.has(slug));
  }
}

export async function getPage(slug: string): Promise<SitePage | null> {
  const clean = slug.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (RESERVED_SLUGS.includes(clean) || !/^[a-z0-9-]+$/.test(clean)) return null;
  try {
    const db = reader();
    if (!db) return null;
    const preview = inPreview();
    const admin = preview ? serviceClient() : null;
    let q = (admin ?? db).from('mm_pages').select('*').eq('slug', clean);
    if (!admin) q = q.eq('published', true);
    const { data, error } = await q.maybeSingle();
    if (error) throw new DatabaseDown(error.message);
    if (admin) {
      const saved = data as SitePage | null;
      const draft = (await loadDrafts(`page:${clean}`, { '': saved?.updated_at }))[''] as SitePage | undefined;
      return draft ? ({ ...(saved ?? {}), ...draft, slug: clean } as SitePage) : saved; // hidden pages show in previews
    }
    lastGood.page.set(clean, (data as SitePage) ?? null);
    return (data as SitePage) ?? null;
  } catch (e) {
    return fallback(`Page /${clean}`, e, lastGood.page.get(clean), lastGood.page.has(clean));
  }
}

export async function listPages(): Promise<SitePage[]> {
  try {
    const db = reader();
    if (!db) return [];
    const { data, error } = await db.from('mm_pages').select('slug,title,description,noindex,published,sort_order,updated_at').eq('published', true).order('sort_order');
    if (error) throw new DatabaseDown(error.message);
    lastGood.pages = (data as SitePage[]) ?? [];
    return lastGood.pages;
  } catch (e) {
    return fallback('The list of pages', e, lastGood.pages, !!lastGood.pages);
  }
}

// ── Contrast helpers: keep buttons and accent text readable (WCAG AA 4.5:1) whatever colour is picked ──
const rgbOf = (h: string) => { let x = h.replace('#', ''); if (x.length === 3) x = [...x].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); };
const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** Mix `c` toward `to` until it reaches 4.6:1 against `against`. */
function readable(c: number[], to: number[], against: number[]) {
  for (let t = 0; t <= 1.0001; t += 0.04) { const m = c.map((v, i) => v + (to[i] - v) * t); if (contrast(m, against) >= 4.6) return toHex(m); }
  return toHex(to);
}

/** CSS variables for the colours set in the dashboard (invalid values are ignored). */
export function themeCss(theme: SiteContent['theme']): string {
  const ok = (v: string) => (/^#[0-9a-f]{3,8}$/i.test((v || '').trim()) ? v.trim() : '');
  const block = (sel: string, c: SiteContent['theme']['dark'], dark: boolean) => {
    const extra: string[][] = [];
    if (ok(c.accent) && ok(c.accent).length <= 7) {
      // Accent text often sits on a lightly tinted card (surface + 14% accent), so check against that.
      const surf = rgbOf(ok(c.surface) && ok(c.surface).length <= 7 ? ok(c.surface) : dark ? '#0e1322' : '#faf8f4');
      const acc = rgbOf(ok(c.accent)), bg = surf.map((v, i) => v + (acc[i] - v) * 0.14);
      extra.push(['--accent-fill', readable(acc, [0, 0, 0], [255, 255, 255])]);
      extra.push(['--accent-text', readable(acc, dark ? [255, 255, 255] : [0, 0, 0], bg)]);
    }
    const vars = [['--bg', c.bg], ['--surface', c.surface], ['--text', c.text], ['--muted', c.muted], ['--accent', c.accent]]
      .filter(([, v]) => ok(v)).map(([k, v]) => `${k}:${ok(v)}`).concat(extra.map(([k, v]) => `${k}:${v}`)).join(';');
    return vars ? `${sel}{${vars}}` : '';
  };
  return block(':root[data-theme="dark"]', theme.dark, true) + block(':root[data-theme="light"]', theme.light, false);
}

/** Small helper for links that leave the site. */
export const isExternal = (href: string) => /^https?:\/\//.test(href);
