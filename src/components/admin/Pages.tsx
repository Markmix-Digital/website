import { useEffect, useState } from 'preact/hooks';
import { db, slugify, friendlyError, fmtDate } from './db';
import { publish } from './publish';
import { siteUrl } from './hosts';
import { useUnsaved, confirmLeave } from './unsaved';
import { LivePreview, openPreview, clearDraft } from './preview';

interface Page { slug: string; title: string; description: string; body: string; published: boolean; noindex: boolean; sort_order: number; updated_at?: string }
const RESERVED = ['work', 'services', 'pricing', 'about', 'contact', 'tools', 'dashboard', 'api', 'admin', '404'];

/** Simple extra pages such as /privacy and /terms, written in Markdown. */
export function Pages({ editId }: { editId?: string }) {
  const [rows, setRows] = useState<Page[] | null>(null);
  const [editing, setEditing] = useState<{ page: Page; isNew: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  const load = () => db()!.from('mm_pages').select('*').order('sort_order').order('title').then(({ data, error }) => {
    if (error) setMsg(friendlyError(error.message));
    const list = (data as Page[]) ?? [];
    setRows(list);
    if (editId) { const p = list.find((x) => x.slug === editId); if (p) setEditing({ page: p, isNew: false }); }
  });
  useEffect(() => { load(); }, []);

  if (editing) return <PageEditor {...editing} onClose={(m) => { setEditing(null); setMsg(m ?? ''); load(); }} />;
  return (
    <>
      {msg && <p class="adm-msg ok">{msg}</p>}
      <div class="adm-toolbar">
        <p class="adm-muted">Extra pages like Privacy and Terms. Link them from Site & footer.</p>
        <button class="adm-btn primary" onClick={() => setEditing({ isNew: true, page: { slug: '', title: '', description: '', body: '', published: true, noindex: false, sort_order: rows?.length ?? 0 } })}>New page</button>
      </div>
      {rows === null ? <p class="adm-muted">Loading…</p> : (
        <div class="adm-list">
          {rows.map((p) => (
            <div class="adm-card adm-row" key={p.slug}>
              <div class="adm-grow"><strong>{p.title}</strong><div class="adm-muted adm-small">/{p.slug} · updated {fmtDate(p.updated_at)}{!p.published && ' · hidden'}</div></div>
              <div class="adm-row-actions">
                <a class="adm-btn sm" href={siteUrl(`/${p.slug}`)} target="_blank" rel="noopener">View</a>
                <button class="adm-btn sm" onClick={() => setEditing({ page: p, isNew: false })}>Edit</button>
              </div>
            </div>
          ))}
          {rows.length === 0 && <div class="adm-card adm-empty"><p class="adm-muted">No pages yet.</p></div>}
        </div>
      )}
    </>
  );
}

function PageEditor({ page, isNew, onClose }: { page: Page; isNew: boolean; onClose: (msg?: string) => void }) {
  const [p, setP] = useState(page);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useUnsaved(`page:${page.slug || 'new'}`, JSON.stringify(p) !== JSON.stringify(page), () => p);
  const set = <K extends keyof Page>(k: K, v: Page[K]) => setP((x) => ({ ...x, [k]: v }));
  const [live, setLive] = useState(false);
  const liveSlug = slugify(p.slug || p.title) || 'new-page';

  async function save() {
    const slug = slugify(p.slug || p.title);
    if (!p.title.trim()) { setErr('Give the page a title.'); return; }
    if (RESERVED.includes(slug)) { setErr(`“/${slug}” is already used by the site. Pick another address.`); return; }
    setBusy(true); setErr('');
    const { updated_at, ...row } = { ...p, slug };
    const { error } = isNew ? await db()!.from('mm_pages').insert(row) : await db()!.from('mm_pages').update(row).eq('slug', page.slug);
    setBusy(false);
    if (error) { setErr(/duplicate|unique/i.test(error.message) ? 'A page with that address already exists.' : friendlyError(error.message)); return; }
    void clearDraft(`page:${slug}`);
    onClose(await publish([`/${slug}`]));
  }
  async function remove() {
    if (!confirm(`Delete “${page.title}”? Links to /${page.slug} will show “not found”.`)) return;
    const { error } = await db()!.from('mm_pages').delete().eq('slug', page.slug);
    if (error) { setErr(friendlyError(error.message)); return; }
    await publish(); onClose('Page deleted.');
  }

  return (
    <div class={`adm-form${live ? ' adm-live-pad' : ''}`}>
      {live && <LivePreview float draftKey={`page:${liveSlug}`} value={{ ...p, slug: liveSlug }} path={liveSlug} onClose={() => setLive(false)} />}
      <div class="adm-toolbar adm-sticky">
        <button class="adm-btn" onClick={() => confirmLeave() && onClose()}>← All pages</button>
        <div class="adm-grow" />
        <button class="adm-btn" aria-pressed={live} title="See the page beside the editor as you type" onClick={() => setLive(!live)}>{live ? 'Hide preview' : 'Live preview'}</button>
        <button class="adm-btn" title="Open your unsaved changes in a new tab" onClick={() => openPreview(`page:${liveSlug}`, { ...p, slug: liveSlug }, liveSlug)}>Preview ↗</button>
        <button class="adm-btn primary" data-save disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save & publish'}</button>
      </div>
      {err && <p class="adm-msg error">{err}</p>}
      <section class="adm-card adm-fields">
        <label class="adm-field"><span>Title</span><input class="adm-input" value={p.title} onInput={(e) => { const t = e.currentTarget.value; setP((x) => ({ ...x, title: t, slug: isNew ? slugify(t) : x.slug })); }} /></label>
        <label class="adm-field"><span>Address</span><input class="adm-input" value={p.slug} onInput={(e) => set('slug', e.currentTarget.value)} /><small class="adm-muted">/{slugify(p.slug || p.title) || '…'}</small></label>
        <label class="adm-field"><span>Description in Google</span><textarea class="adm-input" rows={2} value={p.description} onInput={(e) => set('description', e.currentTarget.value)} /></label>
        <label class="adm-field"><span>Content</span>
          <textarea class="adm-input adm-md" rows={18} value={p.body} onInput={(e) => set('body', e.currentTarget.value)} />
          <small class="adm-muted">Markdown: ## heading, - list, **bold**, [link](https://…).</small>
        </label>
        <label class="adm-check"><input type="checkbox" checked={p.published} onChange={(e) => set('published', e.currentTarget.checked)} /> Published</label>
        <label class="adm-check"><input type="checkbox" checked={p.noindex} onChange={(e) => set('noindex', e.currentTarget.checked)} /> Hide from Google</label>
        {!isNew && <button class="adm-btn danger" onClick={remove}>Delete page</button>}
      </section>
    </div>
  );
}
