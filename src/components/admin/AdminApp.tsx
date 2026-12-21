import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { Session } from '@supabase/supabase-js';
import { db } from './db';
import { Login, SetPassword, MfaChallenge } from './Auth';
import { Overview } from './Overview';
import { publish } from './publish';
import { siteUrl, sectionPath, sectionFromUrl } from './hosts';
import { rejectOtherGitHub } from './github';
import { confirmLeave } from './unsaved';
import { useIdleSignOut } from './idle';
import { logSignIn } from './security';
import { runtime, asset } from './runtime';
import { SUPER_ONLY } from './sections';
import './admin.css';

/** Load a dashboard section's code only when it's first opened (keeps the dashboard fast). */
function lazy<P>(load: () => Promise<ComponentType<P>>) {
  let cached: ComponentType<P> | null = null;
  return function Lazy(props: P) {
    const [C, setC] = useState<ComponentType<P> | null>(() => cached);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (!C) load().then((c) => { cached = c; setC(() => c); }).catch(() => setFailed(true));
    }, []);
    if (failed) return <p class="adm-msg error">This section couldn't load. Check your connection and reload the page.</p>;
    return C ? <C {...(props as any)} /> : <p class="adm-muted">Loading…</p>;
  };
}

const Leads = lazy<{ nav: Nav; focusId?: string }>(() => import('./Leads').then((m) => m.Leads));
const Work = lazy<{ editId?: string }>(() => import('./Work').then((m) => m.Work));
const Pages = lazy<{ editId?: string }>(() => import('./Pages').then((m) => m.Pages));
const Account = lazy<{ email: string }>(() => import('./Account').then((m) => m.Account));
const Media = lazy(() => import('./Media').then((m) => m.Media));
const Admins = lazy<{ nav: Nav }>(() => import('./Admins').then((m) => m.Admins));
const ChangeLog = lazy<{ actor?: string }>(() => import('./ChangeLog').then((m) => m.ChangeLog));
const MailTest = lazy(() => import('./MailTest').then((m) => m.MailTest));
const Payments = lazy<{ nav: Nav; focusId?: string }>(() => import('./Payments').then((m) => m.Payments));
const Donations = lazy(() => import('./Donations').then((m) => m.Donations));
type SettingsProps = { settingsKey: string; schemaName: string; intro?: string; viewHref?: string };
const Settings = lazy<SettingsProps>(() => import('./SettingsSection').then((m) => m.SettingsSection));
const PdfSuiteTools = lazy(() => import('./PdfSuiteTools').then((m) => m.PdfSuiteTools));
const Visitors = lazy(() => import('./Visitors').then((m) => m.Visitors));
const Seo = lazy<{ nav: Nav }>(() => import('./Seo').then((m) => m.Seo));
const SharePreviews = lazy(() => import('./SharePreviews').then((m) => m.SharePreviews));

export type Section = 'overview' | 'leads' | 'payments' | 'donations' | 'visitors' | 'seo' | 'share' | 'testimonials' | 'home' | 'services' | 'work' | 'pricing' | 'process' | 'about' | 'faq' | 'contact' | 'tools' | 'pdfsuite' | 'pages' | 'notfound' | 'site' | 'theme' | 'mail' | 'media' | 'admins' | 'log' | 'account';
export type Role = 'super' | 'admin';
/** editId opens one item: a project id, a page slug or a lead id. */
export interface Nav { go: (s: Section, opts?: { editPostId?: string; editId?: string }) => void; refreshCounts: () => void }

const SECTIONS: { id: Section; label: string; group?: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'leads', label: 'Leads' },
  { id: 'payments', label: 'Payments' },
  { id: 'donations', label: 'Donations' },
  { id: 'visitors', label: 'Visitors' },
  { id: 'home', label: 'Homepage', group: 'Website' },
  { id: 'services', label: 'Services', group: 'Website' },
  { id: 'work', label: 'Work', group: 'Website' },
  { id: 'testimonials', label: 'Testimonials', group: 'Website' },
  { id: 'pricing', label: 'Pricing', group: 'Website' },
  { id: 'process', label: 'How we work', group: 'Website' },
  { id: 'about', label: 'About', group: 'Website' },
  { id: 'faq', label: 'Questions', group: 'Website' },
  { id: 'contact', label: 'Contact form', group: 'Website' },
  { id: 'tools', label: 'Free tools', group: 'Website' },
  { id: 'pages', label: 'Pages', group: 'Website' },
  { id: 'notfound', label: 'Not-found page', group: 'Website' },
  { id: 'seo', label: 'SEO checker', group: 'Website' },
  { id: 'share', label: 'Share previews', group: 'Website' },
  { id: 'pdfsuite', label: 'PDF Suite', group: 'Products' },
  { id: 'media', label: 'Media library', group: 'Settings' },
  { id: 'site', label: 'Site & footer', group: 'Settings' },
  { id: 'theme', label: 'Colours', group: 'Settings' },
  { id: 'mail', label: 'Email', group: 'Settings' },
  { id: 'admins', label: 'Admins', group: 'Settings' },
  { id: 'log', label: 'Change log', group: 'Settings' },
  { id: 'account', label: 'Account', group: 'Settings' },
];

