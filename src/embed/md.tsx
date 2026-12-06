// The Markmix Digital dashboard, packaged so ctrl.lordbismark.me can open it at /md.
// Built by vite.embed.config.mjs into public/embed/md.js (+ md.css) on every deploy.
//
//   const { mount } = await import('https://markmix-digital.vercel.app/embed/md.js');
//   mount(element, { client, basePath: '/md', switchHref: '/overview', switchLabel: 'lordbismark.me' });
//
// `client` is lordbismark.me's signed-in Supabase connection (same project), so there's no second sign-in.
import { render } from 'preact';
import type { SupabaseClient } from '@supabase/supabase-js';
import AdminApp from '../components/admin/AdminApp';
import { configure } from '../components/admin/runtime';
import '../styles/global.css';

export interface MountOptions {
  client: SupabaseClient;
  basePath: string;
  switchHref: string;
  switchLabel?: string;
}

export const version = 1;

export function mount(el: HTMLElement, opts: MountOptions) {
  // The dashboard's styles sit next to this file.
  if (!document.querySelector('link[data-mm-embed]')) {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = new URL('./md.css', import.meta.url).href; css.dataset.mmEmbed = '';
    document.head.appendChild(css);
  }
  configure({
    client: opts.client,
    basePath: opts.basePath.replace(/\/$/, ''),
    siteOrigin: new URL(import.meta.url).origin, // wherever this file was loaded from (the Markmix site)
    switchHref: opts.switchHref,
    switchLabel: opts.switchLabel || 'lordbismark.me',
  });
  el.classList.add('mm-embed');
  render(<AdminApp initial="overview" />, el);
  return () => render(null, el);
}
