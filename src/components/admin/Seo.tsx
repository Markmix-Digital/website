import { useEffect, useState } from 'preact/hooks';
import { db } from './db';
import type { Nav } from './AdminApp';
import { defaults } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import { siteUrl } from './hosts';
import { api } from './runtime';

type Level = 'error' | 'warn' | 'ok';
interface Issue { level: Level; text: string }
interface Row { kind: 'Page' | 'Project' | 'Site'; name: string; url: string; title: string; description: string; issues: Issue[]; open: () => void }

/** What a live page tells search engines (from /api/share-meta). */
interface Live {
  path: string; status: number; redirect?: string; error?: string; title?: string; metaDescription?: string; image?: string; robots?: string;
  canonical?: string; lang?: string; h1?: number; imagesWithoutAlt?: number; words?: number; structuredData?: boolean;
}

function titleIssues(t: string): Issue[] {
  if (!t.trim()) return [{ level: 'error', text: 'No title.' }];
  if (t.length > 60) return [{ level: 'warn', text: `Title is ${t.length} characters; Google shows about 60, so the end gets cut off.` }];
  if (t.length < 20) return [{ level: 'warn', text: `Title is short (${t.length} characters). Add a few descriptive words.` }];
  return [];
}
function descIssues(d: string): Issue[] {
  if (!d.trim()) return [{ level: 'warn', text: 'No description.' }];
  if (/…$/.test(d)) return [{ level: 'warn', text: 'The description is longer than 160 characters, so the site cuts it short with "…". Shorten it so it ends as a full sentence.' }];
  if (d.length > 160) return [{ level: 'warn', text: `Description is ${d.length} characters; keep it under 160 so it isn't cut off.` }];
  if (d.length < 70) return [{ level: 'warn', text: `Description is short (${d.length} characters). Aim for 120–160.` }];
  return [];
}

/** Pages that are mostly a form, a tool or a list: few words is normal there. */
const UTILITY = /^\/(contact|work|tools(\/.*)?|pricing)$/;

async function authed(path: string) {
  const { data } = await db()!.auth.getSession();
  const res = await fetch(api(path), { headers: data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {} });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
  return body;
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>, tick: () => void): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all([...Array(Math.min(n, items.length))].map(async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); tick(); }
  }));
  return out;
}

/**
 * Checks every published page the way search engines see it: it reads each page of the live site
 * (every address in the sitemap) and checks its title, description, main heading, pictures,
 * canonical address, share picture and indexing, plus the site-wide settings.
 */
