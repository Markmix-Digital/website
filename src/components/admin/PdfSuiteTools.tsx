import { useEffect, useState } from 'preact/hooks';
import { db, friendlyError } from './db';
import { defaults, type PdfSuiteToolsSettings } from '../../content/defaults';
import { PDF_SUITE_CATEGORIES, PDF_SUITE_TOOLS } from '../../content/pdfsuite-tools';
import { useUnsaved } from './unsaved';

const KEY = 'pdfsuite_tools';
const SUITE = 'https://markmixpdf.vercel.app';
type Tool = PdfSuiteToolsSettings['tools'][number];
type Cat = PdfSuiteToolsSettings['categories'][number];

/** Saved lists, plus any tools or categories added to the suite since they were saved. */
function complete(saved: Partial<PdfSuiteToolsSettings> | null): PdfSuiteToolsSettings {
  const d = defaults.pdfsuite_tools;
  const tools: Tool[] = [];
  for (const t of saved?.tools ?? []) {
    const def = d.tools.find((x) => x.slug === t.slug);
    if (def && !tools.some((x) => x.slug === t.slug)) tools.push({ ...def, ...t });
  }
  for (const t of d.tools) if (!tools.some((x) => x.slug === t.slug)) tools.push(t);
  const categories: Cat[] = [];
  for (const c of saved?.categories ?? []) {
    const def = d.categories.find((x) => x.id === c.id);
    if (def && !categories.some((x) => x.id === c.id)) categories.push({ ...def, ...c });
  }
  for (const c of d.categories) if (!categories.some((x) => x.id === c.id)) categories.push(c);
  const featured = (saved?.featured ?? d.featured).filter((f) => tools.some((t) => t.slug === f.slug));
  return { tools, categories, featured };
}

