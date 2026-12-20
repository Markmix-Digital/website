import type { APIRoute } from 'astro';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import logo from '../../assets/logo-mark.png?inline';
import grotesk700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?inline';
import mono400 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff?inline';
import { getContent } from '../../lib/content';
import type { ShareSettings } from '../../content/defaults';
import { mediaPrefix } from '../../lib/share';

export const prerender = false;

const fromDataUrl = (u: string) => Buffer.from(u.slice(u.indexOf(',') + 1), 'base64');
const fonts = [
  { name: 'Grotesk', data: fromDataUrl(grotesk700), weight: 700 as const, style: 'normal' as const },
  { name: 'Mono', data: fromDataUrl(mono400), weight: 400 as const, style: 'normal' as const },
];

type Card = ShareSettings['card'];
const HEX = /^#[0-9a-f]{6}$/i;
const MEDIA = mediaPrefix();

/** A picture as a PNG data URL (any format, WebP too), cropped to w×h, or '' if it can't be read. */
async function picture(src: string | undefined, w: number, h = w): Promise<string> {
  if (!src || !(/^https:\/\//.test(src) || (MEDIA && src.startsWith(MEDIA)))) return '';
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(5000) });
    if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '')) return '';
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8_000_000) return '';
    const { default: sharp } = await import('sharp');
    const png = await sharp(buf).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).png().toBuffer();
    return `data:image/png;base64,${png.toString('base64')}`;
  } catch {
    return '';
  }
}

/** Unsaved look from the dashboard's sample (?s=…). Pictures only from your own media library. Never cached. */
function draftCard(raw: string | null): Partial<Card> | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Partial<Card>;
    const own = (u: unknown) => (typeof u === 'string' && MEDIA && u.startsWith(MEDIA) ? u : '');
    return {
      showLogo: c.showLogo !== false, background: own(c.background),
      accent: typeof c.accent === 'string' && HEX.test(c.accent) ? c.accent : '',
      footerLeft: String(c.footerLeft ?? '').slice(0, 40), footerRight: String(c.footerRight ?? '').slice(0, 40),
    };
  } catch {
    return null;
  }
}

// Tiny element helper so we don't need JSX here.
type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

/** Branded 1200×630 share image: /api/og?title=…&kicker=… (look set in Dashboard → Share previews). */
export const GET: APIRoute = async ({ url }) => {
  const { site, theme, share } = await getContent();
  const draft = draftCard(url.searchParams.get('s'));
  const card: Partial<Card> = draft ?? share?.card ?? {};
  const title = (url.searchParams.get('title') || site.defaultTitle).slice(0, 120);
  const kicker = (url.searchParams.get('kicker') || '').slice(0, 40);
  const accent = card.accent && HEX.test(card.accent) ? card.accent : HEX.test(theme.dark.accent) ? theme.dark.accent : '#3b82f6';
  const bg = HEX.test(theme.dark.bg) ? theme.dark.bg : '#070a12';
  const size = title.length > 60 ? 46 : title.length > 28 ? 58 : 74;
  const footerLeft = (card.footerLeft || (url.host || 'markmix-digital.vercel.app').replace(/^www\./, '')).trim();
  const footerRight = (card.footerRight || site.location || '').trim();
  const backdrop = card.background ? await picture(card.background, 1200, 630) : '';

  try {
    const svg = await satori(
      el('div', {
        width: 1200, height: 630, display: 'flex', position: 'relative', background: bg, color: '#e8ecf6', fontFamily: 'Grotesk',
        backgroundImage: `radial-gradient(circle at 80% 0%, ${accent}55, transparent 50%)`,
      }, [
        ...(backdrop ? [
          { type: 'img', props: { src: backdrop, width: 1200, height: 630, style: { position: 'absolute', top: 0, left: 0, width: 1200, height: 630 } } } as Node,
          // Darkened so the words stay readable on any picture.
          el('div', { position: 'absolute', top: 0, left: 0, width: 1200, height: 630, display: 'flex', backgroundImage: `linear-gradient(90deg, ${bg}f2 0%, ${bg}d9 55%, ${bg}99 100%)` }),
        ] : []),
        el('div', { position: 'absolute', top: 64, left: 80, display: 'flex', alignItems: 'center', gap: 18, fontSize: 30 }, [
          ...(card.showLogo !== false ? [el('div', { width: 60, height: 60, borderRadius: 16, background: '#f5f3ee', display: 'flex', alignItems: 'center', justifyContent: 'center' }, { type: 'img', props: { src: /^https:\/\//.test(site.logoUrl || '') ? site.logoUrl : logo, width: 44, height: 44 } } as Node)] : []),
          el('div', { display: 'flex', gap: 10 }, [el('div', { display: 'flex' }, site.name), el('div', { display: 'flex', color: accent }, site.nameAccent)]),
        ]),
        el('div', { position: 'absolute', left: 80, right: 80, bottom: 128, display: 'flex', flexDirection: 'column', gap: 18 }, [
          ...(kicker ? [el('div', { display: 'flex', fontFamily: 'Mono', fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: accent }, kicker)] : []),
          el('div', { display: 'flex', fontSize: size, lineHeight: 1.1, letterSpacing: -1, color: '#ffffff' }, title),
        ]),
        el('div', { position: 'absolute', left: 80, right: 80, bottom: 56, display: 'flex', justifyContent: 'space-between', fontFamily: 'Mono', fontSize: 24, color: '#9aa4bd' }, [
          el('div', { display: 'flex' }, footerLeft),
          el('div', { display: 'flex' }, footerRight),
        ]),
      ]) as unknown as Parameters<typeof satori>[0],
      { width: 1200, height: 630, fonts },
    );
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
    return new Response(new Uint8Array(png), {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': draft ? 'no-store' : 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800' },
    });
  } catch (e) {
    console.error('[og]', e);
    return Response.redirect(new URL('/icon-512.png', url), 302);
  }
};
