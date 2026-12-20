// Favicon and app icons: the Markmix mx logo on a light rounded tile (or the image set in the dashboard).
import { isImageUrl } from './share';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import grotesk700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?inline';
import { getContent } from './content';
import defaultLogo from '../assets/logo-mark.png?inline';

/** Tile colour behind the logo: white, so the mx mark shows in light and dark browser tabs. */
export const TILE = '#ffffff';

const font = Buffer.from(grotesk700.slice(grotesk700.indexOf(',') + 1), 'base64');
const hex = (v: string, fallback: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : fallback);

export interface IconLook { text: string; bg: string; accent: string; image: string }

export async function iconLook(): Promise<IconLook> {
  const { site, theme } = await getContent();
  const text = (site.iconText || site.name?.[0] || 'M').trim().slice(0, 3);
  const pick = [site.faviconUrl, site.logoUrl].find(isImageUrl)?.trim() || '';
  return { text, bg: TILE, accent: hex(theme.dark.accent, '#3b82f6'), image: pick };
}

/**
 * Square icon as SVG (letters become shapes, so no font is needed to show it).
 * maskable: full-bleed background with the letters inside Android's safe zone.
 */
export async function iconSvg(look: IconLook, size = 512, maskable = false): Promise<string> {
  const n = look.text.length;
  // Syne is a wide face: keep the letters well inside the square (and inside Android's safe zone when maskable).
  const fontSize = Math.round(size * (maskable ? 0.78 : 1) * (n >= 3 ? 0.27 : n === 2 ? 0.38 : 0.6));
  return satori(
    {
      type: 'div',
      props: {
        style: {
          width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: look.bg, borderRadius: maskable ? 0 : Math.round(size * 0.22),
          color: look.accent, fontFamily: 'Grotesk', fontSize, letterSpacing: Math.round(-fontSize * 0.06), lineHeight: 1,
        },
        children: look.text,
      },
    } as any,
    { width: size, height: size, fonts: [{ name: 'Grotesk', data: font, weight: 700, style: 'normal' }] },
  );
}

export const svgToPng = (svg: string, size: number) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();

/** Pack PNG images into a .ico file (modern browsers and Windows accept PNG inside ICO). */
export function pngsToIco(images: { size: number; png: Uint8Array }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const o = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, o); header.writeUInt8(size >= 256 ? 0 : size, o + 1);
    header.writeUInt8(0, o + 2); header.writeUInt8(0, o + 3);
    header.writeUInt16LE(1, o + 4); header.writeUInt16LE(32, o + 6);
    header.writeUInt32LE(png.length, o + 8); header.writeUInt32LE(offset, o + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((i) => Buffer.from(i.png))]);
}

/** Icons change rarely: let browsers keep them a day and the edge refresh them in the background. */
export const iconHeaders = (type: string) => ({
  'Content-Type': type,
  'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
});

/**
 * The uploaded icon image as a PNG data URL, or null. Any picture works (PNG, JPEG, WebP, AVIF, GIF,
 * SVG): it's converted once, keeping its shape (logos aren't cropped).
 */
async function imageData(url: string): Promise<{ dataUrl: string; type: string } | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    const type = (res.headers.get('content-type') || '').split(';')[0];
    if (!res.ok || !/^image\//.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8_000_000) return null;
    const { default: sharp } = await import('sharp');
    const png = await sharp(buf, { density: 300 }).rotate().resize(1024, 1024, { fit: 'inside', withoutEnlargement: false }).png().toBuffer();
    return { dataUrl: `data:image/png;base64,${png.toString('base64')}`, type: 'image/png' };
  } catch {
    return null;
  }
}

/** The logo centred on a rounded off-white tile (full-bleed when maskable, with Android's safe zone). */
const imageSvg = (dataUrl: string, size: number, bg: string, maskable: boolean) => {
  const pad = size * (maskable ? 0.2 : 0.15);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" rx="${maskable ? 0 : Math.round(size * 0.22)}" fill="${bg}"/>` +
    `<image href="${dataUrl}" x="${pad}" y="${pad}" width="${size - 2 * pad}" height="${size - 2 * pad}" preserveAspectRatio="xMidYMid meet"/>` +
    `</svg>`;
};

/** The image to draw: the one set in the dashboard, else the built-in Markmix logo. */
async function logoImage(look: IconLook) {
  return (look.image && (await imageData(look.image))) || { dataUrl: defaultLogo, type: 'image/png' };
}

/** The icon as SVG text. */
export async function iconAsSvg(size = 512, maskable = false): Promise<string> {
  const look = await iconLook();
  return imageSvg((await logoImage(look)).dataUrl, size, look.bg, maskable);
}

/** The icon as PNG at a given size (any uploaded picture works: it's converted to PNG first). */
export async function iconAsPng(size: number, maskable = false): Promise<Buffer> {
  const look = await iconLook();
  let img = await logoImage(look);
  if (!/png|jpeg/.test(img.type)) img = { dataUrl: defaultLogo, type: 'image/png' };
  try { return Buffer.from(svgToPng(imageSvg(img.dataUrl, size, look.bg, maskable), size)); }
  catch { return Buffer.from(svgToPng(await iconSvg(look, size, maskable), size)); }
}