export function Seo({ nav }: { nav: Nav }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<'problems' | 'all'>('problems');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [err, setErr] = useState('');
  const [run, setRun] = useState(0);

  useEffect(() => {
    setRows(null); setErr('');
    (async () => {
      const [settings, projects, list] = await Promise.all([
        db()!.from('mm_settings').select('key,value').eq('key', 'site').maybeSingle(),
        db()!.from('mm_projects').select('id,slug'),
        authed('/api/share-meta').catch((e) => { setErr(e.message); return { paths: [] }; }),
      ]);
      const site = merge(defaults.site, settings.data?.value ?? {}) as typeof defaults.site;
      const projectBySlug = new Map((projects.data ?? []).map((p: any) => [p.slug, p]));
      const paths: string[] = list.paths ?? [];
      setProgress({ done: 0, total: paths.length });
      let done = 0;
      const lives: Live[] = await pool(paths, 4, (path) => authed(`/api/share-meta?path=${encodeURIComponent(path)}`).catch((e) => ({ path, status: 0, error: e.message })), () => setProgress({ done: ++done, total: paths.length }));

      const out: Row[] = [];
      const siteIssues: Issue[] = [];
      if (!site.googleVerification && !site.googleVerifiedElsewhere) siteIssues.push({ level: 'warn', text: 'Google Search Console isn\'t connected. Add the code in Site & footer → search engines, or, if you verified with DNS (Cloudflare), turn on "already verified another way" there.' });
      if (!site.bingVerification && !site.bingVerifiedElsewhere) siteIssues.push({ level: 'warn', text: 'Bing Webmaster Tools isn\'t connected (it also feeds DuckDuckGo and Yahoo). Easiest: at bing.com/webmasters choose "Import from Google Search Console", then turn on "already verified another way" in Site & footer.' });
      if (!site.socials?.length) siteIssues.push({ level: 'warn', text: 'Add your social profiles so Google can link them to Markmix Digital.' });
      out.push({ kind: 'Site', name: 'Whole site', url: '/', title: site.defaultTitle, description: site.description, issues: [...siteIssues, ...descIssues(site.description)], open: () => nav.go('site') });

      for (const l of lives) {
        const path = l.path;
        const project = path.startsWith('/work/') ? projectBySlug.get(path.slice(6)) : null;
        const issues: Issue[] = [];
        if (l.error || !l.status) issues.push({ level: 'error', text: `Couldn't read the page: ${l.error || 'no answer'}.` });
        else if (l.status >= 300 && l.status < 400) issues.push({ level: 'error', text: `Listed in your sitemap but forwards to ${l.redirect || 'another page'}. Search engines want the final address.` });
        else if (l.status >= 400) issues.push({ level: 'error', text: `Listed in your sitemap but answers "${l.status === 404 ? 'not found' : `error ${l.status}`}".` });
        else {
          issues.push(...titleIssues(l.title || ''), ...descIssues(l.metaDescription || ''));
          if (/noindex/.test(l.robots || '')) issues.push({ level: 'error', text: 'Hidden from search engines (noindex) but listed in your sitemap.' });
          let canonPath = '';
          try { canonPath = new URL(l.canonical || '').pathname.replace(/\/$/, '') || '/'; } catch { /* none */ }
          if (!l.canonical) issues.push({ level: 'error', text: 'No canonical address, so Google may pick a different copy of the page.' });
          else if (canonPath !== path) issues.push({ level: 'warn', text: `Canonical address is ${l.canonical}, not this page.` });
          if (!l.h1) issues.push({ level: 'error', text: 'No main heading (H1). Every page needs one for Google and screen readers.' });
          if ((l.h1 ?? 0) > 1) issues.push({ level: 'warn', text: `${l.h1} main headings (H1). Use one, and H2/H3 for sections.` });
          if (l.imagesWithoutAlt) issues.push({ level: 'error', text: `${l.imagesWithoutAlt} picture${l.imagesWithoutAlt > 1 ? 's have' : ' has'} no description (alt text).` });
          if (!l.image) issues.push({ level: 'error', text: 'No share picture, so links to it show without an image.' });
          if (!l.structuredData) issues.push({ level: 'warn', text: 'No structured data, so Google knows less about the page.' });
          if (!l.lang) issues.push({ level: 'warn', text: 'The page doesn\'t say which language it\'s in.' });
          const w = l.words ?? 0;
          if (path !== '/' && !UTILITY.test(path) && w < 120) issues.push({ level: 'warn', text: `Only ${w} words. Pages with very little text rarely rank.` });
        }
        const open = project ? () => nav.go('work', { editId: project.id })
          : path === '/' ? () => nav.go('home')
          : path === '/services' ? () => nav.go('services')
          : path === '/work' || path.startsWith('/work/') ? () => nav.go('work')
          : path === '/pricing' ? () => nav.go('pricing')
          : path === '/about' ? () => nav.go('about')
          : path === '/contact' ? () => nav.go('contact')
          : path.startsWith('/tools') ? () => nav.go('tools')
          : () => nav.go('pages', { editId: path.slice(1) });
        out.push({ kind: project ? 'Project' : 'Page', name: (l.title || path).split(' | ')[0], url: path, title: l.title || '', description: l.metaDescription || '', issues, open });
      }

      const dupe = (key: 'title' | 'description', label: string) => {
        const seen = new Map<string, Row[]>();
        for (const r of out) { const k = r[key].trim().toLowerCase(); if (k && r.kind !== 'Site') seen.set(k, [...(seen.get(k) ?? []), r]); }
        for (const group of seen.values()) if (group.length > 1) for (const r of group) r.issues.push({ level: 'error', text: `Same ${label} as ${group.filter((g) => g !== r).map((g) => g.url).join(', ')}. Each page needs its own.` });
      };
      dupe('title', 'title'); dupe('description', 'description');
      setRows(out);
    })();
  }, [run]);

  if (!rows) return <p class="adm-muted" role="status">Reading every page of the live site… {progress.total ? `${progress.done} of ${progress.total}` : ''}</p>;
  const problems = rows.filter((r) => r.issues.some((i) => i.level !== 'ok'));
  const errors = rows.reduce((n, r) => n + r.issues.filter((i) => i.level === 'error').length, 0);
  const warns = rows.reduce((n, r) => n + r.issues.filter((i) => i.level === 'warn').length, 0);
  // Average of per-page scores: a problem costs 25 points, a suggestion 8.
  const score = Math.round(rows.reduce((n, r) => n + Math.max(0, 100 - r.issues.filter((i) => i.level === 'error').length * 25 - r.issues.filter((i) => i.level === 'warn').length * 8), 0) / Math.max(rows.length, 1));
  const shown = filter === 'problems' ? problems : rows;
  const host = siteUrl('/').replace(/^https?:\/\//, '').replace(/\/$/, '') || location.host;

  return (
    <>
      <div class="adm-tiles">
        <div class="adm-tile"><span class="adm-tile-n">{score}</span><span class="adm-tile-l">SEO score (out of 100)</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{errors}</span><span class="adm-tile-l">Problems to fix</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{warns}</span><span class="adm-tile-l">Suggestions</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{rows.length - problems.length}/{rows.length}</span><span class="adm-tile-l">Pages with no issues</span></div>
      </div>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          <button aria-pressed={filter === 'problems'} onClick={() => setFilter('problems')}>Needs attention ({problems.length})</button>
          <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Everything ({rows.length})</button>
        </div>
        <button class="adm-btn sm" onClick={() => setRun(run + 1)}>Check again</button>
        {err && <span class="adm-msg error">Couldn't load the page list: {err}</span>}
        <span class="adm-muted adm-small">Tip: <a class="adm-link" href="https://search.google.com/search-console" target="_blank" rel="noopener">Google Search Console ↗</a> shows how you actually rank.</span>
      </div>
      {shown.length === 0 ? <div class="adm-card adm-empty"><p>Everything looks good.</p></div> : (
        <ul class="adm-cards">
          {shown.map((r) => (
            <li class="adm-card">
              <div class="adm-card-head">
                <span><strong class="adm-title">{r.name}</strong><span class="adm-muted adm-small">{r.kind} · {r.url}</span></span>
                <span class="adm-actions">
                  {r.kind !== 'Site' && <a class="adm-btn sm" href={siteUrl(r.url)} target="_blank" rel="noopener">View</a>}
                  <button class="adm-btn sm primary" onClick={r.open}>Fix</button>
                </span>
              </div>
              <div class="adm-serp adm-serp-sm">
                <span class="adm-serp-url">{host}{r.url === '/' ? '' : r.url.replace(/\//g, ' › ')}</span>
                <span class="adm-serp-title">{r.title.length > 60 ? r.title.slice(0, 57) + '…' : r.title || '(no title)'}</span>
                <span class="adm-serp-desc">{(r.description.length > 160 ? r.description.slice(0, 157) + '…' : r.description) || <em>Text from the page is shown instead.</em>}</span>
              </div>
              {r.issues.length > 0 && (
                <ul class="adm-issues">
                  {r.issues.map((i) => <li class={i.level}><span aria-hidden="true">{i.level === 'error' ? '✕' : i.level === 'warn' ? '!' : 'i'}</span>{i.text}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