function move<T>(list: T[], i: number, by: number): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Dashboard → PDF Suite → Tools: order, names, show/hide, "temporarily unavailable", badges and the featured row. */
export function PdfSuiteTools() {
  const [value, setValue] = useState<PdfSuiteToolsSettings | null>(null);
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [cat, setCat] = useState('all');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    db()!.from('mm_settings').select('value').eq('key', KEY).maybeSingle().then(({ data, error }) => {
      if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
      const v = complete((data?.value as PdfSuiteToolsSettings) ?? null);
      setValue(v); setSaved(JSON.stringify(v));
    });
  }, []);
  const dirty = value !== null && JSON.stringify(value) !== saved;
  useUnsaved(`settings:${KEY}`, dirty, () => value);

  if (!value) return <p class="adm-muted">Loading…</p>;
  const set = (patch: Partial<PdfSuiteToolsSettings>) => setValue({ ...value, ...patch });
  const setTool = (slug: string, patch: Partial<Tool>) => set({ tools: value.tools.map((t) => (t.slug === slug ? { ...t, ...patch } : t)) });
  const catName = (id: string) => value.categories.find((c) => c.id === id)?.name || id;
  const isFeatured = (slug: string) => value.featured.some((f) => f.slug === slug);

  async function save() {
    setBusy(true); setMsg(null);
    const { error } = await db()!.from('mm_settings').upsert({ key: KEY, value });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setSaved(JSON.stringify(value));
    setMsg({ kind: 'ok', text: 'Saved. The PDF Suite shows the change on the next visit (within a minute).' });
  }
  async function reset() {
    if (!confirm('Put every tool back to its original name, order and place?')) return;
    setBusy(true);
    await db()!.from('mm_settings').delete().eq('key', KEY);
    const v = complete(null);
    setValue(v); setSaved(JSON.stringify(v)); setBusy(false);
    setMsg({ kind: 'ok', text: 'Reset to the original tools.' });
  }

  const shown = value.tools.filter((t) => cat === 'all' || t.category === cat);

  return (
    <div class="adm-settings">
      <div class="adm-toolbar adm-sticky">
        <p class="adm-muted adm-small">Which tools show on the PDF Suite, in what order, what they're called, and which are featured. Hidden tools still open from a direct link; “Unavailable” shows a short message instead of the tool.</p>
        <div class="adm-actions">
          <a class="adm-btn" href={SUITE} target="_blank" rel="noopener">View live ↗</a>
          <button class="adm-btn" disabled={busy} onClick={reset}>Reset to original</button>
          <button class="adm-btn primary" data-save disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : dirty ? 'Save & publish' : 'Saved'}</button>
        </div>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}

      <div class="adm-card">
        <h3 class="adm-h">Featured row</h3>
        <p class="adm-muted adm-small">The big coloured cards at the top. Up to 4 look best. Tick “Featured” on a tool below to add it.</p>
        {value.featured.length === 0 && <p class="adm-muted">No featured tools (the row is hidden).</p>}
        <ol class="adm-list" style={{ paddingLeft: 18 }}>
          {value.featured.map((f, i) => (
            <li key={f.slug} class="adm-row" style={{ gap: 8, alignItems: 'center', display: 'flex' }}>
              <span class="adm-grow">{value.tools.find((t) => t.slug === f.slug)?.name}</span>
              <button class="adm-btn sm" aria-label="Move up" disabled={i === 0} onClick={() => set({ featured: move(value.featured, i, -1) })}>↑</button>
              <button class="adm-btn sm" aria-label="Move down" disabled={i === value.featured.length - 1} onClick={() => set({ featured: move(value.featured, i, 1) })}>↓</button>
              <button class="adm-btn sm" onClick={() => set({ featured: value.featured.filter((x) => x.slug !== f.slug) })}>Remove</button>
            </li>
          ))}
        </ol>
      </div>

      <div class="adm-card">
        <h3 class="adm-h">Categories</h3>
        <p class="adm-muted adm-small">The tabs and groups on the page. A hidden category hides all its tools from the list.</p>
        {value.categories.map((c, i) => (
          <div key={c.id} class="adm-row" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
            <input class="adm-input" style={{ flex: '1 1 180px' }} value={c.name} aria-label={`Name of ${c.id}`}
              placeholder={PDF_SUITE_CATEGORIES.find(([id]) => id === c.id)?.[1]}
              onInput={(e) => set({ categories: value.categories.map((x) => (x.id === c.id ? { ...x, name: e.currentTarget.value } : x)) })} />
            <label class="adm-check"><input type="checkbox" checked={c.show} onChange={(e) => set({ categories: value.categories.map((x) => (x.id === c.id ? { ...x, show: e.currentTarget.checked } : x)) })} /> Show</label>
            <button class="adm-btn sm" aria-label="Move up" disabled={i === 0} onClick={() => set({ categories: move(value.categories, i, -1) })}>↑</button>
            <button class="adm-btn sm" aria-label="Move down" disabled={i === value.categories.length - 1} onClick={() => set({ categories: move(value.categories, i, 1) })}>↓</button>
          </div>
        ))}
      </div>

      <div class="adm-card">
        <h3 class="adm-h">Tools ({value.tools.filter((t) => t.show).length} of {value.tools.length} shown)</h3>
        <div class="adm-row" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
          <label class="adm-small">Category&nbsp;
            <select class="adm-input" value={cat} onChange={(e) => setCat(e.currentTarget.value)}>
              <option value="all">All</option>
              {value.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <span class="adm-muted adm-small">Order inside each category follows this list.</span>
        </div>
        {shown.map((t) => {
          const i = value.tools.findIndex((x) => x.slug === t.slug);
          const def = PDF_SUITE_TOOLS.find((x) => x.slug === t.slug);
          const isOpen = open === t.slug;
          return (
            <div key={t.slug} class="adm-group" style={{ borderBottom: '1px solid var(--adm-border, #8883)', padding: '8px 0' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button class="adm-linkish adm-grow" style={{ textAlign: 'left', flex: '1 1 200px', opacity: t.show ? 1 : 0.55 }} onClick={() => setOpen(isOpen ? null : t.slug)} aria-expanded={isOpen}>
                  <strong>{t.name || def?.name}</strong>
                  {t.badge && <span class="adm-pill" style={{ marginLeft: 6 }}>{t.badge}</span>}
                  {!t.available && <span class="adm-pill" style={{ marginLeft: 6 }}>Unavailable</span>}
                  {!t.show && <span class="adm-pill" style={{ marginLeft: 6 }}>Hidden</span>}
                  <span class="adm-muted adm-small"> · {catName(t.category)}</span>
                </button>
                <label class="adm-check"><input type="checkbox" checked={t.show} onChange={(e) => setTool(t.slug, { show: e.currentTarget.checked })} /> Show</label>
                <label class="adm-check"><input type="checkbox" checked={isFeatured(t.slug)} onChange={(e) => set({ featured: e.currentTarget.checked ? [...value.featured, { slug: t.slug }] : value.featured.filter((f) => f.slug !== t.slug) })} /> Featured</label>
                <button class="adm-btn sm" aria-label="Move up" disabled={i === 0} onClick={() => set({ tools: move(value.tools, i, -1) })}>↑</button>
                <button class="adm-btn sm" aria-label="Move down" disabled={i === value.tools.length - 1} onClick={() => set({ tools: move(value.tools, i, 1) })}>↓</button>
              </div>
              {isOpen && (
                <div class="adm-fields" style={{ marginTop: 10 }}>
                  <label class="adm-field"><span>Name</span><input class="adm-input" value={t.name} placeholder={def?.name} onInput={(e) => setTool(t.slug, { name: e.currentTarget.value })} /></label>
                  <label class="adm-field"><span>Short description</span><input class="adm-input" value={t.short} placeholder={def?.short} onInput={(e) => setTool(t.slug, { short: e.currentTarget.value })} /></label>
                  <label class="adm-field"><span>Category</span>
                    <select class="adm-input" value={t.category} onChange={(e) => setTool(t.slug, { category: e.currentTarget.value })}>
                      {value.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                  <label class="adm-field"><span>Badge (optional, e.g. New, Popular)</span><input class="adm-input" value={t.badge} onInput={(e) => setTool(t.slug, { badge: e.currentTarget.value })} /></label>
                  <label class="adm-check"><input type="checkbox" checked={t.available} onChange={(e) => setTool(t.slug, { available: e.currentTarget.checked })} /> Tool is working (untick to show an “unavailable” message instead)</label>
                  <label class="adm-field"><span>Message on the tool's page (optional)</span>
                    <input class="adm-input" value={t.note} placeholder={t.available ? 'e.g. Tip: works best with clear, well-lit photos.' : 'e.g. We’re improving this tool. Back tomorrow!'} onInput={(e) => setTool(t.slug, { note: e.currentTarget.value })} />
                  </label>
                  <a class="adm-small" href={`${SUITE}/${t.slug}`} target="_blank" rel="noopener">Open this tool ↗</a>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
