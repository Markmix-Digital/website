import { useEffect, useMemo, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { siteUrl } from './hosts';
import { defaults, type DonateSettings } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import { PaystackMode } from './PaystackMode';

interface Donation {
  id: string; reference: string; project: string; name: string; email: string; message: string; anonymous: boolean;
  amount_minor: number; currency: string; status: 'pending' | 'paid' | 'failed' | 'abandoned'; paid_at: string | null; channel: string; note: string; created_at: string; test: boolean;
}
const money = (minor: number) => `GH₵${(minor / 100).toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;
const LABEL = { pending: 'Not completed', paid: 'Paid', failed: 'Failed', abandoned: 'Abandoned' } as const;
type Filter = 'paid' | 'open' | 'all';

/** Donations from the Donate page: totals per project, who gave, and a CSV for your records. */
export function Donations() {
  const [rows, setRows] = useState<Donation[] | null>(null);
  const [settings, setSettings] = useState<DonateSettings>(defaults.donate);
  const [filter, setFilter] = useState<Filter>('paid');
  const [project, setProject] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', project: 'general', amount: '', note: '' });

  const load = () => db()!.from('mm_donations').select('*').order('created_at', { ascending: false }).limit(1000).then(({ data, error }) => {
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
    setRows((data as Donation[]) ?? []);
  });
  useEffect(() => {
    load();
    db()!.from('mm_settings').select('value').eq('key', 'donate').maybeSingle().then(({ data }) => setSettings(merge(defaults.donate, data?.value ?? {}) as DonateSettings));
  }, []);

  const name = (slug: string) => settings.projects.find((p) => p.slug === slug)?.name || slug;
  // Real money only: test-mode donations never count in the totals.
  const paid = (rows ?? []).filter((d) => d.status === 'paid' && !d.test);
  const totals = useMemo(() => {
    const by: Record<string, { sum: number; n: number }> = {};
    for (const d of paid) { by[d.project] ??= { sum: 0, n: 0 }; by[d.project].sum += d.amount_minor; by[d.project].n++; }
    return by;
  }, [rows]);
  const all = paid.reduce((a, d) => a + d.amount_minor, 0);
  const month = paid.filter((d) => Date.now() - new Date(d.paid_at || d.created_at).getTime() < 30 * 864e5).reduce((a, d) => a + d.amount_minor, 0);
  const shown = (rows ?? []).filter((d) => (filter === 'all' || (filter === 'paid' ? d.status === 'paid' : d.status !== 'paid')) && (!project || d.project === project));

  function csv() {
    const head = ['Date', 'Status', 'Project', 'Amount (GHS)', 'Name', 'Email', 'Anonymous', 'Message', 'Channel', 'Reference', 'Note'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = shown.map((d) => [d.paid_at || d.created_at, LABEL[d.status], name(d.project), (d.amount_minor / 100).toFixed(2), d.name, d.email, d.anonymous ? 'yes' : 'no', d.message, d.channel, d.reference, d.note].map(esc).join(','));
    const url = URL.createObjectURL(new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `markmix-donations-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function addManual(e: Event) {
    e.preventDefault();
    const amount = Math.round(parseFloat(form.amount.replace(/[^0-9.]/g, '')) * 100);
    if (!amount || amount < 100) { setMsg({ kind: 'error', text: 'Enter an amount of at least GH₵1.' }); return; }
    const { error } = await db()!.from('mm_donations').insert({
      project: form.project, name: form.name.trim(), email: form.email.trim(), amount_minor: amount, currency: 'GHS',
      status: 'paid', paid_at: new Date().toISOString(), channel: 'manual', note: form.note.trim() || 'Added by hand',
    });
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setForm({ name: '', email: '', project: form.project, amount: '', note: '' }); setAdding(false);
    setMsg({ kind: 'ok', text: 'Donation added.' }); load();
  }
  async function remove(d: Donation) {
    if (!confirm(`Delete this ${LABEL[d.status].toLowerCase()} donation of ${money(d.amount_minor)}? This can be undone from the change log.`)) return;
    const { error } = await db()!.from('mm_donations').delete().eq('id', d.id);
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) }); else load();
  }
  const link = (slug: string) => siteUrl(`/donate?project=${slug}`).replace(/^\//, `${location.origin}/`);

  return (
    <>
      <p class="adm-muted" style="margin-bottom: 1rem">Donations from your <a href={siteUrl('/donate')} target="_blank" rel="noopener">Donate page</a>. People pay with mobile money or card in Paystack’s popup without leaving the page. Each donation is checked with Paystack before it counts, and you get an email for each one. Change the page in the <strong>Donate page</strong> tab.</p>
      <PaystackMode />
      {!settings.enabled && <p class="adm-msg error">Donations are switched off. Turn them on in the Donate page tab.</p>}
      {msg && <p class={`adm-msg ${msg.kind}`}>{msg.text}</p>}
      <div class="adm-tiles">
        <div class="adm-tile"><span class="adm-tile-n">{money(all)}</span><span class="adm-tile-l">Raised in total</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{money(month)}</span><span class="adm-tile-l">In the last 30 days</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{paid.length}</span><span class="adm-tile-l">Donations</span></div>
      </div>

      <div class="adm-card">
        <h2>By project</h2>
        <div class="adm-list">
          {settings.projects.filter((p) => p.slug).map((p) => {
            const t = totals[p.slug] ?? { sum: 0, n: 0 };
            const goal = Number(p.goal) * 100;
            return (
              <div class="adm-row" key={p.slug}>
                <div class="adm-grow">
                  <strong>{p.name}</strong> {!p.show && <span class="adm-pill st-lost">Hidden</span>}
                  <div class="adm-muted adm-small">{money(t.sum)} from {t.n} donation{t.n === 1 ? '' : 's'}{goal > 0 && ` · ${Math.min(100, Math.round((t.sum / goal) * 100))}% of ${money(goal)}`}</div>
                </div>
                <div class="adm-row-actions">
                  <button class="adm-btn sm" onClick={async () => { await navigator.clipboard.writeText(link(p.slug)).catch(() => {}); setMsg({ kind: 'ok', text: `Link to donate to ${p.name} copied.` }); }}>Copy donate link</button>
                  <button class="adm-btn sm" onClick={() => { setProject(p.slug); setFilter('all'); }}>See donations</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div class="adm-row" style="gap: .5rem; flex-wrap: wrap; margin: 1rem 0">
        <div class="adm-subtabs" role="tablist" style="margin: 0">
          {(['paid', 'open', 'all'] as Filter[]).map((f) => <button role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}>{f === 'paid' ? 'Paid' : f === 'open' ? 'Not completed' : 'All'}</button>)}
        </div>
        <select class="adm-input" style="width: auto" value={project} onChange={(e) => setProject(e.currentTarget.value)} aria-label="Project">
          <option value="">All projects</option>
          {settings.projects.filter((p) => p.slug).map((p) => <option value={p.slug}>{p.name}</option>)}
        </select>
        <button class="adm-btn sm" onClick={csv} disabled={!shown.length}>Download CSV</button>
        <button class="adm-btn sm" onClick={() => setAdding((a) => !a)}>{adding ? 'Close' : 'Add a donation by hand'}</button>
      </div>

      {adding && (
        <form class="adm-card adm-fields" onSubmit={addManual}>
          <h2>Add a donation you received another way</h2>
          <p class="adm-muted adm-small">For cash, MoMo straight to your number or a bank transfer, so your totals stay right.</p>
          <div class="adm-grid2">
            <label class="adm-field"><span>Name</span><input class="adm-input" value={form.name} onInput={(e) => setForm({ ...form, name: e.currentTarget.value })} /></label>
            <label class="adm-field"><span>Email (optional)</span><input class="adm-input" type="email" value={form.email} onInput={(e) => setForm({ ...form, email: e.currentTarget.value })} /></label>
            <label class="adm-field"><span>Project</span><select class="adm-input" value={form.project} onChange={(e) => setForm({ ...form, project: e.currentTarget.value })}>{settings.projects.filter((p) => p.slug).map((p) => <option value={p.slug}>{p.name}</option>)}</select></label>
            <label class="adm-field"><span>Amount (GH₵)</span><input class="adm-input" inputMode="decimal" required value={form.amount} onInput={(e) => setForm({ ...form, amount: e.currentTarget.value })} /></label>
          </div>
          <label class="adm-field"><span>Note</span><input class="adm-input" placeholder="MoMo to 024…, 12 Dec" value={form.note} onInput={(e) => setForm({ ...form, note: e.currentTarget.value })} /></label>
          <button class="adm-btn primary">Add donation</button>
        </form>
      )}

      {rows === null ? <p class="adm-muted">Loading…</p> : shown.length === 0 ? <div class="adm-card adm-empty"><p class="adm-muted">{rows.length ? 'Nothing here with these filters.' : 'No donations yet. Share your Donate page link to get started.'}</p></div> : (
        <div class="adm-list">
          {shown.map((d) => (
            <div class="adm-card adm-row" key={d.id}>
              <div class="adm-grow">
                <strong>{money(d.amount_minor)}</strong> · {name(d.project)} <span class={`adm-pill st-${d.status === 'paid' ? 'won' : d.status === 'pending' ? 'new' : 'lost'}`}>{LABEL[d.status]}</span>{d.test && <span class="adm-pill st-new">Test</span>}
                <div class="adm-muted adm-small">{d.name || 'No name'}{d.anonymous && ' (anonymous)'}{d.email && ` · ${d.email}`} · {fmtDate(d.paid_at || d.created_at)}{d.channel && ` · ${d.channel.replace('_', ' ')}`} · {d.reference}{d.note && ` · ${d.note}`}</div>
                {d.message && <div class="adm-small">“{d.message}”</div>}
              </div>
              <div class="adm-row-actions">
                {d.email && d.status === 'paid' && <a class="adm-btn sm" href={`mailto:${d.email}?subject=${encodeURIComponent('Thank you for your donation')}`}>Email</a>}
                {d.status !== 'paid' && <button class="adm-btn sm danger" onClick={() => remove(d)}>Delete</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
