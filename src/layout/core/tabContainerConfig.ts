import type { PanelDefinition, PanelLayout } from '../types';
import { resolveComponentConfig, type GlobalComponentDefaults } from '../resolveComponentConfig';
import { TAB_CONTAINER_REF, type TabContainerConfig } from '../contracts';

export type TabOrientation = TabContainerConfig['orientation'];
export type ContainerTab = TabContainerConfig['tabs'][number];
export type TabRefError = 'empty' | 'self-nesting';

export const TAB_ORIENTATIONS: readonly TabOrientation[] = ['top', 'bottom', 'left', 'right'];
export const DEFAULT_TAB_ORIENTATION: TabOrientation = 'left';

export const TAB_REF_ERROR_MESSAGES: Record<TabRefError, string> = {
  empty: 'Pick a panel to show in this tab.',
  'self-nesting': 'A tab container cannot contain itself or another tab container.',
};

function isOrientation(value: unknown): value is TabOrientation {
  return typeof value === 'string' && (TAB_ORIENTATIONS as readonly string[]).includes(value);
}

function isTab(value: unknown): value is ContainerTab {
  if (typeof value !== 'object' || value === null) return false;
  const tab = value as Record<string, unknown>;
  return typeof tab.id === 'string' && typeof tab.label === 'string' && typeof tab.panelRef === 'string';
}

function toTabs(value: unknown): ContainerTab[] {
  return Array.isArray(value) ? value.filter(isTab) : [];
}

export function isVerticalOrientation(orientation: TabOrientation): boolean {
  return orientation === 'left' || orientation === 'right';
}

/**
 * Resolve the container config from the panel's componentConfig chain.
 * Orientation falls back to the panel's tabOrientation field, then 'left'.
 * Malformed stored values are dropped instead of crashing the panel.
 */
export function resolveTabContainerConfig(
  panelId: string,
  layout: PanelLayout | undefined,
  definition: PanelDefinition | undefined,
  globalDefaults?: GlobalComponentDefaults,
): TabContainerConfig {
  const resolved =
    layout && definition
      ? resolveComponentConfig(panelId, layout, definition, globalDefaults)
      : (layout?.componentConfig ?? {});
  const fallbackOrientation = isOrientation(layout?.tabOrientation) ? layout.tabOrientation : DEFAULT_TAB_ORIENTATION;
  return {
    orientation: isOrientation(resolved.orientation) ? resolved.orientation : fallbackOrientation,
    tabs: toTabs(resolved.tabs),
  };
}

export function validatePanelRef(panelRef: string): TabRefError | undefined {
  const ref = panelRef.trim();
  if (ref === '') return 'empty';
  if (ref === TAB_CONTAINER_REF) return 'self-nesting';
  return undefined;
}

export function describeTabRefProblem(panelRef: string): string | undefined {
  const error = validatePanelRef(panelRef);
  return error ? TAB_REF_ERROR_MESSAGES[error] : undefined;
}

/** Returns the same array when the tab is rejected (empty ref or self-nesting). */
export function addTab(tabs: ContainerTab[], tab: ContainerTab): ContainerTab[] {
  if (validatePanelRef(tab.panelRef)) return tabs;
  return [...tabs, { ...tab, panelRef: tab.panelRef.trim() }];
}

export function renameTab(tabs: ContainerTab[], tabId: string, label: string): ContainerTab[] {
  return tabs.map((tab) => (tab.id === tabId ? { ...tab, label } : tab));
}

export function removeTab(tabs: ContainerTab[], tabId: string): ContainerTab[] {
  return tabs.filter((tab) => tab.id !== tabId);
}

export function moveTab(tabs: ContainerTab[], tabId: string, offset: -1 | 1): ContainerTab[] {
  const from = tabs.findIndex((tab) => tab.id === tabId);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= tabs.length) return tabs;
  const next = [...tabs];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Random id that works outside secure contexts (crypto.randomUUID needs HTTPS). */
export function createTabId(existing: ContainerTab[]): string {
  const taken = new Set(existing.map((tab) => tab.id));
  let id = '';
  do {
    id = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  } while (taken.has(id));
  return id;
}
