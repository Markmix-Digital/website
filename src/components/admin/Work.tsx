import { useEffect, useState } from 'preact/hooks';
import { db, slugify, friendlyError } from './db';
import { pickMedia } from './Media';
import { publish } from './publish';
import { siteUrl } from './hosts';
import { useUnsaved, confirmLeave } from './unsaved';
import { asset } from './runtime';
import { STARTER_PROJECTS } from './starter-projects';
import { LivePreview, openPreview, clearDraft } from './preview';

/** Images saved as site paths (/work/…) are shown from the website, wherever the dashboard runs. */
const img = (u: string) => (u.startsWith('/') ? asset(u) : u);

export interface Project {
  id?: string; slug: string; title: string; category: string; client: string; year: string; summary: string; body: string;
  cover_url: string; gallery: string[]; tags: string[]; link_url: string; link_label: string; featured: boolean; published: boolean; sort_order: number;
  results: { value: string; label: string }[]; seo_title?: string; seo_description?: string; noindex?: boolean;
}
const blank = (order: number): Project => ({
  slug: '', title: '', category: 'Website', client: '', year: String(new Date().getFullYear()), summary: '', body: '',
  cover_url: '', gallery: [], tags: [], link_url: '', link_label: 'Visit the site', featured: false, published: true, sort_order: order,
  results: [], seo_title: '', seo_description: '', noindex: false,
});
const CATEGORIES = ['Website', 'Web app', 'Branding', 'Consulting'];