// Captured before the database library reads (and clears) the link: an invited admin must choose a password first.
const INVITED = typeof location !== 'undefined' && /type=invite/.test(location.hash);

export default function AdminApp({ initial = 'overview' }: { initial?: Section }) {
  const supabase = db();
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<'loading' | 'out' | 'denied' | 'in' | 'recovery' | 'mfa'>('loading');
  const [section, setSection] = useState<Section>(() => (sectionFromUrl() as Section | null) ?? initial);
  const [editPostId, setEditPostId] = useState<string | undefined>();
  const [newLeads, setNewLeads] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loginKey, setLoginKey] = useState(0); // remount the sign-in screen to show a new notice
  const [role, setRole] = useState<Role | null>(null);
  const [logActor, setLogActor] = useState<string | undefined>();
  const visible = SECTIONS.filter((x) => (role === 'super' || !(SUPER_ONLY as readonly string[]).includes(x.id)) && !(runtime.embedded && x.id === 'account'));

  async function checkAdmin(s: Session | null) {
    setSession(s);
    if (!s || !supabase) { setStatus('out'); return; }
    if (INVITED && !runtime.embedded && sessionStorage.getItem('mm-invite-done') !== '1') { setStatus('recovery'); return; }
    if (runtime.embedded) {
      // Inside ctrl.lordbismark.me you're already signed in (with 2FA) by lordbismark.me's dashboard.
      const { data } = await supabase.rpc('mm_role');
      setRole(data === 'super' || data === 'admin' ? data : null);
      setStatus(data === 'super' || data === 'admin' ? 'in' : 'denied');
      return;
    }
    if (await rejectOtherGitHub(s.user)) { setLoginKey((k) => k + 1); setStatus('out'); return; }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      // Signed in with your own GitHub account and the shortcut is on? GitHub counts as the second step.
      const viaGitHub = aal.currentAuthenticationMethods?.some((m) => (typeof m === 'string' ? m : m.method) === 'oauth');
      const allowed = viaGitHub && (await supabase.rpc('is_admin')).data === true;
      if (!allowed) { setStatus('mfa'); return; }
    }
    const { data, error } = await supabase.rpc('mm_role');
    const r = !error && (data === 'super' || data === 'admin') ? (data as Role) : null;
    setRole(r);
    setStatus(r ? 'in' : 'denied');
  }

  async function refreshCounts() {
    if (!supabase) return;
    const { count } = await supabase.from('mm_leads').select('id', { count: 'exact', head: true }).eq('status', 'new');
    setNewLeads(count ?? 0);
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => checkAdmin(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') { setSession(s); setStatus('recovery'); return; }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'MFA_CHALLENGE_VERIFIED') checkAdmin(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (status === 'in') refreshCounts(); }, [status, section]);

  // Keep notification counts fresh while the dashboard is open and visible.
  useEffect(() => {
    if (status !== 'in') return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') refreshCounts(); }, 60_000);
    const onShow = () => { if (document.visibilityState === 'visible') refreshCounts(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
  }, [status]);

  // Log each new sign-in (the server emails you about new devices).
  useEffect(() => { if (status === 'in' && session && !runtime.embedded) logSignIn(session.access_token); }, [status]);

  // A Markmix admin who opens a section only you can see (e.g. an old link) lands on the overview.
  useEffect(() => {
    if (status === 'in' && !visible.some((x) => x.id === section)) { setSection('overview'); history.replaceState({ section: 'overview' }, '', sectionPath('overview')); }
  }, [status, role]);

  useEffect(() => { document.title = `${newLeads ? `(${newLeads}) ` : ''}${SECTIONS.find((s) => s.id === section)?.label ?? 'Dashboard'} — Markmix Digital${runtime.embedded ? ' · Control' : ''}`; }, [newLeads, section]);

  const nav: Nav = {
    go: (s, opts) => {
      if (!confirmLeave()) return;
      if (s === 'log') setLogActor(opts?.editId);
      setEditPostId(opts?.editPostId ?? opts?.editId); setSection(s);
      const url = sectionPath(s);
      if (location.pathname !== url || location.hash) history[location.pathname === url ? 'replaceState' : 'pushState']({ section: s }, '', url);
      setMenuOpen(false); window.scrollTo(0, 0);
    },
    refreshCounts,
  };

  // Once signed in, show the section's own address (e.g. /overview instead of / or #overview).
  useEffect(() => {
    if (status !== 'in') return;
    const url = sectionPath(section);
    if (location.pathname !== url || /^#[a-z_]*$/.test(location.hash)) history.replaceState({ section }, '', url + location.search);
  }, [status]);

  // Browser back / forward buttons move between sections.
  useEffect(() => {
    const onPop = () => {
      const s = sectionFromUrl() as Section | null;
      if (!s || s === section) return;
      if (!confirmLeave()) { history.pushState({ section }, '', sectionPath(section)); return; }
      setEditPostId(undefined); setSection(s); setMenuOpen(false);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [section]);

  // Keyboard shortcuts
  useEffect(() => {
    if (status !== 'in') return;
    let gPressed = 0;
    const GO: Record<string, Section> = { o: 'overview', l: 'leads', h: 'home', s: 'services', w: 'work', p: 'pricing', a: 'about', u: 'account' };
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.adm-body [data-save]')].find((b) => b.offsetParent && !b.disabled);
        btn?.click();
        return;
      }
      if (e.key === 'Escape') { setHelpOpen(false); setMenuOpen(false); return; }
      if (typing || mod || e.altKey) return;
      if (e.key === '?') { e.preventDefault(); setHelpOpen((v) => !v); return; }
      if (e.key === 'g') { gPressed = Date.now(); return; }
      if (Date.now() - gPressed < 1200 && GO[e.key]) { e.preventDefault(); gPressed = 0; nav.go(GO[e.key]); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [status]);


  if (!supabase) return <NotConfigured />;
  if (status === 'loading') return <div class="adm-center"><p class="adm-muted">Loading…</p></div>;
  if (status === 'recovery') return <SetPassword welcome={INVITED} onDone={() => { try { sessionStorage.setItem('mm-invite-done', '1'); } catch { /* ignore */ } supabase.auth.getSession().then(({ data }) => checkAdmin(data.session)); }} />;
  if (status === 'out') return <Login key={loginKey} />;
  if (status === 'mfa') return <MfaChallenge email={session?.user.email} onDone={() => supabase.auth.getSession().then(({ data }) => checkAdmin(data.session))} />;
  if (status === 'denied') {
    return (
      <div class="adm-center">
        <div class="adm-card adm-narrow">
          <h1>No access</h1>
          <p class="adm-muted">You're signed in as <strong>{session?.user.email}</strong>, but this account isn't a Markmix Digital admin (or its access was switched off). Ask the owner to add you in Dashboard → Admins.</p>
          {runtime.embedded ? <a class="adm-btn" href={runtime.switchHref}>Back to {runtime.switchLabel}</a> : <button class="adm-btn" onClick={() => supabase.auth.signOut()}>Sign out</button>}
        </div>
      </div>
    );
  }

  const badge = (id: Section) => (id === 'leads' ? newLeads : 0);

  return (
    <div class="adm" data-menu={menuOpen ? 'open' : 'closed'}>
      <IdleGuard minutes={Number(session?.user.user_metadata?.idle_minutes ?? 60)} />
      {menuOpen && <div class="adm-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <aside class="adm-side" aria-label="Dashboard">
        {runtime.embedded && (
          <div class="adm-switch" role="group" aria-label="Which website">
            <a href={runtime.switchHref}>{runtime.switchLabel}</a>
            <span aria-current="page">Markmix Digital</span>
          </div>
        )}
        <a class="adm-brand" href={siteUrl("/")}><span class="brand-mark" aria-hidden="true"><img src={asset('/logo-dashboard.png')} alt="" width="32" height="32" /></span> Markmix <em>Digital</em></a>
        {role && <span class={`adm-role ${role}`}>{role === 'super' ? 'Super admin' : 'Admin'}</span>}
        <nav>
          <ul>
            {visible.map((s, i) => (
              <li key={s.id}>
                {s.group && s.group !== visible[i - 1]?.group && <span class="adm-nav-group">{s.group}</span>}
                <button class={section === s.id ? 'active' : ''} aria-current={section === s.id ? 'page' : undefined} onClick={() => nav.go(s.id)}>
                  {s.label}
                  {badge(s.id) > 0 && <span class="adm-badge" aria-label={`${badge(s.id)} new`}>{badge(s.id)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div class="adm-side-foot">
          <span class="adm-muted adm-small" title={session?.user.email}>{session?.user.email}</span>
          <a class="adm-link" href={siteUrl("/")} target="_blank" rel="noopener">View site ↗</a>
          {runtime.embedded
            ? <a class="adm-link" href={runtime.switchHref}>← {runtime.switchLabel} dashboard</a>
            : <button class="adm-link" onClick={() => supabase.auth.signOut()}>Sign out</button>}
        </div>
      </aside>
      <div class="adm-main">
        <header class="adm-top">
          <button class="adm-menu" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>☰</button>
          <h1>{SECTIONS.find((s) => s.id === section)?.label}</h1>
          <PublishButton />
          <button class="icon-btn" data-theme-toggle aria-label="Toggle light/dark mode" onClick={toggleTheme}>◐</button>
        </header>
        <div class="adm-body">
          {section === 'overview' && <Overview nav={nav} role={role} />}
          {section === 'leads' && <Leads nav={nav} focusId={editPostId} />}
          {section === 'home' && <Settings key="home" settingsKey="home" schemaName="homeSchema" viewHref="/" intro="The homepage: headline, buttons, numbers and which sections show." />}
          {section === 'services' && <Settings key="services" settingsKey="services" schemaName="servicesSchema" viewHref="/services" intro="Your services: shown on the homepage and on /services." />}
          {section === 'work' && <SubTabs tabs={[
            ['Projects', <Work editId={editPostId} />],
            ['Work page', <Settings key="wp" settingsKey="work_page" schemaName="workPageSchema" viewHref="/work" intro="The /work page: heading, intro, sections and Google settings." />],
            ['Project pages', <Settings key="cs" settingsKey="case_study" schemaName="caseStudySchema" viewHref="/work" intro="Settings shared by every project page (/work/…). Each project's own Google title and description are in the project itself." />],
          ]} />}
          {section === 'pricing' && <Settings key="pricing" settingsKey="pricing" schemaName="pricingSchema" viewHref="/pricing" intro="Packages and prices. Leave a price blank to show “Custom quote”." />}
          {section === 'process' && <Settings key="process" settingsKey="process" schemaName="processSchema" viewHref="/services" intro="The steps clients go through with you." />}
          {section === 'about' && <Settings key="about" settingsKey="about" schemaName="aboutSchema" viewHref="/about" intro="About the company: story, mission, who you work with, what you do, values, and a short founder card." />}
          {section === 'faq' && <Settings key="faq" settingsKey="faq" schemaName="faqSchema" viewHref="/pricing" intro="Questions and answers (homepage and pricing page)." />}
          {section === 'contact' && <Settings key="contact" settingsKey="contact" schemaName="contactSchema" viewHref="/contact" intro="The quote form: choices, thank-you message and the automatic reply email." />}
          {section === 'tools' && <Settings key="tools" settingsKey="tools" schemaName="toolsSchema" viewHref="/tools" intro="The free tools page: which tools show, in what order, and what they say." />}
          {section === 'pdfsuite' && <SubTabs tabs={[
            ['Landing page', <Settings key="pdfsuite" settingsKey="pdfsuite" schemaName="pdfSuiteSchema" viewHref="https://markmixpdf.vercel.app" intro="Markmix PDF Suite's front page: headline, search hint, announcement bar and the Donate button and card. Changes show on the suite within about a minute, and on people's next visit." />],
            ['Tools', <PdfSuiteTools />],
          ]} />}
          {section === 'pages' && <Pages editId={editPostId} />}
          {section === 'testimonials' && <Settings key="testimonials" settingsKey="testimonials" schemaName="testimonialsSchema" viewHref="/" intro="Real quotes from happy clients. They show on the homepage (and on the project you link), only after you tick that the client agreed." />}
          {section === 'payments' && <Payments nav={nav} focusId={editPostId} />}
          {section === 'donations' && <SubTabs tabs={[
            ['Donations', <Donations />],
            ['Donate page', <Settings key="donate" settingsKey="donate" schemaName="donateSchema" viewHref="/donate" intro="The Donate page: on/off, the projects people can support, quick amounts and the thank-you message. Payments open in Paystack’s popup on the page itself." />],
          ]} />}
          {section === 'notfound' && <Settings key="notfound" settingsKey="notfound" schemaName="notFoundSchema" viewHref="/this-page-does-not-exist" intro="What people see when a link is broken or a page was removed." />}
          {section === 'mail' && role === 'super' && <><Settings key="mail" settingsKey="mail" schemaName="mailSchema" intro="Who emails come from and who gets alerts. Blank fields use the Vercel settings (the same as lordbismark.me for now)." /><MailTest /></>}
          {section === 'admins' && role === 'super' && <Admins nav={nav} />}
          {section === 'log' && role === 'super' && <ChangeLog key={logActor ?? 'all'} actor={logActor} />}
          {section === 'site' && role === 'super' && <Settings key="site" settingsKey="site" schemaName="siteSchema" intro="Name, menu, contact details, footer, social links and search engines." />}
          {section === 'theme' && role === 'super' && <Settings key="theme" settingsKey="theme" schemaName="themeSchema" viewHref="/" intro="Site colours for dark and light mode. Leave a colour blank to keep the original." />}
          {section === 'media' && <Media />}
          {section === 'visitors' && <Visitors />}
          {section === 'seo' && <Seo nav={nav} />}
          {section === 'share' && <SharePreviews />}
          {section === 'account' && <Account email={session?.user.email ?? ''} />}
        </div>
      </div>
      {helpOpen && <ShortcutsHelp onClose={() => setHelpOpen(false)} />}
    </div>
  );
}

function IdleGuard({ minutes }: { minutes: number }) {
  const { left, stay } = useIdleSignOut(minutes);
  if (left === null) return null;
  return (
    <div class="adm-overlay">
      <div class="adm-card adm-narrow" role="alertdialog" aria-modal="true" aria-labelledby="idle-h">
        <h2 id="idle-h">Still there?</h2>
        <p class="adm-muted">You'll be signed out in <strong>{left}</strong> second{left === 1 ? '' : 's'} because the dashboard hasn't been used for a while. Unsaved edits stay on this device.</p>
        <button class="adm-btn primary" onClick={stay} autoFocus>Stay signed in</button>
      </div>
    </div>
  );
}

function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
  const rows: [string, string][] = [
    [`${mod} S`, 'Save what you are editing'],
    ['?', 'Show this list'],
    ['Esc', 'Close a popup or the menu'],
    ['g then o', 'Overview'], ['g then l', 'Leads'], ['g then h', 'Homepage'], ['g then s', 'Services'], ['g then w', 'Work'],
    ['g then p', 'Pricing'], ['g then a', 'About'], ['g then u', 'Account'],
  ];
  return (
    <div class="adm-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="adm-card adm-narrow" role="dialog" aria-modal="true" aria-labelledby="keys-h">
        <h2 id="keys-h">Keyboard shortcuts</h2>
        <table class="adm-keys"><tbody>{rows.map(([k, v]) => <tr><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody></table>
        <button class="adm-btn" onClick={onClose} autoFocus>Close</button>
      </div>
    </div>
  );
}

function SubTabs({ tabs }: { tabs: [string, preact.JSX.Element][] }) {
  const [i, setI] = useState(0);
  return (
    <>
      <div class="adm-subtabs" role="tablist">
        {tabs.map(([label], idx) => <button role="tab" aria-selected={i === idx} onClick={() => setI(idx)}>{label}</button>)}
      </div>
      {tabs[i][1]}
    </>
  );
}

function PublishButton() {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [title, setTitle] = useState('Refresh every page on the live site now');
  return (
    <button class="adm-btn" disabled={state === 'busy'} title={title} onClick={async () => {
      setState('busy');
      const m = await publish();
      setTitle(m); setState('done');
      setTimeout(() => setState('idle'), 2500);
    }}>{state === 'busy' ? 'Publishing…' : state === 'done' ? 'Published ✓' : <>Publish<span class="adm-hide-sm">&nbsp;now</span></>}</button>
  );
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('mm-theme', next); } catch { /* ignore */ }
}

function NotConfigured() {
  return (
    <div class="adm-center">
      <div class="adm-card adm-narrow">
        <h1>Connect the database</h1>
        <p class="adm-muted">The dashboard needs Supabase. Add <code>PUBLIC_SUPABASE_URL</code> and <code>PUBLIC_SUPABASE_ANON_KEY</code> to your environment variables, then redeploy. Step-by-step instructions are in <code>SETUP.md</code>.</p>
        <a class="adm-btn" href={siteUrl("/")}>Back to site</a>
      </div>
    </div>
  );
}
