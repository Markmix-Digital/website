import type { Field } from './fields';
import { HOME_BLOCKS, PAGE_SECTIONS } from '../../content/defaults';

/** The same "Page settings" box on every page: sections, Google, sharing image, hide from search. */
const pageGroup = (sections?: Record<string, string>, label = 'Page settings'): Field => ({
  k: 'page', label, type: 'group', fields: [
    ...(sections ? [{ k: 'sections', label: 'Sections on this page (show, hide and reorder)', type: 'sections', options: sections } as Field] : []),
    { k: 'kicker', label: 'Small label above the heading (blank hides it)', type: 'text' },
    { k: 'metaTitle', label: 'Title in Google and browser tabs (blank = automatic)', type: 'text', help: 'About 50–60 characters.' },
    { k: 'metaDescription', label: 'Description in Google (blank = the intro text)', type: 'textarea', rows: 2, help: '120–160 characters works best.' },
    { k: 'ogImage', label: 'Image when this page is shared (1200×630)', type: 'image', help: 'Blank = a branded image is made automatically.' },
    { k: 'noindex', label: 'Hide this page from Google', type: 'bool' },
  ],
});

const link: Field[] = [
  { k: 'label', label: 'Text', type: 'text' },
  { k: 'href', label: 'Link (e.g. /contact or https://…)', type: 'url' },
];
const button = (k: string, label: string): Field => ({ k, label, type: 'group', fields: link });

export const homeSchema: Field[] = [
  { k: 'hero', label: 'Top of the page', type: 'group', flat: true, open: true, fields: [
    { k: 'badge', label: 'Small badge above the headline', type: 'text', help: 'Blank hides it.' },
    { k: 'title', label: 'Headline', type: 'text' },
    { k: 'titleAccent', label: 'Headline ending (in blue)', type: 'text' },
    { k: 'subtitle', label: 'Text under the headline', type: 'textarea', rows: 3 },
    button('primary', 'Main button'),
    button('secondary', 'Second button'),
    { k: 'ticker', label: 'Scrolling words (what you do)', type: 'strings' },
  ] },
  { k: 'blocks', label: 'Homepage sections (show, hide and reorder)', type: 'sections', options: HOME_BLOCKS, help: 'The top of the page always comes first. Tick what to show and use the arrows to change the order.' },
  { k: 'stats', label: 'Numbers strip', type: 'list', itemLabel: 'number', titleKey: 'label', fields: [
    { k: 'value', label: 'Number (e.g. 10+)', type: 'text' }, { k: 'label', label: 'What it counts', type: 'text' },
  ] },
  { k: 'sectionText', label: 'Section headings', type: 'group', flat: true, fields: [
    { k: 'servicesTitle', label: 'Services heading', type: 'text' },
    { k: 'servicesText', label: 'Services intro', type: 'text' },
    { k: 'workTitle', label: 'Work heading', type: 'text' },
    { k: 'workText', label: 'Work intro', type: 'text' },
  ] },
  { k: 'ctaBand', label: 'Start-a-project banner', type: 'group', flat: true, fields: [
    { k: 'ctaTitle', label: 'Heading', type: 'text' },
    { k: 'ctaText', label: 'Text', type: 'textarea', rows: 2 },
    button('ctaButton', 'Button'),
  ] },
  { k: 'seo', label: 'Google & sharing', type: 'group', flat: true, fields: [
    { k: 'metaTitle', label: 'Page title in Google (about 60 characters)', type: 'text' },
    { k: 'metaDescription', label: 'Description in Google (120–160 characters)', type: 'textarea', rows: 2 },
  ] },
  { k: 'page', label: 'Sharing image & visibility', type: 'group', fields: [
    { k: 'ogImage', label: 'Image when the homepage is shared (1200×630)', type: 'image', help: 'Blank = a branded image is made automatically.' },
    { k: 'noindex', label: 'Hide the homepage from Google', type: 'bool' },
  ] },
];

