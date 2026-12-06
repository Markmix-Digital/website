import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { api } from './runtime';
import type { Nav } from './AdminApp';

interface Staff { user_id: string; email: string; name: string; active: boolean; created_at: string }
type Info = Record<string, { lastSignIn: string | null; accepted: boolean; twoFactor: boolean }>;

async function call(method: 'GET' | 'POST', body?: unknown) {
  const { data } = await db()!.auth.getSession();
  const res = await fetch(api('/api/staff'), {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'Something went wrong.');
  return out;
}

/** Markmix admins: you add people here; they sign in at markmix…/dashboard and can't touch core settings. */
export function Admins({ nav }: { nav: Nav }) {
  const [rows, setRows] = useState<Staff[] | null>(null);
  const [info, setInfo] = useState<Info>({});
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = () => {
    db()!.from('mm_staff').select('*').order('created_at').then(({ data, error }) => {
      if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
      setRows((data as Staff[]) ?? []);
    });
    call('GET').then((r) => setInfo(r.info ?? {})).catch(() => { /* details are optional */ });
  };
  useEffect(load, []);

  async function add(e: Event) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await call('POST', { email, name });
      setMsg({ kind: 'ok', text: r.invited ? `Invite sent to ${email}. They choose a password from the email, then sign in at the Markmix dashboard.` : `${email} already had an account, so they now have access. They sign in at the Markmix dashboard.` });
      setEmail(''); setName(''); load();
    } catch (err) { setMsg({ kind: 'error', text: (err as Error).message }); }
    setBusy(false);
  }
  async function toggle(s: Staff) {
    const { error } = await db()!.from('mm_staff').update({ active: !s.active }).eq('user_id', s.user_id);
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) }); else load();
  }
  async function remove(s: Staff) {
    if (!confirm(`Remove ${s.email} as an admin? They lose access right away. Their past changes stay in the change log.`)) return;
    const { error } = await db()!.from('mm_staff').delete().eq('user_id', s.user_id);
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) }); else load();
  }
  async function resend(s: Staff) {
    try { const r = await call('POST', { action: 'resend', email: s.email }); setMsg({ kind: 'ok', text: r.sent === 'invite' ? `Invite sent again to ${s.email}.` : `A link to set a new password was sent to ${s.email}.` }); }
    catch (err) { setMsg({ kind: 'error', text: (err as Error).message }); }
  }
  const dashboard = `${api('') || location.origin}/dashboard`;

  return (
    <>
      <section class="adm-card">
        <h2>How admins work</h2>
        <ul class="adm-bullets">
          <li>Admins sign in at <a class="adm-link" href={dashboard} target="_blank" rel="noopener">{dashboard.replace(/^https?:\/\//, '')}</a> with their own email and password (and 2FA if they turn it on).</li>
          <li>They can edit all the content: homepage, services, work, prices, pages, tools, media and leads.</li>
          <li>They can’t change the core settings (Site & footer, Colours, Email), add admins or see the change log. They never see anything on lordbismark.me.</li>
          <li>You don’t approve anything: every change goes live, is written to the <button class="adm-link" onClick={() => nav.go('log')}>change log</button>, and you can undo it with one click.</li>
        </ul>
      </section>

      {msg && <p class={`adm-msg ${msg.kind}`}>{msg.text}</p>}

      <form class="adm-card adm-fields" onSubmit={add}>
        <h2>Add an admin</h2>
        <div class="adm-grid2">
          <label class="adm-field"><span>Name</span><input class="adm-input" value={name} onInput={(e) => setName(e.currentTarget.value)} autocomplete="off" /></label>
          <label class="adm-field"><span>Email</span><input class="adm-input" type="email" required value={email} onInput={(e) => setEmail(e.currentTarget.value)} autocomplete="off" /></label>
        </div>
        <button class="adm-btn primary" disabled={busy}>{busy ? 'Adding…' : 'Add and send invite'}</button>
      </form>

      {rows === null ? <p class="adm-muted">Loading…</p> : rows.length === 0 ? (
        <div class="adm-card adm-empty"><p class="adm-muted">No other admins yet. Only you can edit the site.</p></div>
      ) : (
        <div class="adm-list">
          {rows.map((s) => {
            const i = info[s.user_id];
            return (
              <div class="adm-card adm-row" key={s.user_id}>
                <div class="adm-grow">
                  <strong>{s.name || s.email}</strong> {!s.active && <span class="adm-pill">Switched off</span>}
                  <div class="adm-muted adm-small">
                    {s.email} · added {fmtDate(s.created_at)}
                    {i && <> · {i.lastSignIn ? `last signed in ${fmtDate(i.lastSignIn)}` : i.accepted ? 'hasn’t signed in yet' : 'invite not accepted yet'}{i.twoFactor ? ' · 2FA on' : ''}</>}
                  </div>
                </div>
                <div class="adm-row-actions">
                  <button class="adm-btn sm" onClick={() => nav.go('log', { editId: s.user_id })}>Their changes</button>
                  {i && !i.lastSignIn && <button class="adm-btn sm" onClick={() => resend(s)}>Resend invite</button>}
                  <button class="adm-btn sm" onClick={() => toggle(s)}>{s.active ? 'Switch off' : 'Switch on'}</button>
                  <button class="adm-btn sm danger" onClick={() => remove(s)}>Remove</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
