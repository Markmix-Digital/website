import type { PageControl, SiteContent } from '../content/defaults';

/**
 * A page's search-engine and sharing details from its dashboard settings, with sensible fallbacks:
 * the title uses Site & footer → "Page title format" ({page} | Markmix Digital) unless the page has its own.
 */
export function pageInfo(content: SiteContent, ctl: Partial<PageControl> | undefined, pageTitle: string, description: string) {
  const template = content.site.titleTemplate?.includes('{page}') ? content.site.titleTemplate : '{page}';
  return {
    title: ctl?.metaTitle?.trim() || template.replace('{page}', pageTitle),
    description: ctl?.metaDescription?.trim() || description,
    ogImageUrl: ctl?.ogImage?.trim() || undefined,
    noindex: Boolean(ctl?.noindex),
    kicker: ctl?.kicker ?? '',
  };
}

/**
 * The page's sections to show, in the order set in the dashboard. Sections added to the site later
 * (not in a saved order yet) appear at their default place.
 */
export function shownSections(ctl: Partial<PageControl> | undefined, fallback: PageControl): string[] {
  const known = new Set(fallback.sections.map((s) => s.id));
  const saved = (ctl?.sections ?? []).filter((s) => s && known.has(s.id));
  const seen = new Set(saved.map((s) => s.id));
  const all = [...saved, ...fallback.sections.filter((s) => !seen.has(s.id))];
  return all.filter((s) => s.show !== false).map((s) => s.id);
}
