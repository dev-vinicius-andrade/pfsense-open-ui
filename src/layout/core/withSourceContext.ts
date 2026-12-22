import { createElement, type ReactNode } from 'react';
import { getPanelContext } from '../panelRegistry';

/**
 * Wraps `node` in the provider its source page registered with registerPanelContext, so a panel
 * that reads page-level context works outside its page (tab container, panel instance, custom page).
 * Returns `node` unchanged when the page registered none.
 *
 * Always wraps, even on the source page itself: each wrapped panel gets its own provider, so its
 * page-local state (open dialogs, pending-changes flag) is its own and never opens a dialog in the
 * page's copy of the panel. Panels of one page that share state through the context (e.g. firewall
 * rule actions and rule table) share it only when they are rendered under the same provider.
 * The provider may be lazy; it then suspends to the caller's nearest Suspense boundary.
 */
export function withSourceContext(sourcePageId: string | undefined, node: ReactNode): ReactNode {
  const Provider = sourcePageId ? getPanelContext(sourcePageId) : undefined;
  return Provider ? createElement(Provider, null, node) : node;
}