export const servicesSchema: Field[] = [
  pageGroup(PAGE_SECTIONS.services),
  { k: 'title', label: 'Page heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  { k: 'items', label: 'Services', type: 'list', itemLabel: 'service', titleKey: 'title', fields: [
    { k: 'title', label: 'Name', type: 'text' },
    { k: 'tagline', label: 'Short line above the name', type: 'text' },
    { k: 'text', label: 'Description', type: 'textarea', rows: 3 },
    { k: 'bullets', label: 'What’s included', type: 'strings' },
    { k: 'from', label: 'Starting price (number only, blank hides it)', type: 'text', placeholder: '1,500' },
    { k: 'slug', label: 'Link name (letters and dashes, e.g. web-apps)', type: 'text' },
  ] },
];

const pkg: Field[] = [
  { k: 'name', label: 'Package name', type: 'text' },
  { k: 'price', label: 'Price (number only; blank = “Custom quote”)', type: 'text', placeholder: '3000', help: 'The full price. The founding-client discount (this package’s own % or the main one) and deposit are worked out from it automatically.' },
  { k: 'period', label: 'After the price (e.g. /month)', type: 'text' },
  { k: 'summary', label: 'One-line summary', type: 'text' },
  { k: 'details', label: 'Scope line under the price', type: 'text', placeholder: '1 page · 2 rounds of changes · about 1 week', help: 'Keep the scope clear: pages, rounds of changes, delivery time.' },
  { k: 'bonus', label: 'Highlighted extra (optional)', type: 'text', placeholder: '3 months of Care plan free', help: 'Good for bundling the Care plan with a website.' },
  { k: 'features', label: 'What’s included', type: 'strings' },
  { k: 'discount', label: 'Founding-client discount for this package (%)', type: 'text', placeholder: 'Main %', help: 'Blank = the main percentage under Offers. A number (e.g. 10) = this package’s own discount. 0 = no discount on this package. Only applies while the offer is switched on.' },
  { k: 'instantPay', label: 'Let clients pay the deposit right after the contact form', type: 'bool', help: 'Only for fixed-price packages (e.g. Starter site). Others get a quote first; send their link from Leads.' },
  { k: 'featured', label: 'Highlight as “Most popular”', type: 'bool' },
];
export const pricingSchema: Field[] = [
  pageGroup(PAGE_SECTIONS.pricing),
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  { k: 'currency', label: 'Currency', type: 'text', placeholder: 'GH₵' },
  { k: 'oneTimeLabel', label: 'Tab name for one-time projects', type: 'text' },
  { k: 'oneTime', label: 'One-time packages', type: 'list', itemLabel: 'package', titleKey: 'name', fields: pkg },
  { k: 'monthlyLabel', label: 'Tab name for monthly plans', type: 'text' },
  { k: 'monthly', label: 'Monthly plans (leave empty to hide the tabs)', type: 'list', itemLabel: 'plan', titleKey: 'name', fields: pkg },
  { k: 'note', label: 'Small note under the prices', type: 'textarea', rows: 2 },
  { k: 'offers', label: 'Offers, deposit & payment terms', type: 'group', open: true, help: 'Change these any time; the prices, deposit amounts and Payments quick-fill update by themselves.', fields: [
    { k: 'launch', label: 'Launch prices banner', type: 'group', fields: [
      { k: 'show', label: 'Show the launch prices banner', type: 'bool' },
      { k: 'label', label: 'Badge', type: 'text', placeholder: 'Launch prices' },
      { k: 'text', label: 'Text', type: 'textarea', rows: 2, help: 'Tells visitors these are early prices, so raising them later feels natural.' },
    ] },
    { k: 'discount', label: 'Founding-client discount', type: 'group', fields: [
      { k: 'show', label: 'Offer the discount', type: 'bool' },
      { k: 'percent', label: 'Main discount (%)', type: 'text', placeholder: '20', help: 'Used by every package that has no discount of its own. Set a package’s own % in its settings above.' },
      { k: 'appliesTo', label: 'Main discount applies to', type: 'select', options: [['one-time', 'One-time projects'], ['monthly', 'Monthly plans'], ['all', 'Everything']] },
      { k: 'spotsLeft', label: 'Spots left (blank = don’t show)', type: 'text', placeholder: '5', help: 'Lower it each time a founding client signs; switch the discount off at 0.' },
      { k: 'label', label: 'Badge', type: 'text', placeholder: 'Founding client offer' },
      { k: 'text', label: 'Text ({percent} = the discount)', type: 'textarea', rows: 2, help: 'Say what you get in return, e.g. a testimonial and permission to show the project. If packages have different discounts, {percent} shows “up to” the biggest one, e.g. “up to 25% off”.' },
    ] },
    { k: 'deposit', label: 'Deposit', type: 'group', fields: [
      { k: 'show', label: 'Ask for a deposit on one-time projects', type: 'bool' },
      { k: 'percent', label: 'Deposit (%)', type: 'text', placeholder: '50' },
      { k: 'text', label: 'Text ({percent} = the deposit)', type: 'text' },
    ] },
    { k: 'instalments', label: 'Instalments', type: 'group', fields: [
      { k: 'show', label: 'Offer instalments', type: 'bool' },
      { k: 'count', label: 'Up to how many payments', type: 'text', placeholder: '3' },
      { k: 'text', label: 'Text ({count} = number of payments)', type: 'text' },
    ] },
    { k: 'instant', label: 'Pay now after the contact form', type: 'group', help: 'For packages with “Let clients pay the deposit right after the contact form” ticked. Needs Paystack set up.', fields: [
      { k: 'show', label: 'Offer “pay now” on the contact form', type: 'bool' },
      { k: 'label', label: 'Checkbox text ({amount} = the deposit)', type: 'text' },
      { k: 'note', label: 'Small text under it', type: 'text' },
    ] },
    { k: 'termsTitle', label: 'Heading for the project terms', type: 'text', placeholder: 'Every project includes' },
    { k: 'terms', label: 'Project terms (scope, changes, extras, ownership)', type: 'strings' },
  ] },
];