/** Case studies shown on /work and the homepage. */
export function Work({ editId }: { editId?: string }) {
  const [rows, setRows] = useState<Project[] | null>(null);
  const [editing, setEditing] = useState<Project | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = () => db()!.from('mm_projects').select('*').order('sort_order').order('created_at', { ascending: false })
    .then(({ data, error }) => {
      if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
      const list = ((data as Project[]) ?? []).map((p) => ({ ...p, gallery: p.gallery ?? [], tags: p.tags ?? [], results: Array.isArray(p.results) ? p.results : [] }));
      setRows(list);
      if (editId === 'new') setEditing(blank(list.length));
      else if (editId) setEditing(list.find((p) => p.id === editId) ?? null);
    });
  useEffect(() => { load(); }, []);

  async function move(i: number, d: -1 | 1) {
    if (!rows) return;
    const list = [...rows]; const j = i + d; if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const ordered = list.map((p, k) => ({ ...p, sort_order: k }));
    setRows(ordered);
    await Promise.all(ordered.map((p) => db()!.from('mm_projects').update({ sort_order: p.sort_order }).eq('id', p.id!)));
    publish();
  }

  const missing = rows ? STARTER_PROJECTS.filter((s) => !rows.some((p) => p.slug === s.slug)) : [];
  async function addStarters() {
    if (!rows || !missing.length) return;
    const list = missing.map((s, k) => ({ ...s, sort_order: rows.length + k }));
    const { error } = await db()!.from('mm_projects').insert(list);
    setMsg(error ? { kind: 'error', text: friendlyError(error.message) } : { kind: 'ok', text: `Added ${list.length} ready-written project${list.length > 1 ? 's' : ''} as hidden drafts: ${list.map((p) => p.title).join(', ')}. Open each one, check it, then tick “Show on the website”.` });
    load();
  }

  if (editing) return <ProjectEditor project={editing} onClose={(m) => { setEditing(null); if (m) setMsg({ kind: 'ok', text: m }); load(); }} />;

  return (
    <>
      {msg && <p class={`adm-msg ${msg.kind}`}>{msg.text}</p>}
      <div class="adm-toolbar">
        <p class="adm-muted">Use the arrows to set the order. Featured projects show on the homepage.</p>
        <span class="adm-row-actions">
          {missing.length > 0 && <button class="adm-btn" onClick={addStarters} title={missing.map((p) => p.title).join(', ')}>Add ready-written projects ({missing.length})</button>}
          <button class="adm-btn primary" onClick={() => setEditing(blank(rows?.length ?? 0))}>Add a project</button>
        </span>
      </div>
      {rows === null ? <p class="adm-muted">Loading…</p> : rows.length === 0 ? (
        <div class="adm-card adm-empty"><p class="adm-muted">No projects yet. Add your first one.</p></div>
      ) : (
        <div class="adm-list">
          {rows.map((p, i) => (
            <div class="adm-card adm-row" key={p.id}>
              {p.cover_url ? <img class="adm-thumb" src={img(p.cover_url)} alt="" loading="lazy" /> : <span class="adm-thumb adm-thumb-empty" aria-hidden="true">{p.title.slice(0, 1)}</span>}
              <div class="adm-grow">
                <strong>{p.title}</strong>
                <div class="adm-muted adm-small">{[p.category, p.client, p.year].filter(Boolean).join(' · ')}</div>
                <div class="adm-tags">
                  {!p.published && <span>Hidden</span>}
                  {p.featured && <span>Featured</span>}
                </div>
              </div>
              <div class="adm-row-actions">
                <button class="adm-btn sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button class="adm-btn sm" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button class="adm-btn sm" onClick={() => setEditing(p)}>Edit</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function ProjectEditor({ project, onClose }: { project: Project; onClose: (msg?: string) => void }) {
  const [p, setP] = useState<Project>(project);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [slugTouched, setSlugTouched] = useState(!!project.id);
  const dirty = JSON.stringify(p) !== JSON.stringify(project);
  useUnsaved(`project:${project.id ?? 'new'}`, dirty, () => p);
  const set = <K extends keyof Project>(k: K, v: Project[K]) => setP((x) => ({ ...x, [k]: v }));
  const [live, setLive] = useState(false);
  // Previews draw the project's saved address (a new one uses the address being typed).
  const liveSlug = project.id ? project.slug : slugify(p.slug || p.title) || 'new-project';
  const draftKey = `project:${project.id ?? liveSlug}`;
  const draftValue = { ...p, slug: liveSlug, published: true };

  async function save() {
    const slug = slugify(p.slug || p.title);
    if (!p.title.trim()) { setMsg('Give the project a name.'); return; }
    setBusy(true); setMsg('');
    const { id, created_at, updated_at, ...row } = { ...p, slug, results: p.results.filter((r) => r.value.trim()) } as Project & { created_at?: string; updated_at?: string };
    const q = id ? db()!.from('mm_projects').update(row).eq('id', id) : db()!.from('mm_projects').insert(row);
    const { error } = await q;
    setBusy(false);
    if (error) { setMsg(/duplicate|unique/i.test(error.message) ? 'Another project already uses that link name. Change it below.' : friendlyError(error.message)); return; }
    void clearDraft(draftKey);
    const text = await publish([`/work/${slug}`, '/work', '/']);
    onClose(text);
  }
  async function remove() {
    if (!p.id || !confirm(`Delete “${p.title}”? This can’t be undone.`)) return;
    const { error } = await db()!.from('mm_projects').delete().eq('id', p.id);
    if (error) { setMsg(friendlyError(error.message)); return; }
    await publish(); onClose('Project deleted.');
  }

  return (
    <div class={`adm-form${live ? ' adm-live-pad' : ''}`}>
      {live && <LivePreview float draftKey={draftKey} value={draftValue} path={`work/${liveSlug}`} onClose={() => setLive(false)} />}
      <div class="adm-toolbar adm-sticky">
        <button class="adm-btn" onClick={() => confirmLeave() && onClose()}>← All projects</button>
        <div class="adm-grow" />
        <button class="adm-btn" aria-pressed={live} title="See the project page beside the editor as you type" onClick={() => setLive(!live)}>{live ? 'Hide preview' : 'Live preview'}</button>
        <button class="adm-btn" title="Open your unsaved changes in a new tab" onClick={() => openPreview(draftKey, draftValue, `work/${liveSlug}`)}>Preview ↗</button>
        {p.id && <a class="adm-btn" href={siteUrl(`/work/${p.slug}`)} target="_blank" rel="noopener">View ↗</a>}
        <button class="adm-btn primary" data-save disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save & publish'}</button>
      </div>
      {msg && <p class="adm-msg error">{msg}</p>}
      <section class="adm-card adm-fields">
        <label class="adm-field"><span>Project name</span>
          <input class="adm-input" value={p.title} onInput={(e) => { const t = e.currentTarget.value; setP((x) => ({ ...x, title: t, slug: slugTouched ? x.slug : slugify(t) })); }} />
        </label>
        <label class="adm-field"><span>Link name</span>
          <input class="adm-input" value={p.slug} onInput={(e) => { setSlugTouched(true); set('slug', e.currentTarget.value); }} />
          <small class="adm-muted">The page address: /work/{slugify(p.slug || p.title) || '…'}</small>
        </label>
        <div class="adm-grid2">
          <label class="adm-field"><span>Category</span>
            <input class="adm-input" list="mm-cats" value={p.category} onInput={(e) => set('category', e.currentTarget.value)} />
            <datalist id="mm-cats">{CATEGORIES.map((c) => <option value={c} />)}</datalist>
          </label>
          <label class="adm-field"><span>Year</span><input class="adm-input" inputMode="numeric" value={p.year} onInput={(e) => set('year', e.currentTarget.value)} /></label>
        </div>
        <label class="adm-field"><span>Client <small>(optional)</small></span><input class="adm-input" value={p.client} onInput={(e) => set('client', e.currentTarget.value)} /></label>
        <label class="adm-field"><span>Summary (one or two sentences, shown on cards)</span>
          <textarea class="adm-input" rows={2} value={p.summary} onInput={(e) => set('summary', e.currentTarget.value)} />
        </label>
        <ImageField label="Cover image (wide, about 1600×1000)" value={p.cover_url} onChange={(v) => set('cover_url', v)} />
      </section>

      <section class="adm-card adm-fields">
        <h2>Results</h2>
        <p class="adm-muted adm-small">The numbers that prove it worked, e.g. <strong>+40%</strong> “more orders”, <strong>3 weeks</strong> “from idea to launch”. The first one also shows on the project’s card.</p>
        <div class="adm-results">
          {p.results.map((r, i) => (
            <div class="adm-results-row" key={i}>
              <input class="adm-input" placeholder="+40%" value={r.value} aria-label="Number" onInput={(e) => set('results', p.results.map((x, k) => (k === i ? { ...x, value: e.currentTarget.value } : x)))} />
              <input class="adm-input" placeholder="more orders in 3 months" value={r.label} aria-label="What it means" onInput={(e) => set('results', p.results.map((x, k) => (k === i ? { ...x, label: e.currentTarget.value } : x)))} />
              <button class="adm-btn sm" aria-label="Remove" onClick={() => set('results', p.results.filter((_, k) => k !== i))}>✕</button>
            </div>
          ))}
        </div>
        {p.results.length < 6 && <button class="adm-btn sm" onClick={() => set('results', [...p.results, { value: '', label: '' }])}>Add a result</button>}
      </section>

      <section class="adm-card adm-fields">
        <h2>Case study</h2>
        <label class="adm-field"><span>The story</span>
          <textarea class="adm-input adm-md" rows={14} value={p.body} placeholder={'## The challenge\nWhat the client needed…\n\n## What we did\n- …\n\n## The result\n…'} onInput={(e) => set('body', e.currentTarget.value)} />
          <small class="adm-muted">Markdown: ## for a heading, - for a list, **bold**, [link text](https://…).</small>
        </label>
        <label class="adm-field"><span>Tags / tools used (comma separated)</span>
          <input class="adm-input" value={p.tags.join(', ')} onInput={(e) => set('tags', e.currentTarget.value.split(',').map((t) => t.trim()).filter(Boolean))} />
        </label>
        <div class="adm-grid2">
          <label class="adm-field"><span>Live link <small>(optional)</small></span><input class="adm-input" type="url" placeholder="https://…" value={p.link_url} onInput={(e) => set('link_url', e.currentTarget.value)} /></label>
          <label class="adm-field"><span>Link button text</span><input class="adm-input" value={p.link_label} onInput={(e) => set('link_label', e.currentTarget.value)} /></label>
        </div>
        <div class="adm-field"><span>Gallery</span>
          <div class="adm-media">
            {p.gallery.map((g, i) => (
              <figure key={g}><img src={img(g)} alt="" loading="lazy" />
                <button class="adm-btn sm danger" onClick={() => set('gallery', p.gallery.filter((_, k) => k !== i))}>Remove</button>
              </figure>
            ))}
          </div>
          <button class="adm-btn sm" onClick={() => pickMedia((u) => setP((x) => ({ ...x, gallery: [...x.gallery, u] })))}>Add image</button>
        </div>
      </section>

      <section class="adm-card adm-fields">
        <h2>Google & sharing</h2>
        <label class="adm-field"><span>Title in Google (blank = the project name)</span><input class="adm-input" value={p.seo_title ?? ''} onInput={(e) => set('seo_title', e.currentTarget.value)} /></label>
        <label class="adm-field"><span>Description in Google (blank = the summary)</span><textarea class="adm-input" rows={2} value={p.seo_description ?? ''} onInput={(e) => set('seo_description', e.currentTarget.value)} /></label>
        <label class="adm-check"><input type="checkbox" checked={!!p.noindex} onChange={(e) => set('noindex', e.currentTarget.checked)} /> Hide this project from Google</label>
      </section>

      <section class="adm-card adm-fields">
        <label class="adm-check"><input type="checkbox" checked={p.published} onChange={(e) => set('published', e.currentTarget.checked)} /> Show on the website</label>
        <label class="adm-check"><input type="checkbox" checked={p.featured} onChange={(e) => set('featured', e.currentTarget.checked)} /> Feature on the homepage</label>
        {p.id && <button class="adm-btn danger" onClick={remove}>Delete project</button>}
      </section>
    </div>
  );
}

export function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div class="adm-field adm-image-field"><span>{label}</span>
      {value && <img src={img(value)} alt="" style="max-width:20rem;border-radius:10px" />}
      <div class="adm-actions">
        <button class="adm-btn sm" onClick={() => pickMedia(onChange)}>{value ? 'Change' : 'Choose image'}</button>
        {value && <button class="adm-btn sm" onClick={() => onChange('')}>Remove</button>}
      </div>
    </div>
  );
}
