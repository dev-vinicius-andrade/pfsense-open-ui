import type { CustomPage } from '@/config/schema';
import { resolveCustomPagePath } from '@/pages/custom/customPageRoutes';

export interface BreadcrumbMatch {
  pathname: string;
  handle?: unknown;
}

export interface Crumb {
  key: string;
  label: string;
  /** Link target; undefined renders plain text (e.g. "My pages", which has no page of its own). */
  to?: string;
}

interface CrumbHandle {
  breadcrumb?: string;
  /** The route serves a user-created page: its title is added as the last crumb. */
  customPage?: boolean;
}

/**
 * Builds the breadcrumb trail from route matches. Routes with a static `breadcrumb` add it;
 * custom-page routes add the page title (after their own `breadcrumb`, if any), so a page reads
 * "Home > My pages > <Title>" at top level and "Home > <Section> > <Title>" when nested.
 */
export function buildBreadcrumbs(matches: readonly BreadcrumbMatch[], pages: readonly CustomPage[]): Crumb[] {
  const crumbs: Crumb[] = [];
  for (const match of matches) {
    const handle = (match.handle ?? {}) as CrumbHandle;
    if (!handle.customPage) {
      if (handle.breadcrumb) crumbs.push({ key: match.pathname, label: handle.breadcrumb, to: match.pathname });
      continue;
    }
    if (handle.breadcrumb) crumbs.push({ key: `${match.pathname}#section`, label: handle.breadcrumb });
    const page = resolveCustomPagePath(match.pathname, pages);
    if (page) crumbs.push({ key: match.pathname, label: page.title, to: match.pathname });
  }
  return crumbs;
}
