import { useEffect, useMemo, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { publish } from './publish';
import type { Nav } from './AdminApp';

/** One change, as written by the database (only the super admin can read these). */
export interface Change {
  id: number; at: string; actor: string | null; actor_email: string; actor_role: string;
  action: 'insert' | 'update' | 'delete'; table_name: string; row_key: string; row_label: string;
  old_row: Record<string, any> | null; new_row: Record<string, any> | null;
}

const TABLES: Record<string, { label: string; pk: string }> = {
  mm_settings: { label: 'Settings', pk: 'key' },
  mm_projects: { label: 'Project', pk: 'id' },
  mm_pages: { label: 'Page', pk: 'slug' },
  mm_leads: { label: 'Lead', pk: 'id' },
  mm_staff: { label: 'Admin', pk: 'user_id' },
  mm_payments: { label: 'Payment', pk: 'id' },
};
const SETTING_NAMES: Record<string, string> = {
  site: 'Site & footer', theme: 'Colours', mail: 'Email', home: 'Homepage', services: 'Services', pricing: 'Pricing', process: 'How we work',
  about: 'About', faq: 'Questions', contact: 'Contact form', work_page: 'Work page', case_study: 'Project pages', tools: 'Free tools', notfound: 'Not-found page',
};
const VERB = { insert: 'added', update: 'changed', delete: 'deleted' } as const;

function what(c: Change) {
  const t = TABLES[c.table_name]?.label ?? c.table_name;
  if (c.table_name === 'mm_settings') return SETTING_NAMES[c.row_key] ?? c.row_key;
  return `${t}: ${c.row_label || c.row_key}`;
}

/** Field-by-field differences ("pricing.oneTime.1.price: '' → '2,500'"). */
function diff(a: unknown, b: unknown, path = '', out: { path: string; from: unknown; to: unknown }[] = []) {
  const isObj = (v: unknown) => v && typeof v === 'object';
  if (isObj(a) && isObj(b) && Array.isArray(a) === Array.isArray(b)) {
    const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
    for (const k of keys) {
      if (k === 'updated_at') continue;
      diff((a as any)[k], (b as any)[k], path ? `${path}.${k}` : k, out);
    }
  } else if (JSON.stringify(a) !== JSON.stringify(b)) {
    out.push({ path: path || '(value)', from: a, to: b });
  }
  return out;
}
/** "value.oneTime.0.price" → "oneTime › #1 › price" */
const nicePath = (p: string) => p.replace(/^value\./, '').split('.').map((seg) => (/^\d+$/.test(seg) ? `#${Number(seg) + 1}` : seg)).join(' › ');
const show = (v: unknown) => {
  if (v === undefined || v === null || v === '') return '—';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 160 ? `${s.slice(0, 160)}…` : s;
};

/** Put things back the way they were before this change. */
async function undo(c: Change): Promise<string | null> {
  const t = TABLES[c.table_name];
  if (!t) return 'This kind of change can’t be undone here.';
  const s = db()!;
  if (c.action === 'insert') {
    const { error } = await s.from(c.table_name).delete().eq(t.pk, c.new_row?.[t.pk]);
    return error ? friendlyError(error.message) : null;
  }
  const old = { ...(c.old_row ?? {}) };
  if (c.action === 'update' && c.new_row && c.new_row[t.pk] !== old[t.pk]) {
    // The item was renamed (new address): remove the renamed copy, then restore the original.
    const { error } = await s.from(c.table_name).delete().eq(t.pk, c.new_row[t.pk]);
    if (error) return friendlyError(error.message);
  }
  const { error } = await s.from(c.table_name).upsert(old, { onConflict: t.pk });
  return error ? friendlyError(error.message) : null;
}

export function ChangeLog({ actor }: { actor?: string }) {
  const [rows, setRows] = useState<Change[] | null>(null);
  const [who, setWho] = useState(actor ?? '');
  const [kind, setKind] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [limit, setLimit] = useState(100);

  const load = () => {
    let q = db()!.from('mm_audit').select('*').order('id', { ascending: false }).limit(limit);
    if (who === '__others') q = q.eq('actor_role', 'admin');
    else if (who) q = q.eq('actor', who);
    if (kind) q = q.eq('table_name', kind);
    q.then(({ data, error }) => { if (error) setMsg({ kind: 'error', text: friendlyError(error.message) }); setRows((data as Change[]) ?? []); });
  };
  useEffect(load, [who, kind, limit]);

  const people = useMemo(() => {
    const m = new Map<string, string>();
    (rows ?? []).forEach((r) => r.actor && m.set(r.actor, r.actor_email));
    return [...m];
  }, [rows]);

  async function doUndo(c: Change) {
    const verb = c.action === 'insert' ? 'remove what was added' : c.action === 'delete' ? 'bring back what was deleted' : 'put back the previous version';
    if (!confirm(`Undo this change? This will ${verb} (“${what(c)}”). The undo itself is also logged.`)) return;
    const err = await undo(c);
    if (err) { setMsg({ kind: 'error', text: err }); return; }
    setMsg({ kind: 'ok', text: `Undone. ${await publish()}` });
    load();
  }

  return (
    <>
      <p class="adm-muted">Every change anyone makes to the Markmix website, newest first. Nothing needs your approval: you can look back here any time and undo a change with one click. Only you can see this log.</p>
      {msg && <p class={`adm-msg ${msg.kind}`}>{msg.text}</p>}
      <div class="adm-toolbar">
        <select class="adm-input adm-auto" value={who} onChange={(e) => setWho(e.currentTarget.value)} aria-label="Who">
          <option value="">Everyone</option>
          <option value="__others">Other admins only</option>
          {people.map(([id, email]) => <option value={id}>{email}</option>)}
          {actor && !people.some(([id]) => id === actor) && <option value={actor}>This admin</option>}
        </select>
        <select class="adm-input adm-auto" value={kind} onChange={(e) => setKind(e.currentTarget.value)} aria-label="What">
          <option value="">Everything</option>
          {Object.entries(TABLES).map(([k, v]) => <option value={k}>{v.label}s</option>)}
        </select>
        <button class="adm-btn sm" onClick={load}>Refresh</button>
      </div>
      {rows === null ? <p class="adm-muted">Loading…</p> : rows.length === 0 ? (
        <div class="adm-card adm-empty"><p class="adm-muted">No changes yet.</p></div>
      ) : (
        <div class="adm-list">
          {rows.map((c) => {
            const changes = c.action === 'update' ? diff(c.old_row, c.new_row) : [];
            return (
              <article class="adm-card adm-change" key={c.id}>
                <button class="adm-change-head" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
                  <span class={`adm-dot a-${c.action}`} aria-hidden="true" />
                  <span class="adm-grow">
                    <strong>{c.actor_email || 'Someone'}</strong>
                    {c.actor_role && <span class={`adm-role sm ${c.actor_role}`}>{c.actor_role === 'super' ? 'You' : 'Admin'}</span>}
                    {' '}{VERB[c.action]} <strong>{what(c)}</strong>
                    {changes.length > 0 && <span class="adm-muted"> · {changes.length} field{changes.length === 1 ? '' : 's'}</span>}
                  </span>
                  <span class="adm-muted adm-small">{fmtDate(c.at)}</span>
                </button>
                {open === c.id && (
                  <div class="adm-change-body">
                    {c.action === 'update' && (changes.length ? (
                      <table class="adm-diff"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
                        <tbody>{changes.slice(0, 60).map((d) => <tr><td><code>{nicePath(d.path)}</code></td><td class="before">{show(d.from)}</td><td class="after">{show(d.to)}</td></tr>)}</tbody>
                      </table>
                    ) : <p class="adm-muted">Saved without changes.</p>)}
                    {c.action !== 'update' && <pre class="adm-pre">{JSON.stringify(c.action === 'delete' ? c.old_row : c.new_row, null, 2).slice(0, 3000)}</pre>}
                    <div class="adm-actions"><button class="adm-btn sm" onClick={() => doUndo(c)}>Undo this change</button></div>
                  </div>
                )}
              </article>
            );
          })}
          {rows.length >= limit && <button class="adm-btn" onClick={() => setLimit(limit + 100)}>Show older changes</button>}
        </div>
      )}
    </>
  );
}

/** The latest few changes by other admins, on the overview. */
export function RecentChanges({ nav }: { nav: Nav }) {
  const [rows, setRows] = useState<Change[] | null>(null);
  useEffect(() => {
    db()!.from('mm_audit').select('*').eq('actor_role', 'admin').order('id', { ascending: false }).limit(5)
      .then(({ data }) => setRows((data as Change[]) ?? []));
  }, []);
  return (
    <section class="adm-card">
      <div class="adm-card-head"><h2>Latest changes by your admins</h2><button class="adm-btn sm" onClick={() => nav.go('log')}>Change log</button></div>
      {rows === null ? <p class="adm-muted">Loading…</p> : rows.length === 0 ? <p class="adm-muted">Nothing yet. When admins you add make changes, they show here.</p> : (
        <ul class="adm-mini-log">{rows.map((c) => <li><strong>{c.actor_email}</strong> {VERB[c.action]} {what(c)} <span class="adm-muted adm-small">· {fmtDate(c.at)}</span></li>)}</ul>
      )}
    </section>
  );
}
