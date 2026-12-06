import { useEffect, useState } from 'preact/hooks';
import { db } from './db';
import { api } from './runtime';

async function call(method: 'GET' | 'POST', body?: unknown) {
  const { data } = await db()!.auth.getSession();
  const res = await fetch(api('/api/mail-test'), {
    method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { ok: res.ok, body: await res.json().catch(() => ({})) };
}

/** What's actually in use (after the Vercel fallbacks), plus a test button. */
export function MailTest() {
  const [cur, setCur] = useState<{ from: string; replyTo: string; notify: string[]; configured: boolean } | null>(null);
  const [to, setTo] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { call('GET').then((r) => r.ok && setCur(r.body)); }, []);
  return (
    <section class="adm-card adm-fields">
      <h2>In use right now</h2>
      <p class="adm-muted adm-small">After you save, reload this page to see the new values.</p>
      {cur ? (
        <dl class="adm-dl">
          <dt>Sent from</dt><dd>{cur.from}</dd>
          <dt>Replies go to</dt><dd>{cur.replyTo}</dd>
          <dt>Alerts go to</dt><dd>{cur.notify.join(', ')}</dd>
          <dt>Email service</dt><dd>{cur.configured ? 'Connected (Resend)' : 'Not connected: add RESEND_API_KEY in Vercel'}</dd>
        </dl>
      ) : <p class="adm-muted">Loading…</p>}
      {msg && <p class={`adm-msg ${msg.kind}`}>{msg.text}</p>}
      <div class="adm-actions">
        <input class="adm-input adm-auto" type="email" placeholder="Send to (blank = alert addresses)" value={to} onInput={(e) => setTo(e.currentTarget.value)} />
        <button class="adm-btn" disabled={busy} onClick={async () => {
          setBusy(true); setMsg(null);
          const r = await call('POST', { to });
          setBusy(false);
          setMsg(r.ok ? { kind: 'ok', text: `Test email sent to ${r.body.to?.join(', ')}. Check the inbox (and spam).` } : { kind: 'error', text: r.body.error || 'Couldn’t send the test email.' });
        }}>{busy ? 'Sending…' : 'Send a test email'}</button>
      </div>
    </section>
  );
}
