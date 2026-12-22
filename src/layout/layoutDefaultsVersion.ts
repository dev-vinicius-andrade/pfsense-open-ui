import type { PageLayout } from './types';

/**
 * Bump a page's number whenever its built-in default layout changes in a way
 * existing users should be offered. Saved layouts always win over defaults, so
 * without this a new default never reaches anyone who has opened the page.
 * Pages not listed are at version 1 (layouts saved before versioning existed).
 */
const DEFAULTS_VERSIONS: Record<string, number> = {
  dashboard: 3, // bento: health banner, big-number hero tiles, gateways + interfaces, services
  firewall: 2, // F12: tabs + actions in one slim toolbar row, content-sized rule table
};

export function currentDefaultsVersion(pageId: string): number {
  return DEFAULTS_VERSIONS[pageId] ?? 1;
}

/** True when the user has a saved layout derived from an older default. */
export function isLayoutOutdated(pageId: string, saved: Pick<PageLayout, 'defaultsVersion'> | null): boolean {
  if (!saved) return false;
  return (saved.defaultsVersion ?? 1) < currentDefaultsVersion(pageId);
}
