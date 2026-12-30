import { PDF_SUITE_CATEGORIES, PDF_SUITE_FEATURED, PDF_SUITE_TOOLS } from './pdfsuite-tools';
// Built-in content for every editable part of the site.
// The dashboard saves changes to Supabase (mm_settings); anything not saved there falls back to these values.

export interface Link { label: string; href: string }
export interface Stat { value: string; label: string }
export interface Service { slug: string; icon: string; title: string; tagline: string; text: string; bullets: string[]; from: string }
export interface Package {
  name: string; price: string; period: string; summary: string; features: string[]; featured: boolean;
  /** Small scope line under the price, e.g. "1 page · 2 rounds of changes · about 1 week". */
  details?: string;
  /** Highlighted extra, e.g. "3 months of Care plan free". */
  bonus?: string;
  /** Let clients pay the deposit straight after sending the contact form (fixed-price packages only). */
  instantPay?: boolean;
  /** This package's own founding-client discount in %: blank = the main percentage, 0 = no discount. */
  discount?: string;
}
/** Launch prices, founding-client discount, deposit and instalments (Dashboard → Pricing). */
export interface PricingOffers {
  launch: { show: boolean; label: string; text: string };
  discount: { show: boolean; percent: string; label: string; text: string; appliesTo: 'one-time' | 'monthly' | 'all'; spotsLeft: string };
  deposit: { show: boolean; percent: string; text: string };
  instalments: { show: boolean; count: string; text: string };
  /** Pay-now option on the contact form for packages marked "instant pay". */
  instant: { show: boolean; label: string; note: string };
  termsTitle: string;
  terms: string[];
}
export interface Step { title: string; text: string; duration: string }

/**
 * Settings every page has: what Google and link previews show, whether it's hidden from search
 * engines, the small label above the heading, and which parts of the page show (and in what order).
 */
export interface PageControl {
  kicker: string;
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  noindex: boolean;
  sections: { id: string; show: boolean }[];
}
const page = (kicker: string, sections: string[] = [], hidden: string[] = []): PageControl => ({
  kicker, metaTitle: '', metaDescription: '', ogImage: '', noindex: false,
  sections: sections.map((id) => ({ id, show: !hidden.includes(id) })),
});

/** The parts of each page that can be shown, hidden and reordered in the dashboard. */
export const PAGE_SECTIONS = {
  services: { list: 'Services', process: 'How we work', faq: 'Questions', cta: 'Start-a-project banner' },
  pricing: { packages: 'Packages', faq: 'Questions', cta: 'Start-a-project banner' },
  about: { about: 'About the company (story, who we serve, what we do, values, founder)', process: 'How we work', cta: 'Start-a-project banner' },
  work_page: { projects: 'Projects', cta: 'Start-a-project banner' },
  case_study: { cover: 'Cover image', story: 'Case study text', gallery: 'Gallery', tags: 'Tags', more: 'More work', cta: 'Start-a-project banner' },
  tools: { tools: 'Tools', note: 'Message under the tools' },
  contact: { details: 'Contact details', whatsapp: 'WhatsApp button' },
  donate: { projects: 'Projects to support', totals: 'Raised so far (on each project)', wall: 'Thank-you list', ways: 'Other ways to help' },
} as const;

/** Client quotes. Only ones marked "client said yes" are ever shown. */
export interface Testimonial { quote: string; name: string; role: string; company: string; photo: string; project: string; permission: boolean }
export interface TestimonialsSettings { title: string; intro: string; items: Testimonial[] }

/** Email settings (super admin only). Blank = use the Vercel settings (the same ones as lordbismark.me). */
export interface MailSettings {
  fromName: string;
  fromEmail: string;
  replyTo: string;
  notifyTo: string[];
  notifyOnLead: boolean;
  autoReply: boolean;
  /** Daily email about quote requests still marked New after 2 days. */
  dailyReminders: boolean;
  /** Monday email: the week's leads, payments and what your admins changed. */
  weeklySummary: boolean;
  signature: string;
}