export const processSchema: Field[] = [
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'text' },
  { k: 'steps', label: 'Steps', type: 'list', itemLabel: 'step', titleKey: 'title', fields: [
    { k: 'title', label: 'Step name', type: 'text' }, { k: 'text', label: 'What happens', type: 'textarea', rows: 2 }, { k: 'duration', label: 'When (e.g. Week 1)', type: 'text' },
  ] },
  { k: 'promise', label: 'Your promise (shown under the steps)', type: 'textarea', rows: 2 },
];

export const aboutSchema: Field[] = [
  pageGroup(PAGE_SECTIONS.about),
  { k: 'title', label: 'Page heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  { k: 'story', label: 'Our story (about the company)', type: 'textarea', rows: 5, help: 'Write about Markmix Digital: why it exists and what it does. The founder has a separate card below.' },
  { k: 'mission', label: 'Mission (one or two sentences)', type: 'textarea', rows: 2 },
  { k: 'vision', label: 'Vision (one sentence)', type: 'textarea', rows: 2 },
  { k: 'facts', label: 'Quick facts under the story', type: 'list', itemLabel: 'fact', titleKey: 'value', fields: [
    { k: 'value', label: 'Big text', type: 'text', placeholder: 'Worldwide' }, { k: 'label', label: 'Small text', type: 'text', placeholder: 'Clients welcome from any country' },
  ] },
  { k: 'audience', label: 'Who you work with', type: 'group', fields: [
    { k: 'audienceTitle', label: 'Heading', type: 'text' },
    { k: 'audiences', label: 'Types of clients', type: 'list', itemLabel: 'client type', titleKey: 'title', fields: [
      { k: 'title', label: 'Who', type: 'text' }, { k: 'text', label: 'One line', type: 'textarea', rows: 2 },
    ] },
  ], flat: true },
  { k: 'offer', label: 'What you do (uses your Services list)', type: 'group', fields: [
    { k: 'offerTitle', label: 'Heading', type: 'text' },
    { k: 'offerText', label: 'Line under the heading', type: 'text' },
  ], flat: true },
  { k: 'valuesTitle', label: 'Values heading', type: 'text' },
  { k: 'founder', label: 'Founder card (at the end of the About page)', type: 'group', flat: true, fields: [
    { k: 'showFounder', label: 'Show the founder card on the About page', type: 'bool' },
    { k: 'founderTitle', label: 'Card heading', type: 'text', placeholder: 'Meet the founder' },
    { k: 'founderName', label: 'Name', type: 'text' },
    { k: 'founderRole', label: 'Role', type: 'text' },
    { k: 'founderPhoto', label: 'Photo (square works best)', type: 'image' },
    { k: 'founderBio', label: 'Short bio', type: 'textarea', rows: 3 },
    button('founderLink', 'Link'),
  ] },
  { k: 'values', label: 'Values', type: 'list', itemLabel: 'value', titleKey: 'title', fields: [
    { k: 'title', label: 'Value', type: 'text' }, { k: 'text', label: 'One line', type: 'text' },
  ] },
];

export const faqSchema: Field[] = [
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'items', label: 'Questions', type: 'list', itemLabel: 'question', titleKey: 'q', fields: [
    { k: 'q', label: 'Question', type: 'text' }, { k: 'a', label: 'Answer', type: 'textarea', rows: 3 },
  ] },
];

