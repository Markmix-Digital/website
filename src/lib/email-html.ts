// Branded HTML version of every email the site sends. The plain text stays as written (and is sent too,
// for mail apps that prefer it); this turns it into a clean Markmix layout:
//   blank line        → new paragraph
//   "- item" lines    → a bullet list
//   "Label: value"    → a tidy details table (when a paragraph is made only of such lines)
//   a line that is just a link → a button ("Pay securely" for payment links, "Open" otherwise)
//   other links       → clickable
// Email apps ignore most CSS, so everything is inline and table-based, and the logo is a PNG.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
const linkify = (s: string) => esc(s).replace(URL_RE, (u) => `<a href="${u}" style="color:#2563EB;text-decoration:underline">${u}</a>`);

const C = { navy: '#0F172A', ink: '#1F2937', muted: '#6B7280', line: '#E5E7EB', bg: '#F3F4F6', blue: '#2563EB', coral: '#FF5A4E' };
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;

function buttonFor(url: string, label?: string) {
  const text = label || (/\/pay\?r=/.test(url) ? 'Pay securely' : /\/api\/docs\//.test(url) ? 'Download PDF' : /\/dashboard|\/md\b/.test(url) ? 'Open the dashboard' : 'Open');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr><td style="border-radius:10px;background:${C.blue}">
<a href="${esc(url)}" style="display:inline-block;padding:13px 22px;font:600 15px ${FONT};color:#ffffff;text-decoration:none;border-radius:10px">${esc(text)} &rarr;</a>
</td></tr></table>`;
}

function block(lines: string[]): string {
  const trimmed = lines.map((l) => l.trimEnd());
  // A lone link → button
  if (trimmed.length === 1 && /^https?:\/\/\S+$/.test(trimmed[0].trim())) return buttonFor(trimmed[0].trim());
  // Bullet list
  if (trimmed.every((l) => /^\s*[-•]\s+/.test(l))) {
    return `<ul style="margin:0 0 16px;padding-left:20px;color:${C.ink};font:15px/1.6 ${FONT}">${trimmed.map((l) => `<li style="margin:2px 0">${linkify(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
  }
  // Details table ("Label: value" lines)
  if (trimmed.length >= 2 && trimmed.every((l) => /^[A-Z][\w ()%/&'’.-]{1,40}:\s+\S/.test(l))) {
    const rows = trimmed.map((l) => { const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).trim()]; });
    return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 18px;border:1px solid ${C.line};border-radius:10px;border-collapse:separate">${rows
      .map(([k, v], i) => `<tr><td style="padding:10px 14px;${i ? `border-top:1px solid ${C.line};` : ''}font:13px ${FONT};color:${C.muted};width:38%;vertical-align:top">${esc(k)}</td><td style="padding:10px 14px;${i ? `border-top:1px solid ${C.line};` : ''}font:600 14px ${FONT};color:${C.ink}">${linkify(v)}</td></tr>`)
      .join('')}</table>`;
  }
  // Paragraph (a link on its own line inside a paragraph becomes a button after it)
  const lone = trimmed.filter((l) => /^https?:\/\/\S+$/.test(l.trim()));
  const textLines = trimmed.filter((l) => !lone.includes(l));
  const p = textLines.length ? `<p style="margin:0 0 16px;font:15px/1.6 ${FONT};color:${C.ink}">${textLines.map(linkify).join('<br>')}</p>` : '';
  return p + lone.map((u) => buttonFor(u.trim())).join('');
}

export function renderEmail(opts: { text: string; subject: string; siteUrl: string; brand: string; footer?: string }) {
  const base = opts.siteUrl.replace(/\/$/, '');
  const paras = opts.text.replace(/\r/g, '').split(/\n{2,}/).map((b) => b.split('\n')).filter((b) => b.some((l) => l.trim()));
  const body = paras.map(block).join('\n');
  const pre = esc(opts.text.replace(/\s+/g, ' ').slice(0, 120));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(opts.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${pre}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px">
<tr><td style="padding:0 4px 16px"><a href="${base}/" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle"><img src="${base}/email-logo.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px"></td>
<td style="vertical-align:middle;padding-left:10px;font:700 18px ${FONT};color:${C.navy}">Markmix <span style="color:${C.blue};font-weight:600">Digital</span></td>
</tr></table></a></td></tr>
<tr><td style="background:#ffffff;border-radius:16px;border:1px solid ${C.line};padding:28px 28px 12px">
${body}
</td></tr>
<tr><td style="padding:18px 6px;font:12px/1.6 ${FONT};color:${C.muted};text-align:center">
${esc(opts.footer || `${opts.brand} · Websites, web apps & digital tools`)}<br>
<a href="${base}/" style="color:${C.muted}">${esc(base.replace(/^https?:\/\//, ''))}</a>
</td></tr>
</table></td></tr></table></body></html>`;
}
