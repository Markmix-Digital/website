import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { api } from './runtime';
import { siteUrl } from './hosts';
import type { Nav } from './AdminApp';
import { defaults, type PricingSettings } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import { paymentPresets } from '../../lib/pricing';
import { PaystackMode } from './PaystackMode';

interface Payment {
  id: string; token: string; reference: string; lead_id: string | null; name: string; email: string; description: string;
  amount_minor: number; currency: string; status: 'pending' | 'paid' | 'failed' | 'cancelled'; paid_at: string | null; channel: string; note: string; created_at: string; test?: boolean;
}
const money = (minor: number, currency = 'GHS') => `${currency === 'GHS' ? 'GH₵' : `${currency} `}${(minor / 100).toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;
const LABEL = { pending: 'Waiting', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled' } as const;

/** Payment requests: make one (optionally from a lead), share the link, see when it's paid (Paystack). */
export function Payments({ nav, focusId }: { nav: Nav; focusId?: string }) {
  const [rows, setRows] = useState<Payment[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const fromLead = focusId?.startsWith('new:') ? focusId.slice(4) : '';
  const [form, setForm] = useState({ name: '', email: '', description: '', amount: '', lead_id: fromLead });
  const [busy, setBusy] = useState(false);
  const [presets, setPresets] = useState<ReturnType<typeof paymentPresets>>([]);

  const load = () => db()!.from('mm_payments').select('*').order('created_at', { ascending: false }).limit(300).then(({ data, error }) => {
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
    setRows((data as Payment[]) ?? []);
  });
  useEffect(() => {
    load();
    // Quick-fill from the prices, discount and deposit set in Website → Pricing.
    db()!.from('mm_settings').select('value').eq('key', 'pricing').maybeSingle().then(({ data }) => {
      setPresets(paymentPresets(merge(defaults.pricing, data?.value ?? {}) as PricingSettings));
    });
    if (fromLead) db()!.from('mm_leads').select('name,email,project_type').eq('id', fromLead).maybeSingle().then(({ data }) => {
      if (data) setForm((f) => ({ ...f, name: data.name, email: data.email, description: data.project_type ? `${data.project_type}: deposit` : '' }));
    });
  }, []);

  async function create(e: Event) {
    e.preventDefault();
    const amount = Math.round(parseFloat(form.amount.replace(/[^0-9.]/g, '')) * 100);
    if (!amount || amount < 100) { setMsg({ kind: 'error', text: 'Enter an amount of at least GH₵1.' }); return; }
    if (!form.description.trim()) { setMsg({ kind: 'error', text: 'Say what the payment is for.' }); return; }
    setBusy(true);
    const { data: { user } } = await db()!.auth.getUser();
    const { error } = await db()!.from('mm_payments').insert({
      name: form.name.trim(), email: form.email.trim(), description: form.description.trim(), amount_minor: amount, currency: 'GHS', lead_id: form.lead_id || null, created_by: user?.id,
    });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setForm({ name: '', email: '', description: '', amount: '', lead_id: '' });
    setMsg({ kind: 'ok', text: 'Payment request made. Copy the link, email it, or send it on WhatsApp.' });
    load();
  }
  const link = (p: Payment) => siteUrl(`/pay?r=${p.token}`).replace(/^\//, `${location.origin}/`);
  async function copy(p: Payment) { await navigator.clipboard.writeText(link(p)).catch(() => {}); setMsg({ kind: 'ok', text: 'Link copied.' }); }
  async function email(p: Payment) {
    const { data } = await db()!.auth.getSession();
    const res = await fetch(api('/api/payments/send'), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: JSON.stringify({ id: p.id }) });
    const out = await res.json().catch(() => ({}));
    setMsg(res.ok ? { kind: 'ok', text: `Link emailed to ${p.email}.` } : { kind: 'error', text: out.error || 'Couldn’t send it.' });
  }
  async function setStatus(p: Payment, status: Payment['status'], note = '') {
    const patch: Partial<Payment> = { status, ...(status === 'paid' ? { paid_at: new Date().toISOString(), channel: 'manual', note } : {}) };
    const { error } = await db()!.from('mm_payments').update(patch).eq('id', p.id);
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) }); else load();
  }
  const wa = (p: Payment) => `https://wa.me/?text=${encodeURIComponent(`Here's the secure link to pay ${money(p.amount_minor, p.currency)} for "${p.description}" (card or mobile money): ${link(p)}`)}`;
  const totals = (rows ?? []).filter((p) => p.status === 'paid' && !p.test && Date.now() - new Date(p.paid_at || p.created_at).getTime() < 30 * 864e5).reduce((a, p) => a + p.amount_minor, 0);

  return (
    <>
      <p class="adm-muted" style="margin-bottom: 1rem">Ask a client to pay online (card or mobile money, through Paystack). Each request gets a private link. You’re emailed when it’s paid. Payment links open Paystack’s popup on your own site.</p>
      <PaystackMode />
      {msg && <p class={`adm-msg ${msg.kind}`}>{msg.text}</p>}
      <div class="adm-tiles">
        <div class="adm-tile"><span class="adm-tile-n">{money(totals)}</span><span class="adm-tile-l">Received in the last 30 days</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{(rows ?? []).filter((p) => p.status === 'pending').length}</span><span class="adm-tile-l">Waiting to be paid</span></div>
      </div>
      <form class="adm-card adm-fields" onSubmit={create}>
        <h2>New payment request{fromLead && form.lead_id ? ' (from a lead)' : ''}</h2>
        <div class="adm-grid2">
          <label class="adm-field"><span>Client name</span><input class="adm-input" value={form.name} onInput={(e) => setForm({ ...form, name: e.currentTarget.value })} /></label>
          <label class="adm-field"><span>Client email (for the receipt)</span><input class="adm-input" type="email" required value={form.email} onInput={(e) => setForm({ ...form, email: e.currentTarget.value })} /></label>
        </div>
        {presets.length > 0 && (
          <label class="adm-field"><span>Quick fill from your prices (optional)</span>
            <select class="adm-input" value="" onChange={(e) => {
              const p = presets[Number(e.currentTarget.value)];
              if (p) setForm({ ...form, description: p.description, amount: String(p.amount) });
            }}>
              <option value="">Choose a package, deposit or instalment…</option>
              {presets.map((p, i) => <option value={i} key={i}>{p.label}</option>)}
            </select>
            <small class="adm-muted">Uses the prices, founding-client discount and deposit from Website → Pricing. You can still change the amount.</small>
          </label>
        )}
        <div class="adm-grid2">
          <label class="adm-field"><span>What it’s for</span><input class="adm-input" required placeholder="Website: 50% deposit" value={form.description} onInput={(e) => setForm({ ...form, description: e.currentTarget.value })} /></label>
          <label class="adm-field"><span>Amount (GH₵)</span><input class="adm-input" inputMode="decimal" required placeholder="1500" value={form.amount} onInput={(e) => setForm({ ...form, amount: e.currentTarget.value })} /></label>
        </div>
        <button class="adm-btn primary" disabled={busy}>{busy ? 'Making…' : 'Make payment link'}</button>
      </form>
      {rows === null ? <p class="adm-muted">Loading…</p> : rows.length === 0 ? <div class="adm-card adm-empty"><p class="adm-muted">No payment requests yet.</p></div> : (
        <div class="adm-list">
          {rows.map((p) => (
            <div class="adm-card adm-row" key={p.id}>
              <div class="adm-grow">
                <strong>{money(p.amount_minor, p.currency)}</strong> · {p.description} <span class={`adm-pill st-${p.status === 'paid' ? 'won' : p.status === 'pending' ? 'new' : 'lost'}`}>{LABEL[p.status]}</span>{p.test && <span class="adm-pill st-new">Test</span>}
                <div class="adm-muted adm-small">{p.name || p.email} · {p.reference} · made {fmtDate(p.created_at)}{p.paid_at && ` · paid ${fmtDate(p.paid_at)}${p.channel ? ` (${p.channel.replace('_', ' ')})` : ''}`}{p.note && ` · ${p.note}`}</div>
              </div>
              <div class="adm-row-actions">
                {p.status === 'pending' && <>
                  <button class="adm-btn sm" onClick={() => copy(p)}>Copy link</button>
                  {p.email && <button class="adm-btn sm" onClick={() => email(p)}>Email link</button>}
                  <a class="adm-btn sm" href={wa(p)} target="_blank" rel="noopener">WhatsApp</a>
                  <button class="adm-btn sm" onClick={() => { const note = prompt('Paid another way? Add a note (e.g. "MoMo to 024…, 12 Dec"):'); if (note !== null) setStatus(p, 'paid', note || 'Marked paid by hand'); }}>Mark paid</button>
                  <button class="adm-btn sm danger" onClick={() => confirm('Cancel this payment request? The link will stop working.') && setStatus(p, 'cancelled')}>Cancel</button>
                </>}
                <a class="adm-btn sm" href={link(p)} target="_blank" rel="noopener">Open</a>
                {p.status !== 'cancelled' && <a class="adm-btn sm" href={api(`/api/docs/invoice?r=${p.token}`)} target="_blank" rel="noopener" title="A branded PDF you can send on WhatsApp">{p.status === 'paid' ? 'Receipt PDF' : 'Invoice PDF'}</a>}
                {p.lead_id && <button class="adm-btn sm" onClick={() => nav.go('leads', { editId: p.lead_id! })}>Lead</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