export const contactSchema: Field[] = [
  pageGroup(PAGE_SECTIONS.contact),
  { k: 'title', label: 'Page heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  { k: 'promise', label: 'Reply promise (e.g. “We reply within 24 hours”)', type: 'text' },
  { k: 'projectTypes', label: '“What do you need?” choices', type: 'strings' },
  { k: 'budgets', label: 'Budget choices', type: 'strings' },
  { k: 'timelines', label: 'Timeline choices', type: 'strings' },
  { k: 'thanks', label: 'After sending', type: 'group', flat: true, fields: [
    { k: 'successTitle', label: 'Thank-you heading', type: 'text' },
    { k: 'successText', label: 'Thank-you text', type: 'textarea', rows: 2 },
  ] },
  { k: 'reply', label: 'Automatic reply email', type: 'group', flat: true, help: 'Sent to the person who filled in the form (needs RESEND_API_KEY). Use {name} and {project_type}. Blank subject = no automatic reply.', fields: [
    { k: 'autoReplySubject', label: 'Subject', type: 'text' },
    { k: 'autoReplyBody', label: 'Message', type: 'textarea', rows: 6 },
  ] },
];

export const workPageSchema: Field[] = [
  pageGroup(PAGE_SECTIONS.work_page),
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  { k: 'allLabel', label: 'Filter button for everything', type: 'text', placeholder: 'All' },
  { k: 'emptyText', label: 'Text when there are no projects yet', type: 'text' },
  { k: 'metaDescription', label: 'Description in Google (older setting; Page settings wins)', type: 'textarea', rows: 2 },
];

export const caseStudySchema: Field[] = [
  pageGroup(PAGE_SECTIONS.case_study, 'Settings for every project page'),
  { k: 'backLabel', label: 'Back link text', type: 'text', placeholder: '← All work' },
  { k: 'defaultLinkLabel', label: 'Button text when a project has a link but no button text', type: 'text' },
  { k: 'facts', label: 'Labels for the project facts', type: 'group', flat: true, fields: [
    { k: 'factClient', label: 'Client', type: 'text' }, { k: 'factType', label: 'Type', type: 'text' }, { k: 'factYear', label: 'Year', type: 'text' },
  ] },
  { k: 'more', label: '“More work” section', type: 'group', flat: true, fields: [
    { k: 'moreTitle', label: 'Heading', type: 'text' }, { k: 'moreLink', label: 'Link text (blank hides it)', type: 'text' },
  ] },
];

export const notFoundSchema: Field[] = [
  { k: 'kicker', label: 'Small label', type: 'text', placeholder: '404' },
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'text', label: 'Text', type: 'textarea', rows: 2 },
  button('primary', 'Main button'),
  button('secondary', 'Second button'),
];

