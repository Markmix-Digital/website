import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import type { Nav } from './AdminApp';
import { api } from './runtime';
import { defaults, type PricingSettings } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import { priceView, fmt } from '../../lib/pricing';

export interface Lead {
  id: string; name: string; company: string; email: string; phone: string; project_type: string; budget: string;
  timeline: string; message: string; source: string; status: string; notes: string; created_at: string; updated_at: string;
  channel?: string; landing_page?: string; referrer?: string; utm_source?: string; utm_medium?: string; utm_campaign?: string;
}
const STATUSES: [string, string][] = [['new', 'New'], ['contacted', 'Contacted'], ['proposal', 'Proposal sent'], ['won', 'Won'], ['lost', 'Lost'], ['spam', 'Spam']];
const label = (s: string) => STATUSES.find(([k]) => k === s)?.[1] ?? s;

/** Quote requests from the contact form: a small sales pipeline. */
export function Leads({ nav, focusId }: { nav: Nav; focusId?: string }) {
  const [rows, setRows] = useState<Lead[] | null>(null);
  const [filter, setFilter] = useState<'open' | string>('open');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(focusId ?? null);
  const [msg, setMsg] = useState('');

  const load = () => db()!.from('mm_leads').select('*').order('created_at', { ascending: false }).limit(500)
    .then(({ data, error }) => { if (error) setMsg(friendlyError(error.message)); setRows((data as Lead[]) ?? []); });
  const [pricing, setPricing] = useState<PricingSettings>(defaults.pricing);
  useEffect(() => {
    load();
    db()!.from('mm_settings').select('value').eq('key', 'pricing').maybeSingle().then(({ data }) => setPricing(merge(defaults.pricing, data?.value ?? {}) as PricingSettings));
  }, []);

  async function update(id: string, patch: Partial<Lead>) {
    setRows((r) => r && r.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    const { error } = await db()!.from('mm_leads').update(patch).eq('id', id);
    if (error) setMsg(friendlyError(error.message));
    nav.refreshCounts();
  }
  async function remove(l: Lead) {
    if (!confirm(`Delete the request from ${l.name}? This can’t be undone.`)) return;
    const { error } = await db()!.from('mm_leads').delete().eq('id', l.id);
    if (error) { setMsg(friendlyError(error.message)); return; }
    setRows((r) => r && r.filter((x) => x.id !== l.id)); setOpen(null); nav.refreshCounts();
  }
  function exportCsv() {
    const cols: (keyof Lead)[] = ['created_at', 'status', 'name', 'company', 'email', 'phone', 'project_type', 'budget', 'timeline', 'message', 'notes', 'channel', 'utm_campaign', 'landing_page', 'referrer'];
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...(rows ?? []).map((l) => cols.map((c) => cell(l[c])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `markmix-leads-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }

  const counts = Object.fromEntries(STATUSES.map(([k]) => [k, (rows ?? []).filter((l) => l.status === k).length]));
  const needle = q.trim().toLowerCase();
  const shown = (rows ?? []).filter((l) =>
    (filter === 'all' ? true : filter === 'open' ? ['new', 'contacted', 'proposal'].includes(l.status) : l.status === filter) &&
    (!needle || `${l.name} ${l.company} ${l.email} ${l.phone} ${l.project_type} ${l.message}`.toLowerCase().includes(needle)));

  return (
    <>
      {msg && <p class="adm-msg error">{msg}</p>}
      <div class="adm-toolbar">
        <div class="adm-seg" role="tablist">
          {[['open', `Open (${counts.new + counts.contacted + counts.proposal || 0})`], ...STATUSES.map(([k, v]) => [k, `${v} (${counts[k] || 0})`]), ['all', 'All']].map(([k, v]) => (
            <button role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}>{v}</button>
          ))}
        </div>
        <input class="adm-input adm-search" type="search" placeholder="Search name, email, message…" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <button class="adm-btn sm" onClick={exportCsv} disabled={!rows?.length}>Export CSV</button>
      </div>

      {rows === null ? <p class="adm-muted">Loading…</p> : shown.length === 0 ? (
        <div class="adm-card adm-empty"><p class="adm-muted">{rows.length ? 'Nothing matches.' : 'No quote requests yet. When someone sends the form on /contact, it lands here and you get an email.'}</p></div>
      ) : (
        <div class="adm-list">
          {shown.map((l) => <LeadCard key={l.id} lead={l} open={open === l.id} toggle={() => setOpen(open === l.id ? null : l.id)} update={(p) => update(l.id, p)} remove={() => remove(l)} requestPayment={() => nav.go('payments', { editId: `new:${l.id}` })} pricing={pricing} reload={load} />)}
        </div>
      )}
    </>
  );
}

function LeadCard({ lead: l, open, toggle, update, remove, requestPayment, pricing, reload }: { lead: Lead; open: boolean; toggle: () => void; update: (p: Partial<Lead>) => void; remove: () => void; requestPayment: () => void; pricing: PricingSettings; reload: () => void }) {
  const [notes, setNotes] = useState(l.notes ?? '');
  // "Send deposit link": packages with a price, the one the client picked first.
  const offers = { ...defaults.pricing.offers, ...(pricing.offers ?? {}) };
  const priced = (pricing.oneTime ?? []).map((p) => ({ p, v: priceView(p, 'one-time', { ...pricing, offers }) })).filter((x) => x.v.pay);
  const match = priced.find((x) => x.p.name.toLowerCase() === (l.project_type || '').toLowerCase());
  const [pkg, setPkg] = useState(match?.p.name ?? priced[0]?.p.name ?? '');
  const [dep, setDep] = useState<{ busy?: boolean; ok?: string; err?: string }>({});
  const chosen = priced.find((x) => x.p.name === pkg);
  /** Branded proposal PDF for the chosen package: shared straight to WhatsApp etc. on phones, downloaded on computers. */
  async function proposal() {
    if (!chosen) return;
    setDep({ busy: true });
    const { data } = await db()!.auth.getSession();
    const res = await fetch(api(`/api/docs/proposal?lead=${encodeURIComponent(l.id)}&package=${encodeURIComponent(chosen.p.name)}`), { headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` } });
    if (!res.ok) { const out = await res.json().catch(() => ({})); setDep({ err: out.error || 'Couldn’t make the proposal.' }); return; }
    const blob = await res.blob();
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')?.[1] || 'Markmix-Proposal.pdf';
    const file = new File([blob], name, { type: 'application/pdf' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (matchMedia('(pointer: coarse)').matches && nav.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); setDep({ ok: 'Proposal shared.' }); return; } catch { /* closed: fall back to download */ }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setDep({ ok: `Proposal downloaded (${name}). It includes the deposit payment link. Send it by WhatsApp or email.` });
    reload();
  }
  async function sendDeposit() {
    if (!chosen) return;
    const amt = chosen.v.deposit ?? chosen.v.pay!;
    if (!confirm(`Email ${l.email} a payment link for ${pricing.currency} ${fmt(amt)} (${chosen.p.name}${chosen.v.deposit ? `, ${chosen.v.depositPercent}% deposit` : ''})?`)) return;
    setDep({ busy: true });
    const { data } = await db()!.auth.getSession();
    const res = await fetch(api('/api/payments/deposit'), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: JSON.stringify({ lead_id: l.id, package: chosen.p.name }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { setDep({ err: out.error || 'Couldn’t send it.' }); return; }
    setDep(out.emailed === false ? { err: out.error || 'The link was made but the email didn’t send. Copy it from Payments.' } : { ok: `Deposit link emailed to ${l.email}. You’ll get an email when it’s paid (see Payments).` });
    reload();
  }
  const wa = l.phone ? `https://wa.me/${l.phone.replace(/\D/g, '').replace(/^0/, '233')}` : '';
  const first = l.name.split(' ')[0];
  const mail = `mailto:${l.email}?subject=${encodeURIComponent(`Your ${l.project_type || 'project'} request — Markmix Digital`)}&body=${encodeURIComponent(`Hi ${first},\n\nThanks for reaching out about your ${(l.project_type || 'project').toLowerCase()}.\n\n`)}`;
  return (
    <article class={`adm-card adm-lead${l.status === 'new' ? ' is-new' : ''}`}>
      <button class="adm-lead-head" aria-expanded={open} onClick={toggle}>
        <span class="adm-lead-who"><strong>{l.name}</strong>{l.company && <span class="adm-muted"> · {l.company}</span>}</span>
        <span class="adm-lead-what">{[l.project_type, l.budget].filter(Boolean).join(' · ')}{l.channel && <span class="adm-chan"> · via {l.channel}</span>}</span>
        <span class={`adm-pill st-${l.status}`}>{label(l.status)}</span>
        <span class="adm-muted adm-small">{fmtDate(l.created_at)}</span>
      </button>
      {open && (
        <div class="adm-lead-body">
          <dl class="adm-dl">
            <dt>Email</dt><dd><a class="adm-link" href={`mailto:${l.email}`}>{l.email}</a></dd>
            {l.phone && <><dt>Phone</dt><dd><a class="adm-link" href={`tel:${l.phone.replace(/\s/g, '')}`}>{l.phone}</a></dd></>}
            {l.timeline && <><dt>Timeline</dt><dd>{l.timeline}</dd></>}
            {l.budget && <><dt>Budget</dt><dd>{l.budget}</dd></>}
            {l.channel && <><dt>Came from</dt><dd>{l.channel}{l.utm_campaign && ` · campaign “${l.utm_campaign}”`}{l.utm_medium && ` · ${l.utm_medium}`}</dd></>}
            {l.landing_page && <><dt>First page</dt><dd>{l.landing_page}</dd></>}
            {l.referrer && <><dt>Link from</dt><dd class="adm-break">{l.referrer}</dd></>}
          </dl>
          <p class="adm-lead-msg">{l.message}</p>
          <div class="adm-actions">
            <a class="adm-btn primary sm" href={mail}>Reply by email</a>
            {wa && <a class="adm-btn sm" href={wa} target="_blank" rel="noopener">WhatsApp</a>}
            <label class="adm-inline">Status&nbsp;
              <select class="adm-input" value={l.status} onChange={(e) => update({ status: e.currentTarget.value })}>
                {STATUSES.map(([k, v]) => <option value={k}>{v}</option>)}
              </select>
            </label>
            <button class="adm-btn sm" onClick={requestPayment} title="Make a payment request with any amount">Custom payment…</button>
            <button class="adm-btn sm danger" onClick={remove}>Delete</button>
          </div>
          {priced.length > 0 && (
            <div class="adm-deposit">
              <label class="adm-inline">Package&nbsp;
                <select class="adm-input" value={pkg} onChange={(e) => setPkg(e.currentTarget.value)}>
                  {priced.map((x) => <option value={x.p.name}>{x.p.name}: {pricing.currency} {fmt(x.v.pay!)}{x.v.discountPercent ? ` (−${x.v.discountPercent}%)` : ''}</option>)}
                </select>
              </label>
              <button class="adm-btn sm primary" disabled={dep.busy || !chosen} onClick={sendDeposit}>
                {dep.busy ? 'Sending…' : chosen ? `Send ${chosen.v.deposit ? 'deposit' : 'payment'} link (${pricing.currency} ${fmt(chosen.v.deposit ?? chosen.v.pay!)})` : 'Send deposit link'}
              </button>
              <button class="adm-btn sm" disabled={dep.busy || !chosen} onClick={proposal} title="Branded PDF with the package, scope, price, deposit and payment link">Proposal PDF</button>
              {dep.ok && <p class="adm-ok adm-small" role="status">{dep.ok}</p>}
              {dep.err && <p class="adm-err adm-small" role="alert">{dep.err}</p>}
            </div>
          )}
          <label class="adm-field"><span>Private notes</span>
            <textarea class="adm-input" rows={3} value={notes} placeholder="Call notes, quote amount, next step…" onInput={(e) => setNotes(e.currentTarget.value)} onBlur={() => notes !== (l.notes ?? '') && update({ notes })} />
            <small class="adm-muted">Saved when you click away. Only you can see these.</small>
          </label>
        </div>
      )}
    </article>
  );
}
