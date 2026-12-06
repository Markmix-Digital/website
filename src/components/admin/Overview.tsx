import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate } from './db';
import { siteUrl } from './hosts';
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
