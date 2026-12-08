import type { Project } from './Work';

/**
 * Ready-written portfolio entries for things you've already built. They're added as hidden drafts:
 * check the words, add screenshots or results, then tick "Show on the website" and save.
 */
export const STARTER_PROJECTS: Omit<Project, 'id' | 'sort_order'>[] = [
  {
    slug: 'mxpass', title: 'MXPass', category: 'Web app', client: 'Markmix Digital (own product)', year: '2026',
    summary: 'A private, offline password manager that works with KeePass files. Nothing ever leaves your device.',
    body: [
      '## The challenge',
      'Most password managers keep your passwords on their servers and need an account. We wanted one that is free, works without the internet, and never sends anything anywhere, while still opening the KeePass files many people already use.',
      '',
      '## What we built',
      '- A full password manager that runs in the browser and installs like an app, on phones and computers',
      '- Opens and saves KeePass .kdbx files, so vaults also work in KeePass, KeePassXC and KeePassDX',
      '- Fingerprint and Face ID unlock, two-factor codes, password generator, breach check and an emergency kit',
      '- Optional cloud sync (Dropbox, Google Drive, OneDrive, WebDAV) that people can switch on if they want it',
      '- Windows and Android versions built from the same code',
      '',
      '## The result',
      'A fast, private tool anyone can use for free at markmix-digital.vercel.app/tools/mxpass. It is blocked from the network by design: no accounts, no tracking.',
    ].join('\n'),
    cover_url: '/work/mxpass-cover.webp',
    gallery: ['/work/mxpass-desktop.webp', '/work/mxpass-welcome.webp', '/work/mxpass-phone.webp'],
    tags: ['Web app', 'Offline', 'Security', 'KeePass', 'Windows', 'Android'],
    link_url: '/tools/mxpass', link_label: 'Try MXPass', featured: true, published: false,
    results: [
      { value: '0', label: 'passwords sent to any server' },
      { value: '100%', label: 'works offline' },
      { value: '3', label: 'platforms: web, Windows, Android' },
    ],
    seo_title: 'MXPass: private offline password manager', seo_description: 'How Markmix Digital built MXPass, a free KeePass-compatible password manager that works offline and never sends your data anywhere.', noindex: false,
  },
  {
    slug: 'lordbismark-me', title: 'lordbismark.me', category: 'Website', client: 'Lord Bismark', year: '2026',
    summary: 'A personal website and portfolio with its own dashboard, blog, photography and projects.',
    body: [
      '## The challenge',
      'A personal site that shows projects, writing and photography, loads fast on mobile data, and can be updated from a phone without touching code.',
      '',
      '## What we built',
      '- A fast, mobile-friendly site with light and dark mode',
      '- A private dashboard to edit every page, write blog posts and manage photos',
      '- Projects, photography gallery, blog and contact form, ready for Google',
      '- Automatic weekly backups and uptime checks',
      '',
      '## The result',
      'A site that is quick to load, easy to keep up to date, and ready to grow with new sections.',
    ].join('\n'),
    cover_url: '/work/lordbismark-cover.webp',
    gallery: ['/work/lordbismark-desktop.webp', '/work/lordbismark-phone.webp'],
    tags: ['Website', 'Dashboard', 'Blog', 'Portfolio'],
    link_url: 'https://lordbismark.me', link_label: 'Visit the site', featured: false, published: false,
    results: [], seo_title: '', seo_description: '', noindex: false,
  },
  {
    slug: 'oscar-wizzy-foundation', title: 'Oscar Wizzy Foundation', category: 'Website', client: 'Oscar Wizzy Foundation', year: '2026',
    summary: 'A website for a foundation: its story, its work and how people can support it.',
    body: [
      '## The challenge',
      'The foundation needed a clear, trustworthy home online: somewhere to tell its story, show its work and make it easy for people to get involved.',
      '',
      '## What we built',
      '- A mobile-friendly website with the foundation’s story, mission and programmes',
      '- Pages for its work, news and ways to support or get in touch',
      '- Set up for Google and easy sharing on social media',
      '',
      '## The result',
      'A professional website the foundation can share with partners, donors and volunteers.',
    ].join('\n'),
    cover_url: '', gallery: [],
    tags: ['Website', 'Non-profit'],
    link_url: 'https://oscar-wizzy-foundation.vercel.app', link_label: 'Visit the site', featured: false, published: false,
    results: [], seo_title: '', seo_description: '', noindex: false,
  },
];
