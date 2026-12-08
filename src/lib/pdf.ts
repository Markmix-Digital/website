// Branded PDFs: proposals (from a lead) and invoices / receipts (from a payment request).
// Built with pdf-lib on the server; Space Grotesk is embedded (with the ₵ sign) so they look the
// same everywhere, including when shared on WhatsApp.
import { PDFDocument, PDFString, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import f400 from '../assets/pdf-fonts/SpaceGrotesk-400.ttf?inline';
import f500 from '../assets/pdf-fonts/SpaceGrotesk-500.ttf?inline';
import f700 from '../assets/pdf-fonts/SpaceGrotesk-700.ttf?inline';
import logoPng from '../assets/pdf-fonts/logo.png?inline';

const bytes = (dataUrl: string) => Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
const hex = (h: string): RGB => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const C = { navy: hex('#0F172A'), ink: hex('#1F2937'), muted: hex('#6B7280'), line: hex('#E5E7EB'), soft: hex('#F3F4F6'), blue: hex('#2563EB'), coral: hex('#FF5A4E'), green: hex('#16A34A'), white: rgb(1, 1, 1) };
const W = 595.28, H = 841.89, M = 48;

export interface Brand { name: string; siteUrl: string; email: string; phone: string; whatsapp: string; signature: string }

class Doc {
  pdf!: PDFDocument; page!: PDFPage; y = 0; reg!: PDFFont; med!: PDFFont; bold!: PDFFont;
  static async create(title: string) {
    const d = new Doc();
    d.pdf = await PDFDocument.create();
    d.pdf.registerFontkit(fontkit);
    d.pdf.setTitle(title); d.pdf.setAuthor('Markmix Digital'); d.pdf.setCreator('markmix-digital.vercel.app'); d.pdf.setProducer('Markmix Digital');
    [d.reg, d.med, d.bold] = await Promise.all([f400, f500, f700].map((f) => d.pdf.embedFont(bytes(f), { subset: true })));
    return d;
  }
  newPage() { this.page = this.pdf.addPage([W, H]); this.y = H - M; }
  ensure(h: number) { if (this.y - h < M + 40) { this.footer(); this.newPage(); this.y -= 10; } }
  text(s: string, x: number, y: number, size: number, font: PDFFont, color = C.ink) { this.page.drawText(s, { x, y, size, font, color }); }
  width(s: string, size: number, font: PDFFont) { return font.widthOfTextAtSize(s, size); }
  wrap(s: string, size: number, font: PDFFont, max: number) {
    const out: string[] = [];
    for (const para of String(s).replace(/\r/g, '').split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const t = line ? `${line} ${w}` : w;
        if (this.width(t, size, font) > max && line) { out.push(line); line = w; } else line = t;
      }
      out.push(line);
    }
    return out;
  }
  para(s: string, size = 10.5, font = this.reg, color = C.ink, max = W - 2 * M, x = M, gap = 1.4) {
    for (const l of this.wrap(s, size, font, max)) { this.ensure(size * gap); this.text(l, x, this.y - size, size, font, color); this.y -= size * gap; }
  }
  heading(s: string) { this.ensure(40); this.y -= 11; this.text(s.toUpperCase(), M, this.y - 9, 9, this.bold, C.blue); this.y -= 16; }
  rule(color = C.line) { this.page.drawLine({ start: { x: M, y: this.y }, end: { x: W - M, y: this.y }, thickness: 0.8, color }); }
  async header(kind: string, ref: string, date: string, brand: Brand) {
    this.newPage();
    const logo = await this.pdf.embedPng(bytes(logoPng));
    this.page.drawImage(logo, { x: M, y: this.y - 34, width: 34, height: 34 });
    this.text('Markmix', M + 44, this.y - 22, 16, this.bold, C.navy);
    this.text('Digital', M + 44 + this.width('Markmix ', 16, this.bold), this.y - 22, 16, this.med, C.blue);
    this.text(brand.siteUrl.replace(/^https?:\/\//, ''), M + 44, this.y - 34, 8.5, this.reg, C.muted);
    const kw = this.width(kind, 20, this.bold);
    this.text(kind, W - M - kw, this.y - 20, 20, this.bold, C.navy);
    const meta = `${ref}  ·  ${date}`;
    this.text(meta, W - M - this.width(meta, 9, this.reg), this.y - 34, 9, this.reg, C.muted);
    this.y -= 52; this.rule(C.navy); this.y -= 6;
  }
  footer() {
    const p = this.page, s = 'Markmix Digital · Websites, web apps & digital tools';
    p.drawText(s, { x: M, y: 28, size: 8, font: this.reg, color: C.muted });
    const n = `Page ${this.pdf.getPageCount()}`;
    p.drawText(n, { x: W - M - this.reg.widthOfTextAtSize(n, 8), y: 28, size: 8, font: this.reg, color: C.muted });
  }
  /** Two-column details box. */
  table(rows: [string, string, boolean?][], opts: { strong?: number[] } = {}) {
    const lw = 170, pad = 8;
    for (const [i, [k, v, hl]] of rows.entries()) {
      const lines = this.wrap(v, 10.5, this.med, W - 2 * M - lw - 2 * pad);
      const h = Math.max(1, lines.length) * 14 + 2 * pad - 4;
      this.ensure(h);
      if (hl || opts.strong?.includes(i)) this.page.drawRectangle({ x: M, y: this.y - h, width: W - 2 * M, height: h, color: C.soft });
      this.text(k, M + pad, this.y - pad - 10, 9.5, this.reg, C.muted);
      lines.forEach((l, j) => this.text(l, M + lw, this.y - pad - 10 - j * 14, 10.5, hl ? this.bold : this.med, C.ink));
      this.y -= h;
      this.page.drawLine({ start: { x: M, y: this.y }, end: { x: W - M, y: this.y }, thickness: 0.6, color: C.line });
    }
  }
  bullets(items: string[], size = 10.5) {
    for (const it of items.filter(Boolean)) {
      const lines = this.wrap(it, size, this.reg, W - 2 * M - 16);
      this.ensure(lines.length * size * 1.45);
      this.page.drawCircle({ x: M + 4, y: this.y - size * 0.65, size: 1.8, color: C.blue });
      lines.forEach((l, j) => this.text(l, M + 14, this.y - size - j * size * 1.45, size, this.reg, C.ink));
      this.y -= lines.length * size * 1.45 + 2;
    }
  }
  button(label: string, url: string) {
    this.ensure(48); this.y -= 8;
    const w = this.width(label, 11, this.bold) + 36, h = 30;
    this.page.drawRectangle({ x: M, y: this.y - h, width: w, height: h, color: C.blue });
    this.text(label, M + 18, this.y - h / 2 - 4, 11, this.bold, C.white);
    // clickable area
    const ctx = this.pdf.context;
    const annot = ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [M, this.y - h, M + w, this.y], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) } });
    const ref = ctx.register(annot);
    const annots = this.page.node.Annots();
    if (annots) annots.push(ref); else this.page.node.set(ctx.obj('Annots') as never, ctx.obj([ref]));
    this.y -= h + 6;
    this.para(url, 8, this.reg, C.muted);
  }
  async save() { this.footer(); return this.pdf.save(); }
}

