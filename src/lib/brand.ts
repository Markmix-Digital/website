import { getContent } from './content';
import { mailConfig, siteBase } from './api';
import type { Brand } from './pdf';

/** Contact details printed on PDFs. */
export async function brandInfo(): Promise<Brand> {
  const [{ site }, mail] = await Promise.all([getContent(), mailConfig()]);
  return { name: `${site.name} ${site.nameAccent}`.trim(), siteUrl: siteBase(), email: site.email || mail.replyTo, phone: site.phone || '', whatsapp: site.whatsapp || '', signature: mail.signature };
}
