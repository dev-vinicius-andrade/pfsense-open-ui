import { hasRegisteredPanels } from '@/layout/panelRegistry';
import { useCurrentPageId } from '@/layout/useCurrentPageId';
import { CUSTOM_PAGE_PREFIX } from '@/layout/contracts';

/** Whether the current page has a Customize mode (TopBar button and the `e` shortcut). */
export function useCanEditLayout(): boolean {
  const currentPageId = useCurrentPageId();
  // Custom pages start empty (no registered panels) and are built entirely in edit mode.
  return (
    currentPageId !== undefined &&
    (hasRegisteredPanels(currentPageId) || currentPageId.startsWith(CUSTOM_PAGE_PREFIX))
  );
}