const day = (d: string | Date) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const contactLine = (b: Brand) => [b.email, b.whatsapp && `WhatsApp ${b.whatsapp}`, b.phone && b.phone !== b.whatsapp && b.phone].filter(Boolean).join('  ·  ');

export interface ProposalInput {
  brand: Brand; ref: string; date: Date; validDays: number;
  client: { name: string; company: string; email: string; phone: string };
  request: string;
  pkg: { name: string; summary: string; details: string; features: string[]; bonus: string };
  currency: string; base: number; full: number; discountPercent: number; discountLabel: string;
  deposit: number | null; depositPercent: number; instalments: number;
  terms: string[]; payUrl: string;
}
const cur = (c: string, n: number) => `${c} ${Math.round(n).toLocaleString('en-GH')}`;

export async function proposalPdf(p: ProposalInput) {
  const d = await Doc.create(`Proposal for ${p.client.company || p.client.name}`);
  await d.header('PROPOSAL', p.ref, day(p.date), p.brand);
  d.text('Prepared for', M, d.y - 10, 9, d.reg, C.muted);
  d.y -= 14;
  d.para(p.client.company ? `${p.client.name}, ${p.client.company}` : p.client.name, 15, d.bold, C.navy);
  d.para([p.client.email, p.client.phone].filter(Boolean).join('  ·  '), 9.5, d.reg, C.muted);
  d.y -= 4;
  d.para(`Thank you for considering Markmix Digital. Here is what we propose, what it costs and how we will work together. This proposal is valid until ${day(new Date(p.date.getTime() + p.validDays * 864e5))}.`, 10.5, d.reg, C.ink);

  if (p.request.trim()) { d.heading('What you asked for'); d.para(p.request.trim().slice(0, 1200), 10, d.reg, C.muted); }

  d.heading(`Our proposal: ${p.pkg.name}`);
  if (p.pkg.summary) d.para(p.pkg.summary, 11, d.med, C.ink);
  if (p.pkg.details) d.para(p.pkg.details, 9.5, d.reg, C.muted);
  d.y -= 4;
  d.bullets(p.pkg.features);
  if (p.pkg.bonus) { d.y -= 2; d.para(`+ ${p.pkg.bonus}`, 10.5, d.bold, C.blue); }

  d.heading('Investment');
  const rows: [string, string, boolean?][] = [];
  if (p.discountPercent) {
    rows.push(['Standard price', cur(p.currency, p.base)]);
    rows.push([`${p.discountLabel || 'Discount'} (−${p.discountPercent}%)`, `− ${cur(p.currency, p.base - p.full)}`]);
  }
  rows.push(['Total', cur(p.currency, p.full), true]);
  if (p.deposit) {
    rows.push([`Deposit to start (${p.depositPercent}%)`, cur(p.currency, p.deposit)]);
    rows.push(['Balance at launch', cur(p.currency, p.full - p.deposit)]);
  }
  if (p.instalments >= 2) rows.push(['Or pay in instalments', `${p.instalments} monthly payments of ${cur(p.currency, p.full / p.instalments)}`]);
  d.table(rows);
  if (p.discountPercent) { d.y -= 6; d.para('The founding-client discount is in return for a short testimonial and permission to show your project once it is live.', 9, d.reg, C.muted); }

  if (p.terms.length) { d.heading('How we work'); d.bullets(p.terms, 10); }

  d.heading('Next steps');
  d.bullets([
    'Reply to this proposal (email or WhatsApp) with any questions or changes.',
    p.deposit ? `Pay the ${cur(p.currency, p.deposit)} deposit to book your start date.` : 'Confirm, and we will send your payment link.',
    'We share a timeline, then design, build and launch together.',
  ]);
  if (p.payUrl) d.button(p.deposit ? `Pay the ${cur(p.currency, p.deposit)} deposit` : 'Pay now', p.payUrl);

  d.y -= 10; d.ensure(60); d.rule(); d.y -= 16;
  d.para(p.brand.signature || 'Markmix Digital', 10.5, d.med, C.ink);
  const cl = contactLine(p.brand); if (cl) d.para(cl, 9, d.reg, C.muted);
  return d.save();
}

