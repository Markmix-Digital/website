/** Every dashboard section; each has its own address, e.g. /dashboard/leads (or ctrl.lordbismark.me/md/leads). */
export const SECTION_IDS = [
  'overview', 'leads', 'payments', 'donations', 'visitors', 'home', 'services', 'work', 'testimonials', 'pricing', 'process', 'about', 'faq', 'contact', 'tools', 'pdfsuite', 'pages', 'notfound', 'seo', 'share',
  'site', 'theme', 'mail', 'media', 'admins', 'log', 'account',
] as const;

/** Sections only the super admin (you) sees: core settings that could break the whole site, admins and the change log. */
export const SUPER_ONLY = ['site', 'theme', 'mail', 'admins', 'log'] as const;
