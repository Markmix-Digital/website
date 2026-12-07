/**
 * Where a lead came from, in plain words ("Google", "Instagram", "lordbismark.me", "Direct / unknown"),
 * from the campaign tag (utm_source) if there is one, otherwise the site that linked to us.
 */
const KNOWN: [RegExp, string][] = [
  [/google/, 'Google'], [/bing/, 'Bing'], [/duckduckgo/, 'DuckDuckGo'],
  [/instagram|^ig$/, 'Instagram'], [/facebook|^fb$|fb\.com|messenger/, 'Facebook'],
  [/(^|\.)x\.com|twitter|^t\.co$/, 'X'], [/whatsapp|wa\.me/, 'WhatsApp'], [/linkedin|lnkd\.in/, 'LinkedIn'],
  [/tiktok/, 'TikTok'], [/youtube|youtu\.be/, 'YouTube'], [/snapchat/, 'Snapchat'], [/threads/, 'Threads'],
  [/bsky|blacksky/, 'Bluesky'], [/lordbismark\.me/, 'lordbismark.me'], [/github/, 'GitHub'],
  [/mail|newsletter/, 'Email'],
];

export function channelOf(src: { utm_source?: string; referrer?: string }): string {
  const tag = (src.utm_source || '').trim().toLowerCase();
  let host = '';
  try { host = src.referrer ? new URL(src.referrer).hostname.replace(/^www\./, '').toLowerCase() : ''; } catch { /* not a URL */ }
  for (const v of [tag, host]) {
    if (!v) continue;
    const hit = KNOWN.find(([re]) => re.test(v));
    if (hit) return hit[1];
  }
  return tag ? tag.slice(0, 40) : host ? host.slice(0, 60) : 'Direct / unknown';
}
