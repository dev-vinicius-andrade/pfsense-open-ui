import type { ComponentType, ReactNode } from 'react';
import type { PanelDefinition } from './types';

// Internal map: pageId → PanelDefinition[]
const registry = new Map<string, PanelDefinition[]>();

/** Page-level state a page's panels read (e.g. a React context provider), as one wrapper component. */
export type PanelContextProvider = ComponentType<{ children: ReactNode }>;

// Internal map: pageId → provider its panels need when rendered outside that page
const contextRegistry = new Map<string, PanelContextProvider>();

/**
 * Register the provider a page's panels need when they are rendered outside the page itself
 * (in a tab container, as a panel instance, on a custom page). Called by the page's panels.ts,
 * next to registerPanels. Pages whose panels read no page-level context register nothing.
 */
export function registerPanelContext(pageId: string, provider: PanelContextProvider): void {
  contextRegistry.set(pageId, provider);
}

/** The provider registered for `pageId`, or undefined when its panels need none. */
export function getPanelContext(pageId: string): PanelContextProvider | undefined {
  return contextRegistry.get(pageId);
}

/**
 * Register panels for a page. Called by each page's panels.ts module.
 */
export function registerPanels(pageId: string, panels: PanelDefinition[]): void {
  registry.set(pageId, panels);
}

/**
 * Get all panel definitions for a specific page.
 * Returns empty array if page has no registered panels.
 */
export function getPanelsForPage(pageId: string): PanelDefinition[] {
  return registry.get(pageId) ?? [];
}

/**
 * Check if a page has registered panels (used by TopBar to show/hide Edit Layout button).
 */
export function hasRegisteredPanels(pageId: string): boolean {
  return registry.has(pageId) && (registry.get(pageId)?.length ?? 0) > 0;
}

/**
 * Get all page IDs that have registered panels.
 */
export function getAllRegisteredPageIds(): string[] {
  return Array.from(registry.keys());
}