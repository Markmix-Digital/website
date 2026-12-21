import { useEffect, useState } from 'preact/hooks';
import { db, friendlyError } from './db';
import { Fields, type Field } from './fields';
import { defaults, type SettingsKey } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import { publish } from './publish';
import { pickMedia } from './Media';
import { useUnsaved } from './unsaved';
import { RestoreBanner } from './Restore';
import { siteUrl } from './hosts';
import { LivePreview, openPreview, clearDraft } from './preview';

/** Edits one settings section (merged over the built-in defaults) and saves it to the database. */
export function SettingsEditor({ settingsKey, schema, intro, viewHref }: { settingsKey: SettingsKey; schema: Field[]; intro?: string; viewHref?: string }) {
  const [value, setValue] = useState<Record<string, any> | null>(null);
  const [saved, setSaved] = useState<string>('');
  const [customised, setCustomised] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  // Where this section shows on the site (emails have no page to preview).
  const previewPath = settingsKey === 'mail' || (viewHref && !viewHref.startsWith('/')) ? null : viewHref && viewHref.startsWith('/') ? viewHref : '/';
  const [live, setLive] = useState(false);

  useEffect(() => {
    db()!.from('mm_settings').select('value').eq('key', settingsKey).maybeSingle().then(({ data, error }) => {
      if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
      const v = merge(defaults[settingsKey], data?.value ?? {}) as Record<string, any>;
      setValue(v); setSaved(JSON.stringify(v)); setCustomised(Boolean(data));
    });
  }, [settingsKey]);

  const dirty = value !== null && JSON.stringify(value) !== saved;

  useUnsaved(`settings:${settingsKey}`, dirty, () => value);

  async function save() {
    if (!value) return;
    setBusy(true); setMsg(null);
    const { error } = await db()!.from('mm_settings').upsert({ key: settingsKey, value });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setSaved(JSON.stringify(value)); setCustomised(true);
    void clearDraft(`settings:${settingsKey}`);
    setMsg({ kind: 'ok', text: await publish() });
  }

  async function reset() {
    if (!confirm('Reset this section to the original built-in content? Your edits here will be lost.')) return;
    setBusy(true);
    await db()!.from('mm_settings').delete().eq('key', settingsKey);
    const v = merge(defaults[settingsKey], {}) as Record<string, any>;
    setValue(v); setSaved(JSON.stringify(v)); setCustomised(false); setBusy(false);
    setMsg({ kind: 'ok', text: 'Reset to the original content. ' + (await publish()) });
  }

  if (!value) return <p class="adm-muted">Loading…</p>;

  return (
    <div class="adm-settings">
      <div class="adm-toolbar adm-sticky">
        <p class="adm-muted adm-small">{intro} {customised ? '' : <em>(showing built-in content)</em>}</p>
        <div class="adm-actions">
          {previewPath !== null && <button class="adm-btn" aria-pressed={live} title="See your changes beside the editor as you type (not live until you save)" onClick={() => setLive(!live)}>{live ? 'Hide preview' : 'Live preview'}</button>}
          {previewPath !== null && <button class="adm-btn" title="Open your unsaved changes in a new tab" onClick={() => openPreview(`settings:${settingsKey}`, value, previewPath)}>Preview ↗</button>}
          {viewHref && <a class="adm-btn" href={viewHref.startsWith("/") ? siteUrl(viewHref) : viewHref} target="_blank" rel="noopener">View live ↗</a>}
          {customised && <button class="adm-btn" disabled={busy} onClick={reset}>Reset to original</button>}
          <button class="adm-btn primary" data-save disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : dirty ? 'Save & publish' : 'Saved'}</button>
        </div>
      </div>
      <RestoreBanner storageKey={`settings:${settingsKey}`} current={JSON.parse(saved)} onRestore={(v: Record<string, any>) => setValue(merge(defaults[settingsKey], v) as Record<string, any>)} />
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <div class={live ? 'adm-has-live' : undefined}>
        <div class="adm-card">
          <Fields schema={schema} value={value} onChange={setValue} pickImage={pickMedia} />
        </div>
        {live && previewPath !== null && <LivePreview draftKey={`settings:${settingsKey}`} value={value} path={previewPath} onClose={() => setLive(false)} />}
      </div>
    </div>
  );
}