export interface SiteSettings {
  name: string;
  nameAccent: string;
  /** How page titles look in Google and browser tabs; {page} is the page's own title. */
  titleTemplate: string;
  tagline: string;
  defaultTitle: string;
  description: string;
  nav: Link[];
  headerCta: Link;
  email: string;
  phone: string;
  whatsapp: string;
  /** Floating WhatsApp button on every page (needs the number above). */
  whatsappButton: boolean;
  whatsappMessage: string;
  location: string;
  hours: string;
  /** For Google (local business details) and the contact page. */
  streetAddress: string;
  city: string;
  region: string;
  country: string;
  postalCode: string;
  mapsUrl: string;
  googleBusinessUrl: string;
  priceRange: string;
  areaServed: string;
  socials: { label: string; href: string }[];
  footerBlurb: string;
  footerLinks: Link[];
  legalLinks: Link[];
  copyright: string;
  copyrightStartYear: string;
  iconText: string;
  /** Logo shown in the header and footer; also the browser-tab icon unless faviconUrl is set. */
  logoUrl: string;
  faviconUrl: string;
  ogImageUrl: string;
  googleVerification: string;
  bingVerification: string;
  /** Verified another way (DNS through Cloudflare, Bing's import from Google…), so no code is needed here. */
  googleVerifiedElsewhere: boolean;
  bingVerifiedElsewhere: boolean;
}

export interface ThemeColors { bg: string; surface: string; text: string; muted: string; accent: string }
export interface ThemeSettings { defaultMode: 'dark' | 'light' | 'system'; dark: ThemeColors; light: ThemeColors }

export type HomeBlockId = 'stats' | 'services' | 'work' | 'testimonials' | 'process' | 'pricing' | 'about' | 'faq' | 'cta';
export const HOME_BLOCKS: Record<HomeBlockId, string> = {
  stats: 'Numbers strip',
  services: 'Services',
  work: 'Featured work',
  testimonials: 'What clients say',
  process: 'How we work',
  pricing: 'Pricing',
  about: 'About / founder',
  faq: 'Questions',
  cta: 'Start-a-project banner',
};

export interface HomeSettings {
  page: PageControl;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  title: string;
  titleAccent: string;
  subtitle: string;
  primary: Link;
  secondary: Link;
  ticker: string[];
  stats: Stat[];
  blocks: { id: HomeBlockId; show: boolean }[];
  servicesTitle: string;
  servicesText: string;
  workTitle: string;
  workText: string;
  ctaTitle: string;
  ctaText: string;
  ctaButton: Link;
}