export const mailSchema: Field[] = [
  { k: 'sender', label: 'Sender', type: 'group', flat: true, open: true, help: 'Leave blank to keep using the Vercel settings (the same as lordbismark.me). A new sender address must be on a domain verified in Resend.', fields: [
    { k: 'fromName', label: 'From name', type: 'text', placeholder: 'Markmix Digital' },
    { k: 'fromEmail', label: 'From address (blank = Vercel CONTACT_FROM_EMAIL)', type: 'text', placeholder: 'hello@yourdomain.com' },
    { k: 'replyTo', label: 'Replies go to (blank = the email in Site & footer)', type: 'text' },
    { k: 'signature', label: 'Signature (used in test emails)', type: 'text' },
  ] },
  { k: 'alerts', label: 'Alerts', type: 'group', flat: true, open: true, fields: [
    { k: 'notifyTo', label: 'Send new quote requests to (blank = Vercel CONTACT_TO_EMAIL)', type: 'strings' },
    { k: 'notifyOnLead', label: 'Email me about every new quote request', type: 'bool' },
    { k: 'autoReply', label: 'Send the automatic reply to the client (text is in Contact form)', type: 'bool' },
    { k: 'dailyReminders', label: 'Daily reminder about quote requests still “New” after 2 days', type: 'bool' },
    { k: 'weeklySummary', label: 'Monday summary: the week’s leads, payments and your admins’ changes', type: 'bool' },
  ] },
];

export const toolsSchema: Field[] = [
  pageGroup(PAGE_SECTIONS.tools),
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  { k: 'badge', label: 'Badge under the intro (blank hides it)', type: 'text' },
  { k: 'items', label: 'Tools', type: 'list', itemLabel: 'tool', titleKey: 'name', help: 'Use the arrows to change the order. A link can go to one of the built-in tools (e.g. /tools/qr-code-generator) or any website.', fields: [
    { k: 'name', label: 'Name', type: 'text' },
    { k: 'text', label: 'What it does (one or two sentences)', type: 'textarea', rows: 2 },
    { k: 'href', label: 'Link', type: 'url', placeholder: '/tools/… or https://…' },
    { k: 'tag', label: 'Small label (e.g. Files)', type: 'text' },
  ] },
  { k: 'note', label: 'Message under the tools (blank hides it)', type: 'textarea', rows: 2 },
  button('noteButton', 'Button next to the message'),
  { k: 'metaDescription', label: 'Description in Google', type: 'textarea', rows: 2 },
];