export interface InvoiceInput {
  brand: Brand;
  payment: { reference: string; name: string; email: string; description: string; amount_minor: number; currency: string; status: string; paid_at: string | null; channel: string; created_at: string; note: string };
  payUrl: string;
}

export async function invoicePdf(p: InvoiceInput) {
  const pay = p.payment, paid = pay.status === 'paid';
  const d = await Doc.create(`${paid ? 'Receipt' : 'Invoice'} ${pay.reference}`);
  await d.header(paid ? 'RECEIPT' : 'INVOICE', pay.reference, day(paid && pay.paid_at ? pay.paid_at : pay.created_at), p.brand);
  d.text(paid ? 'Received from' : 'Bill to', M, d.y - 10, 9, d.reg, C.muted); d.y -= 14;
  d.para(pay.name || pay.email, 15, d.bold, C.navy);
  if (pay.email) d.para(pay.email, 9.5, d.reg, C.muted);
  d.y -= 6;
  const amount = (pay.amount_minor / 100).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const c = pay.currency === 'GHS' ? 'GH₵' : pay.currency;
  d.heading('Details');
  d.table([
    ['Description', pay.description],
    ['Reference', pay.reference],
    ['Date', day(pay.created_at)],
    ...(paid ? [['Paid on', `${pay.paid_at ? day(pay.paid_at) : ''}${pay.channel ? ` (${pay.channel.replace(/_/g, ' ')})` : ''}`] as [string, string]] : []),
    [paid ? 'Amount paid' : 'Amount due', `${c} ${amount}`, true],
  ]);
  d.y -= 18;
  // Status stamp
  const label = paid ? 'PAID' : pay.status === 'cancelled' ? 'CANCELLED' : 'DUE';
  const col = paid ? C.green : pay.status === 'cancelled' ? C.muted : C.coral;
  const sw = d.width(label, 12, d.bold) + 24;
  d.page.drawRectangle({ x: M, y: d.y - 24, width: sw, height: 24, borderColor: col, borderWidth: 1.5, color: C.white });
  d.text(label, M + 12, d.y - 16.5, 12, d.bold, col); d.y -= 34;
  if (!paid && pay.status === 'pending' && p.payUrl) { d.para('Pay securely by mobile money or card:', 10.5, d.reg, C.ink); d.button('Pay now', p.payUrl); }
  if (paid) d.para('Thank you for your payment.', 11, d.med, C.ink);
  d.y -= 16; d.ensure(60); d.rule(); d.y -= 16;
  d.para(p.brand.signature || 'Markmix Digital', 10.5, d.med, C.ink);
  const cl = contactLine(p.brand); if (cl) d.para(cl, 9, d.reg, C.muted);
  return d.save();
}
