/**
 * Pages that were split into one page per former panel (e.g. the VPN page became
 * `vpn-wireguard`, `vpn-openvpn`, `vpn-ipsec`). Keys saved under the old page id,
 * such as global component defaults (`vpn:wireguard`) or panel refs in custom pages
 * and tab containers, keep resolving to the panel's new page.
 *
 * oldPageId → panelId → newPageId
 */
const splits = new Map<string, Record<string, string>>();

/** Called by a page's panels.ts when it replaces `oldPageId`. */
export function registerLegacyPageSplit(oldPageId: string, panelToPage: Record<string, string>): void {
  splits.set(oldPageId, panelToPage);
}

function splitKey(key: string): [string, string] | undefined {
  const separator = key.indexOf(':');
  if (separator <= 0 || separator === key.length - 1) return undefined;
  return [key.slice(0, separator), key.slice(separator + 1)];
}

/** `vpn:wireguard` → `vpn-wireguard:wireguard`; undefined when the key is not a legacy one. */
export function migrateLegacyPanelKey(key: string): string | undefined {
  const parts = splitKey(key);
  if (!parts) return undefined;
  const [pageId, panelId] = parts;
  const newPageId = splits.get(pageId)?.[panelId];
  return newPageId ? `${newPageId}:${panelId}` : undefined;
}

/** Reverse of migrateLegacyPanelKey: old keys that now mean `key`. */
export function legacyPanelKeys(key: string): string[] {
  const parts = splitKey(key);
  if (!parts) return [];
  const [pageId, panelId] = parts;
  const result: string[] = [];
  for (const [oldPageId, panelToPage] of splits) {
    if (panelToPage[panelId] === pageId) result.push(`${oldPageId}:${panelId}`);
  }
  return result;
}