export interface ServicesSettings { page: PageControl; title: string; intro: string; items: Service[] }
export interface PricingSettings {
  page: PageControl;
  title: string;
  intro: string;
  currency: string;
  oneTimeLabel: string;
  monthlyLabel: string;
  oneTime: Package[];
  monthly: Package[];
  note: string;
  offers: PricingOffers;
}
export interface ProcessSettings { title: string; intro: string; steps: Step[]; promise: string }
export interface AboutSettings {
  page: PageControl;
  title: string;
  intro: string;
  story: string;
  founderName: string;
  founderRole: string;
  founderPhoto: string;
  founderBio: string;
  founderLink: Link;
  values: { title: string; text: string }[];
  /** Why the company exists, and where it's heading (short). */
  mission: string;
  vision: string;
  /** Quick facts under the story, e.g. "Worldwide · Clients in any country". */
  facts: { value: string; label: string }[];
  audienceTitle: string;
  audiences: { title: string; text: string }[];
  offerTitle: string;
  offerText: string;
  valuesTitle: string;
  /** The founder appears as a short card at the end of the About page. */
  showFounder: boolean;
  founderTitle: string;
}
export interface FaqSettings { title: string; items: { q: string; a: string }[] }
export interface ContactSettings {
  page: PageControl;
  title: string;
  intro: string;
  promise: string;
  projectTypes: string[];
  budgets: string[];
  timelines: string[];
  successTitle: string;
  successText: string;
  autoReplySubject: string;
  autoReplyBody: string;
}
export interface WorkPageSettings { page: PageControl; title: string; intro: string; metaDescription: string; emptyText: string; allLabel: string }
export interface CaseStudySettings { page: PageControl; backLabel: string; moreTitle: string; moreLink: string; defaultLinkLabel: string; factClient: string; factType: string; factYear: string }
export interface NotFoundSettings { kicker: string; title: string; text: string; primary: Link; secondary: Link }
export interface Tool { name: string; href: string; text: string; icon: string; tag: string }
/** Paystack test or live mode (Dashboard → Payments). Only you (super admin) can change it. */
export interface PaymentsSettings {
  mode: '' | 'test' | 'live';
}
/** One project people can donate to (Dashboard → Donations → Donate page). */
export interface DonateProject {
  /** Short id used in links: /donate?project=<slug>. Don't change it after people have donated. */
  slug: string;
  name: string;
  text: string;
  image: string;
  /** The project's own address (optional), e.g. https://markmixpdf.vercel.app */
  href: string;
  /** Target in GH₵ (blank = no target, just the amount raised). */
  goal: string;
  show: boolean;
}
export interface DonateSettings {
  page: PageControl;
  /** Turns the Donate page (and the footer link) on or off. */
  enabled: boolean;
  title: string;
  intro: string;
  /** Quick amounts in GH₵, shown as buttons. */
  amounts: string[];
  /** Smallest donation in GH₵. */
  minAmount: string;
  projects: DonateProject[];
  /** Title and text shown after a successful donation. */
  thanksTitle: string;
  thanksText: string;
  wallTitle: string;
  waysTitle: string;
  ways: string[];
  /** Adds a "Donate" link to the footer while donations are on. */
  footerLink: boolean;
  /** Adds a red "Donate" button to the header on every page while donations are on. */
  headerButton: boolean;
  /** One overall goal with a progress bar at the top of the Donate page. */
  goal: { show: boolean; title: string; text: string; amount: string; period: string };
  metaDescription: string;
}
/** Markmix PDF Suite's landing page (markmixpdf.vercel.app), controlled from Dashboard → PDF Suite. */
export interface PdfSuiteSettings {
  hero: { title: string; accent: string; text: string; searchPlaceholder: string };
  announcement: { show: boolean; text: string; linkLabel: string; href: string; tone: string };
  trust: string[];
  featuredTitle: string;
  featuredBadge: string;
  allToolsTitle: string;
  support: { show: boolean; title: string; text: string; button: string; href: string; onResults: boolean; inHeader: boolean };
  seo: { title: string; description: string };
}
/** PDF Suite tools: order, names, which show, badges, and the featured row. */
export interface PdfSuiteToolsSettings {
  featured: { slug: string }[];
  categories: { id: string; name: string; show: boolean }[];
  tools: { slug: string; name: string; short: string; category: string; show: boolean; available: boolean; badge: string; note: string }[];
}
export interface ToolsSettings { page: PageControl; title: string; intro: string; badge: string; metaDescription: string; note: string; noteButton: Link; items: Tool[] }

/** Your own words and picture for one address when it's shared (blank = automatic). */
export interface ShareOverride {
  path: string; title: string; description: string; image: string; imageAlt: string; kicker: string;
  /** Picture in this page's preview: '' = follow the site setting, 'on' = show one, 'off' = text only. Choosing a picture turns it on. */
  picture?: '' | 'on' | 'off';
}
/** Link previews (WhatsApp, LinkedIn, Facebook, X, Slack…): the look of the made-for-you images and per-page wording. */
export interface ShareSettings {
  /** Pictures in link previews: 'on' = every page shows its card (default); 'off' = text-only (title, text, address) unless a page turns its picture on. */
  pictures: 'off' | 'on';
  /** The made-for-you images. */
  card: { showLogo: boolean; background: string; accent: string; footerLeft: string; footerRight: string };
  pages: ShareOverride[];
}

export interface SiteContent {
  site: SiteSettings;
  theme: ThemeSettings;
  mail: MailSettings;
  home: HomeSettings;
  services: ServicesSettings;
  pricing: PricingSettings;
  process: ProcessSettings;
  about: AboutSettings;
  faq: FaqSettings;
  contact: ContactSettings;
  work_page: WorkPageSettings;
  case_study: CaseStudySettings;
  tools: ToolsSettings;
  donate: DonateSettings;
  payments: PaymentsSettings;
  pdfsuite: PdfSuiteSettings;
  pdfsuite_tools: PdfSuiteToolsSettings;
  notfound: NotFoundSettings;
  testimonials: TestimonialsSettings;
  share: ShareSettings;
}
export type SettingsKey = keyof SiteContent;
export const SETTINGS_KEYS: SettingsKey[] = ['site', 'theme', 'mail', 'home', 'services', 'pricing', 'process', 'about', 'faq', 'contact', 'work_page', 'case_study', 'tools', 'notfound', 'testimonials', 'share', 'donate', 'payments', 'pdfsuite', 'pdfsuite_tools'];
/** Only the super admin can change these (they could break the whole site). Must match mm_core_key() in markmix.sql. */
export const CORE_KEYS: SettingsKey[] = ['site', 'theme', 'mail'];

