import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { siteUrl } from './hosts';

interface View { day: string; path: string; referrer: string; views: number }

/** Dashboard → Visitors: page views counted on the Markmix site (no cookies, no personal data). */
export function Visitors() {
  const [range, setRange] = useState(30);
  const [rows, setRows] = useState<View[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(null);
    const since = new Date(Date.now() - (range - 1) * 864e5).toISOString().slice(0, 10);
    (async () => {
      const all: View[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db()!.from('mm_page_views').select('day,path,referrer,views').gte('day', since).range(from, from + 999);
        if (error) { setError(friendlyError(error.message)); break; }
        all.push(...((data as View[]) ?? []));
        if (!data || data.length < 1000) break;
      }
      setRows(all);
    })();
  }, [range]);

  if (rows === null) return <p class="adm-muted">Loading…</p>;

  const days: { day: string; views: number }[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    days.push({ day: d, views: rows.filter((r) => r.day === d).reduce((s, r) => s + r.views, 0) });
  }
  const total = days.reduce((s, d) => s + d.views, 0);
  const max = Math.max(1, ...days.map((d) => d.views));
  const top = (key: 'path' | 'referrer') => {
    const m = new Map<string, number>();
    for (const r of rows) if (key === 'path' || r.referrer) m.set(r[key], (m.get(r[key]) ?? 0) + r.views);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10);
  };
  const today = days.at(-1)?.views ?? 0;
  const W = 720, H = 160, bw = W / days.length;

  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Range">
          {[7, 30, 90].map((n) => <button aria-pressed={range === n} onClick={() => setRange(n)}>{n} days</button>)}
        </div>
        <span class="adm-muted adm-small">Counted without cookies or IP addresses. Bots are ignored.</span>
      </div>
      {error && <p class="adm-msg error">{error}</p>}
      <div class="adm-tiles adm-tiles-3">
        <div class="adm-tile"><span class="adm-tile-n">{total.toLocaleString()}</span><span class="adm-tile-l">Page views ({range} days)</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{today.toLocaleString()}</span><span class="adm-tile-l">Today</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{Math.round(total / range).toLocaleString()}</span><span class="adm-tile-l">Daily average</span></div>
      </div>
      <section class="adm-card" style="margin-bottom:1rem">
        <h2>Views per day</h2>
        <svg class="adm-chart" viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label={`Page views per day over the last ${range} days, ${total} in total`}>
          {days.map((d, i) => {
            const h = (d.views / max) * H;
            return (
              <g>
                <rect x={i * bw + 1} y={H - h} width={Math.max(1, bw - 2)} height={Math.max(h, d.views ? 2 : 0)} rx="2" fill="var(--gold)"><title>{`${d.day}: ${d.views} views`}</title></rect>
              </g>
            );
          })}
          <line x1="0" y1={H + 0.5} x2={W} y2={H + 0.5} stroke="var(--border)" />
          <text x="0" y={H + 16} fill="var(--muted2)" font-size="11">{days[0]?.day.slice(5)}</text>
          <text x={W} y={H + 16} fill="var(--muted2)" font-size="11" text-anchor="end">{days.at(-1)?.day.slice(5)}</text>
        </svg>
      </section>
      <div class="adm-cols">
        <section class="adm-card"><h2>Top pages</h2><Bars items={top('path')} empty="No views yet." /></section>
        <section class="adm-card"><h2>Top referrers</h2><Bars items={top('referrer')} empty="No referrers yet. Visitors arrived directly or from links that hide the source." /></section>
      </div>
    </>
  );
}

function Bars({ items, empty }: { items: [string, number][]; empty: string }) {
  if (!items.length) return <p class="adm-muted">{empty}</p>;
  const max = items[0][1];
  return (
    <ul class="adm-bars">
      {items.map(([k, v]) => (
        <li><span class="adm-bar" style={`width:${Math.max(4, (v / max) * 100)}%`} /><span class="adm-bar-k" title={k}>{k}</span><span class="adm-bar-v">{v.toLocaleString()}</span></li>
      ))}
    </ul>
  );
}

interface Sub { id: string; email: string; status: string; created_at: string; confirmed_at: string | null }

