import { useEffect, useState } from 'preact/hooks';
import { db, friendlyError } from './db';
import { api } from './runtime';

type Mode = 'test' | 'live';
interface Status { test: boolean; live: boolean; mode: Mode }

/**
 * Test / Live switch for Paystack, shown on Payments and Donations. The secret keys stay in Vercel
 * (PAYSTACK_TEST_SECRET_KEY and PAYSTACK_LIVE_SECRET_KEY); only the choice is saved here, so switching
 * needs no redeploy. Only you (super admin) can switch; the database enforces it.
 */
export function PaystackMode() {
  const [status, setStatus] = useState<Status | null>(null);
  const [isSuper, setSuper] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = () => fetch(api('/api/health'), { cache: 'no-store' }).then((r) => r.json()).then((h) => {
    const f = h?.features ?? {};
    setStatus({ test: !!f.paystack_test_key, live: !!f.paystack_live_key, mode: f.paystack_mode === 'live' ? 'live' : 'test' });
  }).catch(() => setStatus(null));
  useEffect(() => {
    load();
    db()!.rpc('mm_role').then(({ data }) => setSuper(data === 'super'));
  }, []);

  async function choose(mode: Mode) {
    if (!status || mode === status.mode) return;
    if (mode === 'live' && !confirm('Switch to LIVE? From now on, payment links and the Donate page charge real money.')) return;
    setBusy(true); setMsg(null);
    const { error } = await db()!.from('mm_settings').upsert({ key: 'payments', value: { mode } });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setStatus({ ...status, mode });
    setMsg({ kind: 'ok', text: mode === 'live' ? 'Live mode is on. Real payments start within a minute.' : 'Test mode is on. No real money will be charged (within a minute).' });
  }

  if (!status) return null;
  const missing = !status[status.mode];
  return (
    <div class="adm-card" style="margin-bottom: 1rem">
      <div class="adm-row" style="gap: .75rem; flex-wrap: wrap">
        <div class="adm-grow">
          <strong>Paystack mode: </strong>
          <span class={`adm-pill ${status.mode === 'live' ? 'st-won' : 'st-new'}`}>{status.mode === 'live' ? 'Live: real money' : 'Test: no real money'}</span>
          <div class="adm-muted adm-small" style="margin-top: .3rem">
            Test key {status.test ? '✓ set' : '✗ not set'} · Live key {status.live ? '✓ set' : '✗ not set'} (in Vercel: <code>PAYSTACK_TEST_SECRET_KEY</code>, <code>PAYSTACK_LIVE_SECRET_KEY</code>)
          </div>
        </div>
        {isSuper && (
          <div class="adm-subtabs" role="tablist" style="margin: 0">
            {(['test', 'live'] as Mode[]).map((m) => (
              <button role="tab" aria-selected={status.mode === m} disabled={busy || !status[m]} title={status[m] ? '' : `Add the ${m} key in Vercel first`} onClick={() => choose(m)}>{m === 'test' ? 'Test' : 'Live'}</button>
            ))}
          </div>
        )}
      </div>
      {missing && <p class="adm-msg error" style="margin: .75rem 0 0">Payments are off: the {status.mode} key isn’t set in Vercel. Add <code>PAYSTACK_{status.mode.toUpperCase()}_SECRET_KEY</code> and redeploy{status[status.mode === 'live' ? 'test' : 'live'] ? `, or switch to ${status.mode === 'live' ? 'Test' : 'Live'}` : ''}.</p>}
      {!isSuper && <p class="adm-muted adm-small" style="margin: .5rem 0 0">Only the super admin can switch between test and live.</p>}
      {msg && <p class={`adm-msg ${msg.kind}`} style="margin: .75rem 0 0">{msg.text}</p>}
    </div>
  );
}