export const defaults: SiteContent = {
  site: {
    name: 'Markmix',
    nameAccent: 'Digital',
    titleTemplate: '{page} | Markmix Digital',
    tagline: 'Websites, apps and digital growth. A Ghanaian digital agency working online, for clients anywhere.',
    defaultTitle: 'Markmix Digital: websites, apps and digital growth',
    description: 'Markmix Digital builds fast websites, web apps and brands for businesses and creators in Ghana and beyond.',
    nav: [
      { label: 'Services', href: '/services' },
      { label: 'Work', href: '/work' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Tools', href: '/tools' },
      { label: 'About', href: '/about' },
    ],
    headerCta: { label: 'Get a quote', href: '/contact' },
    email: '',
    phone: '',
    whatsapp: '',
    whatsappButton: true,
    whatsappMessage: 'Hi Markmix Digital, I’d like to talk about a project.',
    location: 'Online · Ghana and worldwide',
    streetAddress: '',
    city: '',
    region: '',
    country: 'GH',
    postalCode: '',
    mapsUrl: '',
    googleBusinessUrl: '',
    priceRange: '',
    areaServed: 'Worldwide',
    hours: 'Mon–Sat, 8am–6pm GMT',
    socials: [
      { label: 'Instagram', href: 'https://instagram.com/markmixhq' },
      { label: 'GitHub', href: 'https://github.com/markmix-digital' },
    ],
    footerBlurb: 'A small digital studio that makes technology simple, useful and good-looking.',
    footerLinks: [
      { label: 'Services', href: '/services' },
      { label: 'Work', href: '/work' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Tools', href: '/tools' },
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
    legalLinks: [
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
    copyright: 'Markmix Digital. All rights reserved.',
    copyrightStartYear: '2023',
    iconText: 'M',
    logoUrl: '',
    faviconUrl: '',
    ogImageUrl: '',
    googleVerification: '',
    bingVerification: '',
    googleVerifiedElsewhere: false,
    bingVerifiedElsewhere: false,
  },

  theme: {
    defaultMode: 'dark',
    dark: { bg: '#070a12', surface: '#0e1322', text: '#e8ecf6', muted: '#9aa4bd', accent: '#3b82f6' },
    light: { bg: '#f3f1ec', surface: '#faf8f4', text: '#1d1e22', muted: '#5d5f67', accent: '#1d5cf5' },
  },

  mail: {
    fromName: 'Markmix Digital',
    fromEmail: '',
    replyTo: '',
    notifyTo: [],
    notifyOnLead: true,
    autoReply: true,
    dailyReminders: true,
    weeklySummary: true,
    signature: 'Markmix Digital',
  },

  home: {
    page: page(''),
    metaTitle: 'Markmix Digital: websites, apps and digital growth',
    metaDescription: 'Fast websites, web apps and branding for businesses and creators. A digital agency from Ghana, working online with clients everywhere.',
    badge: 'Now booking new projects',
    title: 'We build digital things',
    titleAccent: 'that work.',
    subtitle: 'Websites, web apps and branding for businesses and creators who want to look sharp online and grow, without the tech headache.',
    primary: { label: 'Start a project', href: '/contact' },
    secondary: { label: 'See our work', href: '/work' },
    ticker: ['Websites', 'Web apps', 'Dashboards', 'Branding', 'SEO', 'Hosting', 'IT support'],
    stats: [
      { value: '2023', label: 'Founded' },
      { value: '10+', label: 'Projects delivered' },
      { value: '24h', label: 'Reply time' },
      { value: '100%', label: 'Code you own' },
    ],
    blocks: [
      { id: 'stats', show: true },
      { id: 'services', show: true },
      { id: 'work', show: true },
      { id: 'testimonials', show: true },
      { id: 'process', show: true },
      { id: 'pricing', show: false },
      { id: 'about', show: true },
      { id: 'faq', show: true },
      { id: 'cta', show: true },
    ],
    servicesTitle: 'What we do',
    servicesText: 'One studio for the things your business needs online.',
    workTitle: 'Recent work',
    workText: 'A few projects we are proud of.',
    ctaTitle: 'Have an idea? Let’s make it real.',
    ctaText: 'Tell us what you need. You’ll get a clear plan and price within a day, with no obligation.',
    ctaButton: { label: 'Get a free quote', href: '/contact' },
  },

  services: {
    page: page('Services', ['list', 'process', 'faq', 'cta'], ['faq']),
    title: 'Services',
    intro: 'Everything you need to show up well online, from a first website to a full digital presence.',
    items: [
      { slug: 'websites', icon: '◧', title: 'Websites', tagline: 'Fast, beautiful, easy to edit', text: 'Business sites, portfolios and landing pages that load instantly, look right on every phone and come with a simple dashboard to edit them yourself.', bullets: ['Responsive design', 'Your own edit dashboard', 'SEO & Google setup', 'Hosting & domain help'], from: '' },
      { slug: 'web-apps', icon: '⌘', title: 'Web apps & tools', tagline: 'Software for how you work', text: 'Booking systems, dashboards, internal tools and customer portals, built to save you time and grow with your business.', bullets: ['Custom features', 'Logins & roles', 'Payments & integrations', 'Ongoing support'], from: '' },
      { slug: 'branding', icon: '◆', title: 'Branding & design', tagline: 'Look the part', text: 'Logos, brand colours, flyers and print designs that make your business instantly recognisable.', bullets: ['Logo & identity', 'Flyers & print', 'Business cards', 'Brand guide'], from: '' },
      { slug: 'tech-consulting', icon: '⚙', title: 'Tech consulting & IT', tagline: 'Straight answers', text: 'Advice on the right tools, domains, emails, security and devices, plus hands-on setup so everything just works.', bullets: ['Domains & business email', 'Security check-ups', 'Device & network setup', 'Training'], from: '' },
    ],
  },

  pricing: {
    page: page('Pricing', ['packages', 'faq', 'cta']),
    title: 'Simple, honest pricing',
    intro: 'Clear starting prices, and a written quote before any work begins. No hidden fees.',
    currency: 'GH₵',
    oneTimeLabel: 'One-time projects',
    monthlyLabel: 'Monthly plans',
    oneTime: [
      { name: 'Starter site', price: '1200', period: '', summary: 'A one-page site to get you online fast.', details: '1 page · 2 rounds of changes · about 1 week', bonus: '', instantPay: true, features: ['Mobile-friendly design', 'Contact form & WhatsApp button', 'Ready for Google', 'Help setting up your domain'], featured: false },
      { name: 'Business site', price: '3000', period: '', summary: 'A full website you can edit yourself.', details: 'Up to 6 pages · 2 rounds of changes · 2–4 weeks', bonus: '3 months of Care plan free', features: ['Your own edit dashboard', 'Blog, gallery or portfolio', 'SEO & analytics setup', 'Training on how to update it'], featured: true },
      { name: 'Web app', price: '8000', period: '', summary: 'Custom software for your business.', details: 'Fixed written quote · paid in milestones', bonus: '', features: ['Logins & user roles', 'Database & admin panel', 'Paystack & mobile money payments', 'Training & handover'], featured: false },
    ],
    monthly: [
      { name: 'Care plan', price: '150', period: '/month', summary: 'Keep your site fast, safe and up to date.', details: 'For websites we built', bonus: '', features: ['Hosting & daily backups', 'Security updates', 'Small edits every month', 'Uptime checks'], featured: true },
      { name: 'App support', price: '500', period: '/month', summary: 'Ongoing help and improvements for your web app.', details: 'For web apps we built', bonus: '', features: ['Monitoring & backups', 'Bug fixes', 'Small new features', 'Same-day replies'], featured: false },
    ],
    note: 'Prices are starting points. Your quote depends on what you need, and you always see it in writing first.',
    offers: {
      launch: { show: true, label: 'Launch prices', text: 'Launch prices for our first clients. They will go up as we grow, so now is the best time to start.' },
      discount: { show: true, percent: '20', label: 'Founding client offer', text: '{percent}% off for our first clients, in return for a short testimonial and permission to show your project.', appliesTo: 'one-time', spotsLeft: '5' },
      deposit: { show: true, percent: '50', text: '{percent}% deposit to start, the rest when your site goes live.' },
      instalments: { show: true, count: '3', text: 'Prefer to spread it out? Pay in up to {count} monthly instalments at no extra cost.' },
      instant: { show: true, label: 'Pay the {amount} deposit now so we can start sooner', note: 'You’ll go straight to a secure Paystack page (mobile money or card). We’ll also email you the link.' },
      termsTitle: 'Every project includes',
      terms: ['A written quote and timeline before we start', '2 rounds of changes on each design', 'Anything extra is quoted in writing first', 'You own your website and everything on it', 'Domain name billed separately (about GH₵ 150–300 a year)'],
    },
  },


  process: {
    title: 'How we work',
    intro: 'A clear process, so you always know what happens next.',
    steps: [
      { title: 'Talk', text: 'A quick call or chat about your goals, audience and budget.', duration: 'Day 1' },
      { title: 'Plan & quote', text: 'A written plan with scope, timeline and a fixed price.', duration: 'Within 24h' },
      { title: 'Design', text: 'You see the look and feel early and tell us what to change.', duration: 'Week 1' },
      { title: 'Build', text: 'We build, test on real phones and keep you updated.', duration: 'Weeks 1–3' },
      { title: 'Launch & support', text: 'We go live, show you how to manage it and stay on hand.', duration: 'Ongoing' },
    ],
    promise: 'Fixed price before we start. Unlimited small changes during design. 30 days of free fixes after launch.',
  },

  about: {
    page: page('About', ['about', 'process', 'cta']),
    title: 'About Markmix Digital',
    intro: 'We make technology accessible and useful for businesses, creators and communities.',
    story: 'Markmix Digital started in Ghana, online from day one, with a simple idea: good digital tools shouldn’t be complicated or out of reach. We build websites, apps and brands that help people turn ideas into something real, and we explain everything in plain language along the way.',
    founderName: 'Lord Bismark',
    founderRole: 'Founder & CEO',
    founderPhoto: '/founder.webp',
    founderBio: 'Web developer, photographer and IT student at KNUST. Bismark founded Markmix Digital to help people grow online with tools that are fast, private and easy to use.',
    founderLink: { label: 'More about Bismark', href: 'https://lordbismark.me' },
    values: [
      { title: 'Quality', text: 'Fast, careful work that holds up on every device.' },
      { title: 'Creativity', text: 'Designs that look like you, not a template.' },
      { title: 'Honesty', text: 'Clear prices, plain language and no surprises.' },
      { title: 'Care', text: 'We stay with you after launch.' },
    ],
    mission: 'To give small businesses, creators and organisations everywhere a professional online presence that is simple, fast and affordable.',
    vision: 'A world where any good idea, from any place, can look and work as well online as the biggest brands.',
    facts: [
      { value: '100% online', label: 'We work remotely with every client' },
      { value: 'Worldwide', label: 'Clients welcome from any country' },
      { value: 'Plain language', label: 'No jargon, clear prices, no surprises' },
    ],
    audienceTitle: 'Who we work with',
    audiences: [
      { title: 'Small businesses', text: 'Shops, salons, restaurants and services that need to be found and trusted online.' },
      { title: 'Creators & freelancers', text: 'Photographers, artists and professionals who want a portfolio that shows their best work.' },
      { title: 'Organisations & NGOs', text: 'Foundations, churches, schools and community groups sharing their mission and events.' },
      { title: 'Startups & new ideas', text: 'Founders who need a first website, landing page or simple tool to get going.' },
    ],
    offerTitle: 'What we do',
    offerText: 'Everything you need to show up well online, under one roof.',
    valuesTitle: 'What we stand for',
    showFounder: true,
    founderTitle: 'Meet the founder',
  },

  faq: {
    title: 'Questions',
    items: [
      { q: 'How long does a website take?', a: 'A starter site usually takes about a week. Larger sites and apps take 2–6 weeks depending on what you need. Your quote states the timeline.' },
      { q: 'Can I edit the website myself?', a: 'Yes. Business sites come with a simple dashboard so you can change text, photos and pages without touching code.' },
      { q: 'Do you work with clients outside Ghana?', a: 'Yes. We work remotely with clients anywhere and can invoice in cedis or US dollars.' },
      { q: 'How do payments work?', a: 'Usually a deposit to start and the balance on delivery. Monthly plans are billed monthly and you can cancel any time.' },
      { q: 'Do you help with domains and hosting?', a: 'Yes. We can register your domain, set up business email and host your site, or work with what you already have.' },
    ],
  },

  contact: {
    page: page('Contact', ['details', 'whatsapp']),
    title: 'Start a project',
    intro: 'Tell us a little about what you need. We’ll reply with a clear plan and price.',
    promise: 'We reply within 24 hours, usually much sooner.',
    projectTypes: ['Website', 'Web app / tool', 'Branding & design', 'Tech help / consulting', 'Something else'],
    budgets: ['Not sure yet', 'Under GH₵ 2,000', 'GH₵ 2,000 – 5,000', 'GH₵ 5,000 – 15,000', 'GH₵ 15,000+'],
    timelines: ['As soon as possible', 'Within a month', 'In 1–3 months', 'Just exploring'],
    successTitle: 'Thanks! We’ve got your request.',
    successText: 'We’ll get back to you within 24 hours. Check your inbox (and spam) for our reply.',
    autoReplySubject: 'We got your request – Markmix Digital',
    autoReplyBody: 'Hi {name},\n\nThanks for reaching out about your {project_type} project. We’ve received your message and will reply within 24 hours with next steps.\n\nMarkmix Digital',
  },

  work_page: {
    page: page('Work', ['projects', 'cta']),
    title: 'Our work',
    intro: 'Websites, apps and platforms we’ve built for clients and for ourselves.',
    metaDescription: 'Selected websites and web apps by Markmix Digital.',
    emptyText: 'Projects are on their way.',
    allLabel: 'All',
  },
  case_study: {
    page: page('Case study', ['cover', 'story', 'gallery', 'tags', 'more', 'cta']),
    backLabel: '← All work',
    moreTitle: 'More work',
    moreLink: 'All projects →',
    defaultLinkLabel: 'Visit project',
    factClient: 'Client',
    factType: 'Type',
    factYear: 'Year',
  },
  testimonials: {
    title: 'What clients say',
    intro: '',
    items: [],
  },
  notfound: {
    kicker: '404',
    title: 'This page doesn’t exist',
    text: 'It may have moved, or the link has a typo. Try one of these instead.',
    primary: { label: 'Go home', href: '/' },
    secondary: { label: 'Contact us', href: '/contact' },
  },
  tools: {
    page: page('Tools', ['tools', 'note']),
    title: 'Free tools',
    badge: 'Free · Private · Runs in your browser',
    intro: 'Handy utilities we built and share for free. Everything runs in your browser, so your files and passwords never leave your device.',
    metaDescription: 'Free, private browser tools from Markmix Digital: QR code generator, file converter, ZIP creator and extractor, age calculator and the MXPass password manager. Nothing is uploaded.',
    note: 'No sign-up, no ads, nothing uploaded. Need a tool like this for your business? We can build it.',
    noteButton: { label: 'Talk to us', href: '/contact?type=Web%20app%20%2F%20tool' },
    items: [
      { name: 'Markmix PDF Suite', href: 'https://markmixpdf.vercel.app', text: '35 free PDF, image and document tools: merge, compress, convert, sign, scan and more. Apps for Windows, Mac, Linux and Android. Your files never leave your device.', icon: '📄', tag: 'Documents' },
      { name: 'MXPass', href: 'https://mxpass.vercel.app', text: 'A private, offline password manager. Works with KeePass files and keeps everything on your device.', icon: '🔐', tag: 'Security' },
      { name: 'QR Code Generator', href: '/tools/qr-code-generator', text: 'Clean QR codes for links, text, email and phone numbers. Download as PNG.', icon: '▦', tag: 'Create' },
      { name: 'File Converter', href: '/tools/file-converter', text: 'Convert images to PNG, JPG, WebP or AVIF, resize them and shrink file sizes.', icon: '⇄', tag: 'Images' },
      { name: 'ZIP Creator', href: '/tools/zip-creator', text: 'Bundle files into a ZIP archive right in your browser.', icon: '🗜', tag: 'Files' },
      { name: 'ZIP Extractor', href: '/tools/zip-extractor', text: 'Open ZIP archives and download any file inside.', icon: '📂', tag: 'Files' },
      { name: 'Age Calculator', href: '/tools/age-calculator', text: 'Your exact age in years, months and days, and your next birthday.', icon: '⏳', tag: 'Everyday' },
    ],
  },
  payments: { mode: '' },
  pdfsuite_tools: {
    featured: PDF_SUITE_FEATURED.map((slug) => ({ slug })),
    categories: PDF_SUITE_CATEGORIES.map(([id, name]) => ({ id, name, show: true })),
    tools: PDF_SUITE_TOOLS.map((t) => ({ ...t, show: true, available: true, badge: t.slug === 'compress-files' ? 'New' : '', note: '' })),
  },
  pdfsuite: {
    hero: {
      title: 'Every PDF tool you need.',
      accent: 'Free.',
      text: '{count} tools to merge, compress, convert, edit, sign and scan PDFs — plus image tools and a word processor. Everything runs in your browser.',
      searchPlaceholder: 'What do you want to do? e.g. compress, sign, passport…',
    },
    announcement: { show: false, text: '', linkLabel: '', href: '', tone: 'info' },
    trust: ['100% free', 'No sign-up', 'Your files never leave your device', 'Open source'],
    featuredTitle: 'Featured',
    featuredBadge: 'MARKMIX ORIGINAL',
    allToolsTitle: 'All tools',
    support: {
      show: true,
      title: 'Keep these tools free',
      text: 'No ads, no sign-up, no limits. If Markmix PDF Suite saved you time, a small donation helps pay for hosting and new tools.',
      button: 'Donate',
      href: 'https://markmix-digital.vercel.app/donate?project=markmix-pdf-suite',
      onResults: true,
      inHeader: true,
    },
    seo: {
      title: 'Markmix PDF Suite — Free PDF, image & document tools',
      description: '{count} free tools to merge, compress, convert, edit, sign and scan PDFs, enhance images and write documents. Your files never leave your device.',
    },
  },
  donate: {
    page: page('Support Markmix', ['projects', 'totals', 'wall', 'ways']),
    enabled: true,
    title: 'Support our free projects',
    intro: 'Everything in our free tools is free for everyone: no ads, no sign-up, no limits. Your donation pays for hosting and helps us build more. Pay by mobile money or card, right here on this page.',
    amounts: ['10', '20', '50', '100', '200'],
    minAmount: '5',
    projects: [
      { slug: 'general', name: 'All Markmix projects', text: 'Not sure? We share it where it helps most: hosting, new tools and updates.', image: '', href: '', goal: '', show: true },
      { slug: 'markmix-pdf-suite', name: 'Markmix PDF Suite', text: '35 free PDF, image and document tools, on the web and as apps for Windows, Mac, Linux and Android. Your files never leave your device.', image: '', href: 'https://markmixpdf.vercel.app', goal: '', show: true },
      { slug: 'mxpass', name: 'MXPass', text: 'A free, private password manager that works offline and with KeePass files.', image: '', href: 'https://mxpass.vercel.app', goal: '', show: true },
      { slug: 'free-tools', name: 'Free browser tools', text: 'QR code generator, file converter, ZIP tools and more, free and private.', image: '', href: '/tools', goal: '', show: true },
    ],
    thanksTitle: 'Thank you!',
    thanksText: 'Your donation was received. A receipt is on its way to your email. You just helped keep these tools free for everyone.',
    wallTitle: 'Recent supporters',
    waysTitle: 'Other ways to help',
    ways: [
      'Share the tools with friends, classmates and colleagues.',
      'Tell us what to build next or report a bug through our contact page.',
      'Hire Markmix Digital for your website, app or business system.',
    ],
    footerLink: true,
    headerButton: true,
    goal: { show: false, title: 'Help us cover hosting for 2027', text: 'Hosting, domains and build tools keep every free Markmix project online.', amount: '1500', period: 'year' },
    metaDescription: 'Support Markmix Digital’s free projects, including Markmix PDF Suite and MXPass. Donate with mobile money or card, securely through Paystack.',
  },
  share: {
    pictures: 'on',
    card: { showLogo: true, background: '', accent: '', footerLeft: '', footerRight: '' },
    pages: [],
  },
};