export const siteSchema: Field[] = [
  { k: 'brand', label: 'Name & description', type: 'group', flat: true, open: true, fields: [
    { k: 'name', label: 'Name', type: 'text' },
    { k: 'nameAccent', label: 'Name, second word (in blue)', type: 'text' },
    { k: 'titleTemplate', label: 'Page title format ({page} = the page’s own title)', type: 'text', placeholder: '{page} | Markmix Digital' },
    { k: 'logoUrl', label: 'Logo (square PNG with a transparent background works best)', type: 'image', help: 'Leave blank to use the Markmix mx logo (it switches colours with light and dark mode). An image here replaces it in the header and footer and on the browser-tab and app icons.' },
    { k: 'faviconUrl', label: 'Different browser-tab icon (optional)', type: 'image', help: 'Blank = use the logo.' },
    { k: 'tagline', label: 'Tagline', type: 'text' },
    { k: 'defaultTitle', label: 'Default page title', type: 'text' },
    { k: 'description', label: 'Default description (Google)', type: 'textarea', rows: 2 },
  ] },
  { k: 'nav', label: 'Top menu', type: 'list', itemLabel: 'link', titleKey: 'label', fields: link },
  button('headerCta', 'Top-right button'),
  { k: 'contactInfo', label: 'Contact details', type: 'group', flat: true, open: true, help: 'Shown on the contact page. Blank ones are hidden.', fields: [
    { k: 'email', label: 'Email (quote requests are also sent here)', type: 'text' },
    { k: 'whatsapp', label: 'WhatsApp number with country code (e.g. +233 24 000 0000)', type: 'text' },
    { k: 'whatsappButton', label: 'Show a floating WhatsApp button on every page', type: 'bool' },
    { k: 'whatsappMessage', label: 'Message that’s filled in when they tap it', type: 'text' },
    { k: 'phone', label: 'Phone', type: 'text' },
    { k: 'location', label: 'Location', type: 'text' },
    { k: 'hours', label: 'Working hours', type: 'text' },
  ] },
  { k: 'local', label: 'Where you work, for Google', type: 'group', flat: true, help: 'Markmix is online, so leave the address blank: Google then treats you as an online agency serving the areas below. Fill it in only if you ever open an office clients can visit.', fields: [
    { k: 'areaServed', label: 'Where your clients are', type: 'text', placeholder: 'Worldwide' },
    { k: 'country', label: 'Country code', type: 'text', placeholder: 'GH' },
    { k: 'streetAddress', label: 'Office street address (only with a real office)', type: 'text' },
    { k: 'city', label: 'Office city', type: 'text' },
    { k: 'region', label: 'Office region', type: 'text' },
    { k: 'postalCode', label: 'Postal / GhanaPost GPS code (optional)', type: 'text' },
    { k: 'mapsUrl', label: 'Google Maps link (only with a real office)', type: 'url' },
    { k: 'googleBusinessUrl', label: 'Google Business Profile link', type: 'url' },
    { k: 'priceRange', label: 'Price range for Google (e.g. GH₵1,000–20,000)', type: 'text' },
  ] },
  { k: 'socials', label: 'Social media', type: 'list', itemLabel: 'profile', titleKey: 'label', help: 'Use the same handle everywhere (markmixhq). Shown as links in the footer and given to Google. Add Instagram, LinkedIn, TikTok, X, Facebook or WhatsApp Channel.', fields: [
    { k: 'label', label: 'Name (e.g. Instagram)', type: 'text' }, { k: 'href', label: 'Link', type: 'url' },
  ] },
  { k: 'footer', label: 'Footer', type: 'group', flat: true, fields: [
    { k: 'footerBlurb', label: 'Short line under the logo', type: 'textarea', rows: 2 },
    { k: 'footerLinks', label: 'Footer links', type: 'list', itemLabel: 'link', titleKey: 'label', fields: link },
    { k: 'legalLinks', label: 'Small links (Privacy, Terms…)', type: 'list', itemLabel: 'link', titleKey: 'label', fields: link },
    { k: 'copyrightStartYear', label: 'Copyright start year', type: 'text' },
    { k: 'copyright', label: 'Copyright text', type: 'text' },
  ] },
  { k: 'search', label: 'Search engines & sharing', type: 'group', flat: true, fields: [
    { k: 'ogImageUrl', label: 'Share image for all pages (1200×630, optional)', type: 'image', help: 'Blank = a branded image is made for each page automatically.' },
    { k: 'googleVerification', label: 'Google Search Console code', type: 'text', placeholder: 'Paste the code or the whole <meta …> tag' },
    { k: 'googleVerifiedElsewhere', label: 'Google Search Console is already verified another way', type: 'bool', help: 'Turn on if you verified with DNS (for example Cloudflare\'s automatic setup). No code needed then.' },
    { k: 'bingVerification', label: 'Bing Webmaster code', type: 'text', placeholder: 'Paste the code or the whole <meta …> tag' },
    { k: 'bingVerifiedElsewhere', label: 'Bing Webmaster Tools is already verified another way', type: 'bool', help: 'Turn on if you imported the site from Google Search Console or verified with DNS.' },
  ] },
];

