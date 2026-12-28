/**
 * Pure helpers for custom page URLs: slug rules, suggestions, collisions and path resolution.
 *
 * Migration note: there is no data migration. `id` stays the stable internal key (layouts are
 * stored under `custom:<id>`) and `slug` is optional. A page saved before slugs existed has no
 * slug, so its effective slug is its id and `/p/<id>` keeps resolving exactly as before. Once a
 * slug is set (any save from the edit dialog writes one), only the slug resolves.
 */
import type { CustomPage, CustomPageParent } from '@/config/schema';

export const SLUG_MAX_LENGTH = 48;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_MAX_LENGTH = 48;
const FALLBACK_SLUG = 'page';

/** Sections a custom page can be placed under, in menu order, with their labels. */
export const CUSTOM_PAGE_PARENTS: readonly CustomPageParent[] = ['vpn', 'firewall'];

export const CUSTOM_PAGE_PARENT_LABELS: Record<CustomPageParent, string> = {
  vpn: 'VPN',
  firewall: 'Firewall',
};

/**
 * Slugs no custom page may use: built-in top-level paths, plus the built-in sub-paths of the
 * sections that can hold custom pages (reserved everywhere, so moving a page never collides).
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'dashboard', 'firewall', 'nat', 'interfaces', 'vpn', 'services', 'system', 'settings',
  'monitoring', 'ui-preferences', 'login', 'p',
  // /vpn/<tab>
  'wireguard', 'openvpn', 'ipsec', 'l2tp',
  // /firewall/<sub-page>
  'rules', 'aliases', 'schedules', 'advanced', 'shaper',
]);

export const SLUG_REQUIRED_MESSAGE = 'URL is required.';
export const SLUG_FORMAT_MESSAGE =
  'Use lowercase letters, digits and single dashes (no dash at the start or end).';
export const SLUG_LENGTH_MESSAGE = `URL must be ${SLUG_MAX_LENGTH} characters or fewer.`;
export const SLUG_RESERVED_MESSAGE = 'This URL is used by a built-in page. Pick another one.';
export const SLUG_TAKEN_MESSAGE = 'Another page already uses this URL.';

/** The URL segment a page is served at: its slug, or its id for pages saved before slugs. */
export function effectiveSlug(page: Pick<CustomPage, 'id' | 'slug'>): string {
  return page.slug ?? page.id;
}

/** App path of a page: `/p/<slug>` at top level, `/<parent>/<slug>` when nested. */
export function customPagePath(page: Pick<CustomPage, 'id' | 'slug' | 'parent'>): string {
  const slug = encodeURIComponent(effectiveSlug(page));
  return page.parent ? `/${page.parent}/${slug}` : `/p/${slug}`;
}

/** Turns a title into a slug: lowercase ASCII, single dashes, at most 48 characters. */
export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/^-+|-+$/g, '');
}

function withSuffix(base: string, n: number, maxLength: number): string {
  const suffix = `-${n}`;
  return `${base.slice(0, maxLength - suffix.length).replace(/-+$/, '')}${suffix}`;
}

/**
 * Suggests a free slug for a title: slugify, then append -2, -3... while the result is
 * reserved or in `takenSlugs`. Never returns an empty or invalid slug.
 */
export function suggestSlug(title: string, takenSlugs: Iterable<string>): string {
  const taken = new Set(takenSlugs);
  const base = slugify(title) || FALLBACK_SLUG;
  const isFree = (slug: string) => !taken.has(slug) && !RESERVED_SLUGS.has(slug);
  if (isFree(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = withSuffix(base, n, SLUG_MAX_LENGTH);
    if (isFree(candidate)) return candidate;
  }
}

/**
 * Returns an error message for a slug, or undefined when it is valid.
 * `takenSlugs` are the effective slugs of the other pages (exclude the page being edited).
 * `currentSlug` is the page's slug before editing: keeping it unchanged is always allowed,
 * so a page saved before the slug rules (e.g. an id with "_") can be edited without renaming.
 */
export function validateSlug(
  slug: string,
  takenSlugs: Iterable<string>,
  currentSlug?: string,
): string | undefined {
  if (slug === '') return SLUG_REQUIRED_MESSAGE;
  if (new Set(takenSlugs).has(slug)) return SLUG_TAKEN_MESSAGE;
  if (currentSlug !== undefined && slug === currentSlug) return undefined;
  if (slug.length > SLUG_MAX_LENGTH) return SLUG_LENGTH_MESSAGE;
  if (!SLUG_PATTERN.test(slug)) return SLUG_FORMAT_MESSAGE;
  if (RESERVED_SLUGS.has(slug)) return SLUG_RESERVED_MESSAGE;
  return undefined;
}

/** A page id derived from a slug that is not in `takenIds` (ids never change after creation). */
export function uniquePageId(slug: string, takenIds: Iterable<string>): string {
  const taken = new Set(takenIds);
  const base = slug.slice(0, ID_MAX_LENGTH) || FALLBACK_SLUG;
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = withSuffix(base, n, ID_MAX_LENGTH);
    if (!taken.has(candidate)) return candidate;
  }
}

/** Finds the page served at `slug` under `parent` (undefined parent = top level). */
export function findCustomPage(
  pages: readonly CustomPage[],
  slug: string,
  parent?: CustomPageParent,
): CustomPage | undefined {
  return pages.find((p) => effectiveSlug(p) === slug && p.parent === parent);
}

/** Finds a page by its slug alone, whatever its placement. */
export function findCustomPageBySlug(pages: readonly CustomPage[], slug: string): CustomPage | undefined {
  return pages.find((p) => effectiveSlug(p) === slug);
}

const CUSTOM_PATH = /^\/(p|vpn|firewall)\/([^/]+)\/?$/;

function decodeSegment(segment: string): string | undefined {
  try {
    return decodeURIComponent(segment);
  } catch {
    return undefined;
  }
}

/** The custom page an app path (`/p/<slug>`, `/vpn/<slug>`, `/firewall/<slug>`) serves, if any. */
export function resolveCustomPagePath(pathname: string, pages: readonly CustomPage[]): CustomPage | undefined {
  const match = CUSTOM_PATH.exec(pathname);
  if (!match) return undefined;
  const slug = decodeSegment(match[2]);
  if (slug === undefined) return undefined;
  const parent = match[1] === 'p' ? undefined : (match[1] as CustomPageParent);
  return findCustomPage(pages, slug, parent);
}

/** Custom pages placed under `parent`, in their saved order. */
export function customPagesUnder(pages: readonly CustomPage[], parent: CustomPageParent): CustomPage[] {
  return pages.filter((p) => p.parent === parent);
}

/**
 * Adds `incoming` pages (e.g. from a layout pack) to `existing`: pages whose id already exists
 * are skipped, and a page whose URL collides with a kept page (or a reserved one) gets a fresh
 * slug, so no two pages ever share a URL.
 */
export function mergeCustomPages(existing: readonly CustomPage[], incoming: readonly CustomPage[]): CustomPage[] {
  const result = [...existing];
  const ids = new Set(existing.map((p) => p.id));
  const slugs = new Set(existing.map(effectiveSlug));
  for (const page of incoming) {
    if (ids.has(page.id)) continue;
    const slug = effectiveSlug(page);
    const clashes = slugs.has(slug) || (page.slug !== undefined && RESERVED_SLUGS.has(slug));
    const kept = clashes ? { ...page, slug: suggestSlug(slug, slugs) } : page;
    result.push(kept);
    ids.add(kept.id);
    slugs.add(effectiveSlug(kept));
  }
  return result;
}
