import { describe, it, expect } from 'vitest';
import { configSchema, customPageSchema, type CustomPage } from '@/config/schema';
import {
  RESERVED_SLUGS,
  SLUG_FORMAT_MESSAGE,
  SLUG_LENGTH_MESSAGE,
  SLUG_MAX_LENGTH,
  SLUG_REQUIRED_MESSAGE,
  SLUG_RESERVED_MESSAGE,
  SLUG_TAKEN_MESSAGE,
  customPagePath,
  customPagesUnder,
  effectiveSlug,
  findCustomPage,
  mergeCustomPages,
  resolveCustomPagePath,
  slugify,
  suggestSlug,
  uniquePageId,
  validateSlug,
} from '../customPageRoutes';
import { validateCustomPage, TITLE_REQUIRED_MESSAGE } from '../validateCustomPage';

const legacy: CustomPage = { id: 'old_ops', title: 'Old ops', icon: 'Dashboard' };
const lab: CustomPage = { id: 'lab', title: 'Lab', icon: 'Router', slug: 'my-lab' };
const tunnels: CustomPage = { id: 'tunnels', title: 'Tunnels', icon: 'Shield', slug: 'tunnels', parent: 'vpn' };
const blocked: CustomPage = { id: 'blocked', title: 'Blocked', icon: 'Shield', slug: 'blocked', parent: 'firewall' };
const pages = [legacy, lab, tunnels, blocked];