const colours = (k: 'dark' | 'light', label: string): Field => ({ k, label, type: 'group', open: true, fields: [
  { k: 'accent', label: 'Brand colour (buttons, links)', type: 'color' },
  { k: 'bg', label: 'Background', type: 'color' },
  { k: 'surface', label: 'Cards', type: 'color' },
  { k: 'text', label: 'Text', type: 'color' },
  { k: 'muted', label: 'Soft text', type: 'color' },
] });
export const themeSchema: Field[] = [
  { k: 'defaultMode', label: 'What visitors see first', type: 'select', options: [['dark', 'Dark mode'], ['light', 'Light mode'], ['system', 'Follow their device']], help: 'Visitors can still switch with the sun button.' },
  colours('dark', 'Dark mode'),
  colours('light', 'Light mode'),
];

export const testimonialsSchema: Field[] = [
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'intro', label: 'Intro (optional)', type: 'text' },
  { k: 'items', label: 'Quotes', type: 'list', itemLabel: 'quote', titleKey: 'name', help: 'Only real quotes, and only shown once you tick “The client agreed”.', fields: [
    { k: 'quote', label: 'What they said', type: 'textarea', rows: 3 },
    { k: 'name', label: 'Name', type: 'text' },
    { k: 'role', label: 'Role (e.g. Owner)', type: 'text' },
    { k: 'company', label: 'Company', type: 'text' },
    { k: 'photo', label: 'Photo (optional, square)', type: 'image' },
    { k: 'project', label: 'Project link name (optional, shows it on that project too)', type: 'text', placeholder: 'website-for-ama' },
    { k: 'permission', label: 'The client agreed to have this quote on the website', type: 'bool' },
  ] },
];

export const donateSchema: Field[] = [
  pageGroup(PAGE_SECTIONS.donate),
  { k: 'enabled', label: 'Accept donations', type: 'bool', help: 'Off = the Donate page says donations are paused and the footer link disappears. Needs a Paystack key in Vercel; switch test/live in Payments.' },
  { k: 'footerLink', label: 'Show a “Donate” link in the footer', type: 'bool' },
  { k: 'headerButton', label: 'Show a red “Donate” button in the header (every page)', type: 'bool' },
  { k: 'goal', label: 'Overall goal (progress bar at the top)', type: 'group', open: true, help: 'Counts paid donations to every project. Test-mode payments are not counted.', fields: [
    { k: 'show', label: 'Show the goal', type: 'bool' },
    { k: 'title', label: 'Goal title', type: 'text', placeholder: 'Help us cover hosting for 2027' },
    { k: 'text', label: 'Short line under it (optional)', type: 'text' },
    { k: 'amount', label: 'Target in GH₵', type: 'text', placeholder: '1500' },
    { k: 'period', label: 'Count donations from', type: 'select', options: [['year', 'The start of this year (resets every 1 January)'], ['month', 'The start of this month (resets every month)'], ['all', 'Ever (never resets)']] },
  ] },
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 3 },
  { k: 'amounts', label: 'Quick amounts (GH₵)', type: 'strings', help: 'One per line, e.g. 10, 20, 50. The third one is picked at the start. Visitors can also type their own amount.' },
  { k: 'minAmount', label: 'Smallest donation (GH₵)', type: 'text', placeholder: '5' },
  { k: 'projects', label: 'Projects people can support', type: 'list', itemLabel: 'project', titleKey: 'name', help: 'Use the arrows to change the order. Link straight to one with /donate?project=<short id>, e.g. from the PDF Suite.', fields: [
    { k: 'name', label: 'Name', type: 'text' },
    { k: 'slug', label: 'Short id (lowercase, no spaces; don’t change it once people have donated)', type: 'text', placeholder: 'markmix-pdf-suite' },
    { k: 'text', label: 'One or two sentences', type: 'textarea', rows: 2 },
    { k: 'href', label: 'Project link (optional)', type: 'url', placeholder: 'https://… or /tools' },
    { k: 'goal', label: 'Target in GH₵ (optional; shows a progress bar)', type: 'text', placeholder: '2000' },
    { k: 'image', label: 'Small icon or logo (optional)', type: 'image' },
    { k: 'show', label: 'Show on the Donate page', type: 'bool' },
  ] },
  { k: 'thanks', label: 'After someone donates', type: 'group', flat: true, fields: [
    { k: 'thanksTitle', label: 'Thank-you heading', type: 'text' },
    { k: 'thanksText', label: 'Thank-you text', type: 'textarea', rows: 2 },
  ] },
  { k: 'more', label: 'Supporters list & other ways to help', type: 'group', flat: true, fields: [
    { k: 'wallTitle', label: 'Supporters list heading', type: 'text', help: 'Shows first names and messages only. Never emails or amounts per person. People can ask to stay anonymous.' },
    { k: 'waysTitle', label: '“Other ways to help” heading', type: 'text' },
    { k: 'ways', label: 'Other ways to help (one per line)', type: 'strings' },
  ] },
  { k: 'metaDescription', label: 'Description in Google', type: 'textarea', rows: 2 },
];

