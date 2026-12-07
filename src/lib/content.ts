import { defaults, SETTINGS_KEYS, type SiteContent } from '../content/defaults';
import { publicClient, serviceClient } from './supabase';
import { merge } from './content-merge';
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
export const RESERVED_SLUGS = ['', 'index', 'api', 'dashboard', 'services', 'work', 'pricing', 'about', 'contact', 'tools', '404', '_astro', '_image', 'sitemap-index.xml', 'robots.txt', 'og'];

const reader = () => publicClient() ?? serviceClient();
let cache: { at: number; value: SiteContent } | null = null;

/** All site content: what's saved in the dashboard, merged over the built-in defaults. */
export async function getContent(): Promise<SiteContent> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  let saved: Record<string, unknown> = {};
  try {
    const db = reader();
    if (db) {
      const { data, error } = await db.from('mm_settings').select('key,value').in('key', SETTINGS_KEYS);
      if (error) console.error('[content] settings', error.message);
      else saved = Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
    }
  } catch (e) {
    console.error('[content] settings', e);
  }
  const value = Object.fromEntries(SETTINGS_KEYS.map((k) => [k, merge(defaults[k], saved[k])])) as unknown as SiteContent;
  cache = { at: Date.now(), value };
  return value;
}

export async function getProjects(): Promise<Project[]> {
  try {
    const db = reader();
    if (!db) return [];
    const { data, error } = await db.from('mm_projects').select('*').eq('published', true).order('sort_order').order('created_at', { ascending: false });
    if (error) { console.error('[projects]', error.message); return []; }
    return (data as Project[]) ?? [];
  } catch (e) {
    console.error('[projects]', e);
    return [];
  }
}

export async function getProject(slug: string): Promise<Project | null> {
  try {
    const db = reader();
    if (!db) return null;
    const { data } = await db.from('mm_projects').select('*').eq('slug', slug).eq('published', true).maybeSingle();
    return (data as Project) ?? null;
  } catch {
    return null;
  }
}

export async function getPage(slug: string): Promise<SitePage | null> {
  const clean = slug.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (RESERVED_SLUGS.includes(clean) || !/^[a-z0-9-]+$/.test(clean)) return null;
  try {
    const db = reader();
    if (!db) return null;
    const { data } = await db.from('mm_pages').select('*').eq('slug', clean).eq('published', true).maybeSingle();
    return (data as SitePage) ?? null;
  } catch {
    return null;
  }
}

export async function listPages(): Promise<SitePage[]> {
  try {
    const db = reader();
    if (!db) return [];
    const { data } = await db.from('mm_pages').select('slug,title,description,noindex,published,sort_order,updated_at').eq('published', true).order('sort_order');
    return (data as SitePage[]) ?? [];
  } catch {
    return [];
  }
}

/** CSS variables for the colours set in the dashboard (invalid values are ignored). */
export function themeCss(theme: SiteContent['theme']): string {
  const ok = (v: string) => (/^#[0-9a-f]{3,8}$/i.test((v || '').trim()) ? v.trim() : '');
  const block = (sel: string, c: SiteContent['theme']['dark']) => {
    const vars = [['--bg', c.bg], ['--surface', c.surface], ['--text', c.text], ['--muted', c.muted], ['--accent', c.accent]]
      .filter(([, v]) => ok(v)).map(([k, v]) => `${k}:${ok(v)}`).join(';');
    return vars ? `${sel}{${vars}}` : '';
  };
  return block(':root[data-theme="dark"]', theme.dark) + block(':root[data-theme="light"]', theme.light);
}

/** Small helper for links that leave the site. */
export const isExternal = (href: string) => /^https?:\/\//.test(href);