describe('slugify', () => {
  it.each([
    ['My Lab', 'my-lab'],
    ['  Edge   Routers!! ', 'edge-routers'],
    ['Café São Paulo', 'cafe-sao-paulo'],
    ['WAN / LAN (main)', 'wan-lan-main'],
    ['---', ''],
    ['日本', ''],
    ['A_B', 'a-b'],
  ])('%j -> %j', (title, slug) => {
    expect(slugify(title)).toBe(slug);
  });

  it('caps the length without leaving a trailing dash', () => {
    const slug = slugify(`${'a'.repeat(47)} b`);
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('suggestSlug', () => {
  it('uses the slugified title when it is free', () => {
    expect(suggestSlug('My Lab', [])).toBe('my-lab');
  });

  it('appends -2, -3... on collisions', () => {
    expect(suggestSlug('My Lab', ['my-lab'])).toBe('my-lab-2');
    expect(suggestSlug('My Lab', ['my-lab', 'my-lab-2'])).toBe('my-lab-3');
  });

  it('never suggests a reserved slug', () => {
    expect(suggestSlug('Dashboard', [])).toBe('dashboard-2');
    expect(suggestSlug('VPN', [])).toBe('vpn-2');
    expect(suggestSlug('Aliases', [])).toBe('aliases-2');
  });

  it('falls back to "page" when the title has no usable characters', () => {
    expect(suggestSlug('!!!', [])).toBe('page');
    expect(suggestSlug('!!!', ['page'])).toBe('page-2');
  });

  it('keeps suffixed suggestions within the length limit', () => {
    const long = 'x'.repeat(SLUG_MAX_LENGTH);
    const slug = suggestSlug(long, [long]);
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(slug.endsWith('-2')).toBe(true);
    expect(validateSlug(slug, [long])).toBeUndefined();
  });

  it('always returns a valid slug', () => {
    for (const title of ['Ops', 'login', ' -a- ', 'Ünïcödé', '1 2 3']) {
      expect(validateSlug(suggestSlug(title, []), [])).toBeUndefined();
    }
  });
});

describe('validateSlug', () => {
  it('accepts lowercase letters, digits and single dashes', () => {
    expect(validateSlug('my-lab-2', [])).toBeUndefined();
    expect(validateSlug('a', [])).toBeUndefined();
  });

  it.each(['My-Lab', 'my_lab', '-lab', 'lab-', 'my--lab', 'my lab', 'lab/x', 'ação'])('rejects %j', (slug) => {
    expect(validateSlug(slug, [])).toBe(SLUG_FORMAT_MESSAGE);
  });

  it('requires a value and caps the length', () => {
    expect(validateSlug('', [])).toBe(SLUG_REQUIRED_MESSAGE);
    expect(validateSlug('a'.repeat(SLUG_MAX_LENGTH), [])).toBeUndefined();
    expect(validateSlug('a'.repeat(SLUG_MAX_LENGTH + 1), [])).toBe(SLUG_LENGTH_MESSAGE);
  });

  it.each([...RESERVED_SLUGS])('rejects the built-in path %j', (slug) => {
    expect(validateSlug(slug, [])).toBe(SLUG_RESERVED_MESSAGE);
  });

  it('covers every built-in top-level path named in the spec', () => {
    for (const slug of ['dashboard', 'firewall', 'nat', 'interfaces', 'vpn', 'services', 'system', 'settings', 'monitoring', 'ui-preferences', 'login']) {
      expect(RESERVED_SLUGS.has(slug)).toBe(true);
    }
  });

  it('rejects a slug another page uses', () => {
    expect(validateSlug('my-lab', ['my-lab'])).toBe(SLUG_TAKEN_MESSAGE);
  });

  it('lets a page keep its current slug even if it predates the rules', () => {
    expect(validateSlug('old_ops', [], 'old_ops')).toBeUndefined();
    // ...but changing it must follow the rules
    expect(validateSlug('old_ops2', [], 'old_ops')).toBe(SLUG_FORMAT_MESSAGE);
    // ...and a kept slug still cannot clash with another page
    expect(validateSlug('old_ops', ['old_ops'], 'old_ops')).toBe(SLUG_TAKEN_MESSAGE);
  });
});

describe('uniquePageId', () => {
  it('uses the slug when free, else a suffixed variant', () => {
    expect(uniquePageId('ops', [])).toBe('ops');
    expect(uniquePageId('ops', ['ops'])).toBe('ops-2');
    expect(uniquePageId('ops', ['ops', 'ops-2'])).toBe('ops-3');
  });

  it('produces ids the schema accepts', () => {
    const long = 'z'.repeat(SLUG_MAX_LENGTH);
    const id = uniquePageId(long, [long]);
    expect(customPageSchema.shape.id.safeParse(id).success).toBe(true);
  });
});

describe('paths and resolution', () => {
  it('serves pages without a slug at their id (no migration needed)', () => {
    expect(effectiveSlug(legacy)).toBe('old_ops');
    expect(customPagePath(legacy)).toBe('/p/old_ops');
    expect(resolveCustomPagePath('/p/old_ops', pages)).toBe(legacy);
  });

  it('serves a slugged page at its slug only', () => {
    expect(customPagePath(lab)).toBe('/p/my-lab');
    expect(resolveCustomPagePath('/p/my-lab', pages)).toBe(lab);
    expect(resolveCustomPagePath('/p/my-lab/', pages)).toBe(lab);
    expect(resolveCustomPagePath('/p/lab', pages)).toBeUndefined();
  });

  it('serves nested pages under their parent only', () => {
    expect(customPagePath(tunnels)).toBe('/vpn/tunnels');
    expect(customPagePath(blocked)).toBe('/firewall/blocked');
    expect(resolveCustomPagePath('/vpn/tunnels', pages)).toBe(tunnels);
    expect(resolveCustomPagePath('/firewall/blocked', pages)).toBe(blocked);
    expect(resolveCustomPagePath('/p/tunnels', pages)).toBeUndefined();
    expect(resolveCustomPagePath('/firewall/tunnels', pages)).toBeUndefined();
    expect(resolveCustomPagePath('/vpn/my-lab', pages)).toBeUndefined();
  });

  it('ignores other paths and malformed encodings', () => {
    expect(resolveCustomPagePath('/vpn/wireguard', pages)).toBeUndefined();
    expect(resolveCustomPagePath('/nat/my-lab', pages)).toBeUndefined();
    expect(resolveCustomPagePath('/p/my-lab/extra', pages)).toBeUndefined();
    expect(resolveCustomPagePath('/p/%E0%A4%A', pages)).toBeUndefined();
  });

  it('finds pages by placement and lists a section\'s pages', () => {
    expect(findCustomPage(pages, 'tunnels', 'vpn')).toBe(tunnels);
    expect(findCustomPage(pages, 'tunnels')).toBeUndefined();
    expect(customPagesUnder(pages, 'vpn')).toEqual([tunnels]);
    expect(customPagesUnder(pages, 'firewall')).toEqual([blocked]);
  });
});

describe('saved data compatibility', () => {
  it('loads pages saved before slugs and placement existed', () => {
    const parsed = configSchema.parse({ customPages: [{ id: 'old_ops', title: 'Old ops', icon: 'Dashboard' }] });
    expect(parsed.customPages).toEqual([legacy]);
  });

  it('round-trips slug and placement', () => {
    const parsed = configSchema.parse({ customPages: [lab, tunnels] });
    expect(parsed.customPages).toEqual([lab, tunnels]);
  });

  it('rejects an invalid slug or an unsupported parent', () => {
    expect(configSchema.safeParse({ customPages: [{ ...lab, slug: 'Bad Slug' }] }).success).toBe(false);
    expect(configSchema.safeParse({ customPages: [{ ...lab, parent: 'nat' }] }).success).toBe(false);
  });
});

describe('mergeCustomPages', () => {
  it('skips pages whose id exists and keeps order', () => {
    const merged = mergeCustomPages([legacy], [{ ...legacy, title: 'Other' }, lab]);
    expect(merged).toEqual([legacy, lab]);
  });

  it('gives an incoming page a fresh slug when its URL is taken', () => {
    const incoming: CustomPage = { id: 'lab-copy', title: 'Lab copy', icon: 'Router', slug: 'my-lab' };
    const merged = mergeCustomPages([lab], [incoming]);
    expect(merged[1]).toEqual({ ...incoming, slug: 'my-lab-2' });
  });

  it('dedupes slugs inside the incoming list and against legacy ids', () => {
    const a: CustomPage = { id: 'a', title: 'A', icon: 'Dashboard', slug: 'old-ops' };
    const b: CustomPage = { id: 'b', title: 'B', icon: 'Dashboard', slug: 'old-ops' };
    const clashWithLegacy: CustomPage = { id: 'c', title: 'C', icon: 'Dashboard', slug: 'x' };
    const merged = mergeCustomPages([legacy, { ...lab, id: 'x-page', slug: 'x' }], [a, b, clashWithLegacy]);
    const slugs = merged.map(effectiveSlug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(merged.find((p) => p.id === 'b')?.slug).toBe('old-ops-2');
    expect(merged.find((p) => p.id === 'c')?.slug).toBe('x-2');
  });
});

describe('validateCustomPage', () => {
  const draft = { title: 'My Lab', slug: 'my-lab', icon: 'Dashboard', parent: '' as const };

  it('returns the trimmed page without a parent at top level', () => {
    const result = validateCustomPage({ ...draft, title: '  My Lab ' }, []);
    expect(result).toEqual({ ok: true, page: { title: 'My Lab', slug: 'my-lab', icon: 'Dashboard' } });
  });

  it('keeps the chosen parent', () => {
    const result = validateCustomPage({ ...draft, parent: 'vpn' }, []);
    expect(result.ok && result.page.parent).toBe('vpn');
  });

  it('reports title, URL and icon errors together', () => {
    const result = validateCustomPage({ title: ' ', slug: 'vpn', icon: 'Nope', parent: '' }, []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.title).toBe(TITLE_REQUIRED_MESSAGE);
    expect(result.errors.slug).toBe(SLUG_RESERVED_MESSAGE);
    expect(result.errors.icon).toBeDefined();
  });

  it('rejects a slug taken by another page but allows the edited page to keep its own', () => {
    expect(validateCustomPage(draft, ['my-lab']).ok).toBe(false);
    expect(validateCustomPage({ ...draft, slug: 'old_ops' }, ['my-lab'], 'old_ops').ok).toBe(true);
  });
});