/** Markmix PDF Suite's landing page (markmixpdf.vercel.app). The tools themselves are on the "Tools" tab. */
export const pdfSuiteSchema: Field[] = [
  { k: 'hero', label: 'Top of the page', type: 'group', open: true, fields: [
    { k: 'title', label: 'Headline', type: 'text' },
    { k: 'accent', label: 'Headline ending (in colour)', type: 'text', help: 'Blank hides it.' },
    { k: 'text', label: 'Text under the headline', type: 'textarea', rows: 3, help: 'Write {count} for the number of tools shown, e.g. “{count} tools…”.' },
    { k: 'searchPlaceholder', label: 'Hint inside the search box', type: 'text' },
  ] },
  { k: 'trust', label: 'Ticks under the search box', type: 'strings', help: 'Short promises, e.g. “No sign-up”. Remove them all to hide the row.' },
  { k: 'announcement', label: 'Announcement bar (top of every page)', type: 'group', open: true, fields: [
    { k: 'show', label: 'Show the announcement bar', type: 'bool' },
    { k: 'text', label: 'Message', type: 'text', placeholder: 'New: Passport & ID Photo maker is here!' },
    { k: 'linkLabel', label: 'Link text (optional)', type: 'text', placeholder: 'Try it' },
    { k: 'href', label: 'Link (a tool like /passport-id-photo, or https://…)', type: 'url' },
    { k: 'tone', label: 'Colour', type: 'select', options: [['info', 'Brand colour'], ['promo', 'Red to purple (promotion)'], ['warning', 'Amber (warning)']] },
  ] },
  { k: 'support', label: 'Donate button & card', type: 'group', open: true, help: 'The red Donate button in the header, the card at the bottom of the tools list and the small card after a file is ready.', fields: [
    { k: 'show', label: 'Show donation asks', type: 'bool' },
    { k: 'inHeader', label: 'Donate button in the header (every page)', type: 'bool' },
    { k: 'onResults', label: 'Small donate card after each finished file', type: 'bool' },
    { k: 'button', label: 'Button text', type: 'text' },
    { k: 'title', label: 'Card heading', type: 'text' },
    { k: 'text', label: 'Card text', type: 'textarea', rows: 2 },
    { k: 'href', label: 'Where the button goes', type: 'url', help: 'Your Donate page, opened straight on the PDF Suite project.' },
  ] },
  { k: 'sectionTitles', label: 'Section headings', type: 'group', flat: true, fields: [
    { k: 'featuredTitle', label: 'Featured row heading', type: 'text' },
    { k: 'featuredBadge', label: 'Badge on featured tools (blank hides it)', type: 'text' },
    { k: 'allToolsTitle', label: 'All-tools heading', type: 'text' },
  ] },
  { k: 'seo', label: 'Google & sharing', type: 'group', fields: [
    { k: 'title', label: 'Title in Google and browser tabs', type: 'text' },
    { k: 'description', label: 'Description in Google', type: 'textarea', rows: 2, help: '{count} works here too.' },
  ] },
];
