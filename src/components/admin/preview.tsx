import { useEffect, useRef, useState } from 'preact/hooks';
import { db, friendlyError } from './db';
import { api } from './runtime';

/** The signed-in admin's token, for preview addresses. */
export async function accessToken() {
  const { data } = await db()!.auth.getSession();
  return data.session?.access_token ?? '';
}

/** Address of the preview of a page of the site, e.g. previewUrl('/pricing'). */
export async function previewUrl(path: string) {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return api(`/preview${clean ? `/${clean}` : ''}?t=${encodeURIComponent(await accessToken())}&_=${Date.now()}`);
}

/** Save unsaved changes as a draft, so previews show them (they never go live by themselves). */
export async function saveDraft(draftKey: string, value: unknown) {
  return db()!.from('mm_drafts').upsert({ key: draftKey, value, updated_at: new Date().toISOString() });
}

/** Forget a preview draft once the real thing is saved (older drafts are ignored anyway). */
export async function clearDraft(draftKey: string) {
  try { await db()!.from('mm_drafts').delete().eq('key', draftKey); } catch { /* fine: newer saves win over drafts */ }
}

/** Open your unsaved changes in a new tab. */
export async function openPreview(draftKey: string, value: unknown, path: string) {
  const tab = window.open('about:blank', '_blank');
  const { error } = await saveDraft(draftKey, value);
  if (error) { tab?.close(); alert(friendlyError(error.message)); return; }
  const url = await previewUrl(path);
  if (tab) tab.location.href = url; else window.location.href = url;
}

/**
 * Live preview beside the editor: the real page with your unsaved changes, redrawn a moment after
 * you stop typing, keeping your place on the page. On phones it sits in the lower half of the
 * screen and can be minimised.
 */
export function LivePreview({ draftKey, value, path, onClose, float = false }: { draftKey: string; value: unknown; path: string; onClose: () => void; /** Pinned to the right of the screen. */ float?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<'saving' | 'loading' | 'ready' | 'error'>('saving');
  const [err, setErr] = useState('');
  const [device, setDevice] = useState<'phone' | 'desktop'>(() => (innerWidth < 1100 ? 'phone' : 'desktop'));
  const [n, setN] = useState(0);
  const [small, setSmall] = useState(false);
  const url = useRef('');
  const first = useRef(true);
  useEffect(() => { document.body.classList.add('adm-live-on'); return () => document.body.classList.remove('adm-live-on'); }, []);
  const json = JSON.stringify(value);
  useEffect(() => {
    let stop = false;
    const t = setTimeout(async () => {
      first.current = false;
      setState('saving');
      const { error } = await saveDraft(draftKey, value);
      if (stop) return;
      if (error) { setErr(friendlyError(error.message)); setState('error'); return; }
      const f = frame.current;
      let y = 0;
      try { y = f?.contentWindow?.scrollY ?? 0; } catch { /* the site is on another address: can't keep the place */ }
      url.current = await previewUrl(path);
      if (!f || stop) return;
      setState('loading');
      f.onload = () => { try { f.contentWindow?.scrollTo(0, y); } catch { /* ignore */ } setState('ready'); };
      f.src = url.current;
    }, first.current ? 0 : 900);
    return () => { stop = true; clearTimeout(t); };
  }, [json, path, n]);
  return (
    <aside class={`adm-live${float ? ' float' : ''}${small ? ' small' : ''}`} aria-label="Live preview">
      <div class="adm-live-bar">
        <strong>Live preview</strong>
        <span class="adm-muted adm-small" role="status">{state === 'saving' ? 'Updating…' : state === 'loading' ? 'Loading…' : state === 'error' ? err : 'Up to date · not live yet'}</span>
        <span class="adm-actions">
          <button type="button" class="adm-btn sm adm-live-dev" aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}>Phone</button>
          <button type="button" class="adm-btn sm adm-live-dev" aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>Desktop</button>
          <button type="button" class="adm-btn sm" onClick={() => setN(n + 1)} title="Redraw now" aria-label="Redraw now">↻</button>
          <button type="button" class="adm-btn sm" onClick={() => url.current && window.open(url.current, '_blank')}>New tab ↗</button>
          <button type="button" class="adm-btn sm adm-live-min" aria-expanded={!small} onClick={() => setSmall(!small)}>{small ? 'Show' : 'Minimise'}</button>
          <button type="button" class="adm-btn sm" onClick={onClose} aria-label="Close live preview">✕</button>
        </span>
      </div>
      <div class={`adm-live-stage ${device}`}>
        <iframe ref={frame} title="Live preview of your unsaved changes" />
      </div>
    </aside>
  );
}
