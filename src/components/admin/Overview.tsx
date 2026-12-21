import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate } from './db';
import { siteUrl } from './hosts';
import { api } from './runtime';
import type { Nav, Role } from './AdminApp';
import { RecentChanges } from './ChangeLog';

interface LeadRow { id: string; name: string; project_type: string; budget: string; status: string; created_at: string }

/** Home of the dashboard: how many requests came in, the newest ones, and shortcuts. */
export function Overview({ nav, role }: { nav: Nav; role: Role | null }) {
  const [stats, setStats] = useState<{ new: number; open: number; won: number; month: number; projects: number } | null>(null);
  const [recent, setRecent] = useState<LeadRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const s = db()!;
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const c = (q: any) => q.then((r: any) => { if (r.error) throw r.error; return r.count ?? 0; });
    const head = () => s.from('mm_leads').select('id', { count: 'exact', head: true });
    Promise.all([
      c(head().eq('status', 'new')),
      c(head().in('status', ['new', 'contacted', 'proposal'])),
      c(head().eq('status', 'won')),
      c(head().gte('created_at', monthStart.toISOString()).neq('status', 'spam')),
      c(s.from('mm_projects').select('id', { count: 'exact', head: true }).eq('published', true)),
    ]).then(([n, open, won, month, projects]) => setStats({ new: n, open, won, month, projects }))
      .catch((e) => setError(/does not exist|schema cache/i.test(e.message) ? 'The Markmix tables are missing. In Supabase → SQL Editor, run supabase/markmix.sql (see SETUP.md).' : e.message));
    s.from('mm_leads').select('id,name,project_type,budget,status,created_at').neq('status', 'spam').order('created_at', { ascending: false }).limit(6)
      .then(({ data }) => setRecent((data as LeadRow[]) ?? []));
  }, []);

  const tile = (n: number | undefined, label: string, go?: () => void) => (
    <button class="adm-tile" onClick={go} disabled={!go}>
      <span class="adm-tile-n">{n ?? '…'}</span><span class="adm-tile-l">{label}</span>
    </button>
  );

  return (
    <>
      {error && <p class="adm-msg error">{error}</p>}
      {role === 'super' && <LaunchChecklist nav={nav} />}
      <div class="adm-tiles">
        {tile(stats?.new, 'New requests', () => nav.go('leads'))}
        {tile(stats?.open, 'Open (not closed yet)', () => nav.go('leads'))}
        {tile(stats?.month, 'Requests this month', () => nav.go('leads'))}
        {tile(stats?.won, 'Won', () => nav.go('leads'))}
        {tile(stats?.projects, 'Projects on the site', () => nav.go('work'))}
      </div>

      <section class="adm-card">
        <div class="adm-card-head"><h2>Latest quote requests</h2><button class="adm-btn sm" onClick={() => nav.go('leads')}>All leads</button></div>
        {recent === null ? <p class="adm-muted">Loading…</p> : recent.length === 0 ? (
          <p class="adm-muted">No requests yet. They’ll appear here when someone fills in the form on <a class="adm-link" href={siteUrl('/contact')} target="_blank" rel="noopener">/contact</a>.</p>
        ) : (
          <div class="adm-table-wrap"><table class="adm-table">
            <thead><tr><th>Who</th><th>Needs</th><th>Budget</th><th>Status</th><th>Received</th></tr></thead>
            <tbody>{recent.map((l) => (
              <tr key={l.id} class="adm-linkish" onClick={() => nav.go('leads', { editId: l.id })}>
                <td><strong>{l.name}</strong></td><td>{l.project_type || '—'}</td><td>{l.budget || '—'}</td>
                <td><span class={`adm-pill st-${l.status}`}>{l.status}</span></td><td class="adm-muted adm-small">{fmtDate(l.created_at)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      <section class="adm-card">
        <h2>Quick edits</h2>
        <div class="adm-actions">
          <button class="adm-btn" onClick={() => nav.go('work', { editId: 'new' })}>Add a project</button>
          <button class="adm-btn" onClick={() => nav.go('home')}>Edit the homepage</button>
          <button class="adm-btn" onClick={() => nav.go('pricing')}>Update prices</button>
          {role === 'super' && <button class="adm-btn" onClick={() => nav.go('site')}>Contact details</button>}
          {role === 'super' && <button class="adm-btn" onClick={() => nav.go('admins')}>Manage admins</button>}
          <a class="adm-btn" href={siteUrl('/')} target="_blank" rel="noopener">View the site ↗</a>
        </div>
      </section>

      <LeadSources />
      {role === 'super' && <RecentChanges nav={nav} />}
      {role === 'admin' && (
        <section class="adm-card">
          <h2>Your access</h2>
          <p class="adm-muted">You can edit all the website content, projects, pages, media and leads. The owner looks after the core settings (site name, menu, colours and email), and every change is saved in a log so nothing is ever lost.</p>
        </section>
      )}
    </>
  );
}

/** Where quote requests came from in the last 90 days (Google, Instagram, lordbismark.me…). */
function LeadSources() {
  const [rows, setRows] = useState<[string, number, number][] | null>(null);
  useEffect(() => {
    const since = new Date(Date.now() - 90 * 864e5).toISOString();
    db()!.from('mm_leads').select('channel,status').gte('created_at', since).neq('status', 'spam').then(({ data }) => {
      const m = new Map<string, [number, number]>();
      for (const r of (data as { channel: string; status: string }[]) ?? []) {
        const k = r.channel || 'Before tracking started';
        const v = m.get(k) ?? [0, 0];
        v[0]++; if (r.status === 'won') v[1]++;
        m.set(k, v);
      }
      setRows([...m].map(([k, [n, w]]) => [k, n, w] as [string, number, number]).sort((a, b) => b[1] - a[1]));
    });
  }, []);
  const max = Math.max(1, ...(rows ?? []).map((r) => r[1]));
  return (
    <section class="adm-card">
      <h2>Where leads come from</h2>
      <p class="adm-muted adm-small">Last 90 days. Add <code>?utm_source=instagram&amp;utm_campaign=december</code> to links you share to see campaigns here.</p>
      {rows === null ? <p class="adm-muted">Loading…</p> : rows.length === 0 ? <p class="adm-muted">No quote requests in the last 90 days.</p> : (
        <ul class="adm-bars">
          {rows.map(([k, n, w]) => (
            <li><span class="adm-bar-label">{k}</span><span class="adm-bar"><span style={`width:${Math.round((n / max) * 100)}%`} /></span><span class="adm-bar-n">{n}{w > 0 && <small> · {w} won</small>}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}


/** "Get ready for clients": what's still missing before Markmix looks finished. Each item opens the place to fix it. */
function LaunchChecklist({ nav }: { nav: Nav }) {
  type Item = { done: boolean; label: string; hint: string; go: () => void; optional?: boolean };
  const [items, setItems] = useState<Item[] | null>(null);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('mm-launch-hidden') === '1'; } catch { return false; } });
  useEffect(() => {
    if (hidden) return;
    const s = db()!;
    Promise.all([
      s.from('mm_settings').select('key,value').in('key', ['site', 'about', 'testimonials', 'pricing']),
      s.from('mm_projects').select('id', { count: 'exact', head: true }).eq('published', true),
      fetch(api('/api/health')).then((r) => r.json()).catch(() => ({})),
    ]).then(([settings, projects, health]: any[]) => {
      const v: Record<string, any> = Object.fromEntries((settings.data ?? []).map((r: any) => [r.key, r.value ?? {}]));
      const site = v.site ?? {}, about = v.about ?? {}, f = health?.features ?? {};
      const socials = (site.socials ?? []).filter((x: any) => x?.href);
      const quotes = (v.testimonials?.items ?? []).filter((t: any) => t?.permission && t?.quote);
      setItems([
        { done: !!site.email, label: 'Contact email', hint: 'Where clients can reach you (Site & footer).', go: () => nav.go('site') },
        { done: !!site.whatsapp, label: 'WhatsApp number', hint: 'Turns on the WhatsApp button on every page.', go: () => nav.go('site') },
        { done: socials.length >= 2 && !!v.site?.socials, label: 'Social profiles', hint: 'Instagram, LinkedIn… (handle: markmixhq). Shown in the footer.', go: () => nav.go('site') },
        { done: !!about.story && !!about.founderBio, label: 'About: your story and bio', hint: 'In your own words, with your photo.', go: () => nav.go('about') },
        { done: (projects.count ?? 0) >= 3, label: `3 projects on the site (${projects.count ?? 0} now)`, hint: 'Work → “Add ready-written projects”, check them, then show them.', go: () => nav.go('work') },
        { done: quotes.length >= 1, label: 'At least one testimonial', hint: 'Ask your first (founding) client; tick “client said yes”.', go: () => nav.go('testimonials') },
        { done: !!v.pricing, label: 'Prices checked', hint: 'Review packages, discount and deposit, then save.', go: () => nav.go('pricing') },
        { done: !!f.payments_paystack, label: 'Paystack payments', hint: 'Add PAYSTACK_TEST_SECRET_KEY and PAYSTACK_LIVE_SECRET_KEY in Vercel (SETUP.md).', go: () => nav.go('payments') },
        { done: !!f.scheduled_emails, label: 'Daily and weekly emails', hint: 'Add CRON_SECRET in Vercel and GitHub (SETUP.md).', go: () => nav.go('mail') },
        { done: !!site.googleVerification, label: 'Google Search Console', hint: 'Paste the verification code in Site & footer.', go: () => nav.go('site') },
        { done: !!site.googleBusinessUrl, label: 'Google Business Profile', hint: 'Optional: an online business with no address.', go: () => nav.go('site'), optional: true },
      ]);
    });
  }, [hidden]);
  if (hidden || !items) return null;
  const needed = items.filter((i) => !i.optional);
  const doneCount = needed.filter((i) => i.done).length;
  if (doneCount === needed.length) return null;
  const hide = () => { try { localStorage.setItem('mm-launch-hidden', '1'); } catch { /* ignore */ } setHidden(true); };
  return (
    <section class="adm-card adm-launch">
      <div class="adm-card-head">
        <h2>Get ready for clients <span class="adm-muted adm-small">{doneCount} of {needed.length} done</span></h2>
        <button class="adm-btn sm" onClick={hide}>Hide</button>
      </div>
      <div class="adm-bar" aria-hidden="true"><span style={`width:${Math.round((doneCount / needed.length) * 100)}%`} /></div>
      <ul class="adm-checklist">
        {items.map((i) => (
          <li key={i.label} class={i.done ? 'done' : ''}>
            <span class="adm-check-mark" aria-hidden="true">{i.done ? '✓' : ''}</span>
            <span class="adm-grow"><strong>{i.label}</strong>{i.optional && <span class="adm-muted"> (optional)</span>}{!i.done && <span class="adm-muted adm-small"> · {i.hint}</span>}</span>
            {!i.done && <button class="adm-btn sm" onClick={i.go}>Fix</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
