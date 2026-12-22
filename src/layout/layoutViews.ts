import type { PageLayout } from './types';

/**
 * Named layouts ("views") per page.
 *
 * The active view's layout keeps living in the page's normal layout key (`pfsense-layout-<pageId>`),
 * so the renderer, undo history, layout packs and the new-default prompt work unchanged. This module
 * only keeps the list of saved views and which one is active, and copies layouts in and out of the
 * main key when the user switches.
 *
 * "Default" is a built-in pseudo-view: no stored layout, so the page shows its default layout. It is
 * always available and cannot be renamed or deleted.
 */

export const DEFAULT_VIEW_ID = 'default';
export const DEFAULT_VIEW_NAME = 'Default';
export const MAX_VIEW_NAME_LENGTH = 40;

const LAYOUT_PREFIX = 'pfsense-layout-';
const VIEWS_PREFIX = 'pfsense-layout-views-';
const ACTIVE_PREFIX = 'pfsense-layout-active-';

export interface LayoutView {
  id: string;
  name: string;
  layout: PageLayout;
  createdAt: number;
}

export interface LayoutViewsState {
  views: LayoutView[];
  /** `DEFAULT_VIEW_ID` when the built-in Default view is active. */
  activeId: string;
}

export type ViewResult =
  | { ok: true; state: LayoutViewsState; view?: LayoutView }
  | { ok: false; error: string };

const layoutKey = (pageId: string) => `${LAYOUT_PREFIX}${pageId}`;
const viewsKey = (pageId: string) => `${VIEWS_PREFIX}${pageId}`;
const activeKey = (pageId: string) => `${ACTIVE_PREFIX}${pageId}`;

/**
 * True for the keys this module owns. They share the `pfsense-layout-` prefix with page layouts,
 * so code that enumerates layout keys must skip them.
 */
export function isLayoutViewsStorageKey(key: string): boolean {
  return key.startsWith(VIEWS_PREFIX) || key.startsWith(ACTIVE_PREFIX);
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function isLayoutLike(value: unknown): value is PageLayout {
  return typeof value === 'object' && value !== null && Array.isArray((value as { panels?: unknown }).panels);
}

export function normalizeViewName(name: string): string {
  return name.trim();
}

/** Returns an error message, or null when `name` can be used. `exceptId` is the view being renamed. */
export function validateViewName(views: LayoutView[], name: string, exceptId?: string): string | null {
  const normalized = normalizeViewName(name);
  if (!normalized) return 'Enter a name.';
  if (normalized.length > MAX_VIEW_NAME_LENGTH) return `Use at most ${MAX_VIEW_NAME_LENGTH} characters.`;
  const lower = normalized.toLowerCase();
  if (lower === DEFAULT_VIEW_NAME.toLowerCase()) return `"${DEFAULT_VIEW_NAME}" is the built-in view.`;
  if (views.some((v) => v.id !== exceptId && v.name.toLowerCase() === lower)) {
    return 'A view with this name already exists.';
  }
  return null;
}

/** Parses stored views, dropping anything malformed. Corrupt JSON gives an empty list. */
export function parseViews(raw: string | null): LayoutView[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const views: LayoutView[] = [];
  for (const entry of parsed) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, name, layout, createdAt } = entry as Record<string, unknown>;
    if (typeof id !== 'string' || !id || id === DEFAULT_VIEW_ID || seen.has(id)) continue;
    if (typeof name !== 'string' || !normalizeViewName(name)) continue;
    if (!isLayoutLike(layout)) continue;
    seen.add(id);
    views.push({
      id,
      name: normalizeViewName(name).slice(0, MAX_VIEW_NAME_LENGTH),
      layout,
      createdAt: typeof createdAt === 'number' ? createdAt : 0,
    });
  }
  return views;
}

/** The active id if it names a saved view, otherwise Default. */
export function resolveActiveId(views: LayoutView[], activeId: string | null | undefined): string {
  return activeId && views.some((v) => v.id === activeId) ? activeId : DEFAULT_VIEW_ID;
}

export function activeViewName(state: LayoutViewsState): string {
  return state.views.find((v) => v.id === state.activeId)?.name ?? DEFAULT_VIEW_NAME;
}

/** "<base> copy", then "<base> copy 2", ... kept within the name limit. */
export function uniqueCopyName(views: LayoutView[], base: string): string {
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? ' copy' : ` copy ${n}`;
    const candidate = `${base.slice(0, MAX_VIEW_NAME_LENGTH - suffix.length).trimEnd()}${suffix}`;
    if (validateViewName(views, candidate) === null) return candidate;
  }
}

function newViewId(): string {
  const uuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : null;
  return uuid ?? `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Copies `current` into the active saved view (no-op for Default), so its edits are kept. */
function writeBack(state: LayoutViewsState, current: PageLayout | undefined): LayoutViewsState {
  if (!current || state.activeId === DEFAULT_VIEW_ID) return state;
  return {
    ...state,
    views: state.views.map((v) => (v.id === state.activeId ? { ...v, layout: current } : v)),
  };
}

// ---------------------------------------------------------------------------
// localStorage adapter
// ---------------------------------------------------------------------------

function readItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function loadViewsState(pageId: string): LayoutViewsState {
  const views = parseViews(readItem(viewsKey(pageId)));
  return { views, activeId: resolveActiveId(views, readItem(activeKey(pageId))) };
}

/** The layout currently in the page's main key, if it holds a valid one. */
function readMainLayout(pageId: string): PageLayout | undefined {
  try {
    const parsed: unknown = JSON.parse(readItem(layoutKey(pageId)) ?? 'null');
    return isLayoutLike(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

const STORAGE_ERROR = 'Could not save views: browser storage is full or unavailable.';

/**
 * Persists the views list and active id, and optionally the main layout key
 * (`null` removes it so the page falls back to its default layout).
 */
function persist(pageId: string, state: LayoutViewsState, mainLayout?: PageLayout | null): ViewResult {
  try {
    if (state.views.length > 0) localStorage.setItem(viewsKey(pageId), JSON.stringify(state.views));
    else localStorage.removeItem(viewsKey(pageId));
    if (mainLayout === null) localStorage.removeItem(layoutKey(pageId));
    else if (mainLayout) localStorage.setItem(layoutKey(pageId), JSON.stringify({ ...mainLayout, pageId }));
    if (state.activeId === DEFAULT_VIEW_ID) localStorage.removeItem(activeKey(pageId));
    else localStorage.setItem(activeKey(pageId), state.activeId);
    return { ok: true, state };
  } catch (error) {
    console.error(`Failed to save layout views for ${pageId}:`, error);
    return { ok: false, error: STORAGE_ERROR };
  }
}

/** What is on screen now: the main key if it is set, else `fallback` (the computed default layout). */
function currentLayout(pageId: string, fallback: PageLayout | undefined): PageLayout | undefined {
  return readMainLayout(pageId) ?? fallback;
}

interface CreateOptions {
  now?: number;
}

/**
 * Saves the layout on screen as a new view and makes it active. The previously active saved view
 * keeps the same layout too (views are live: their edits are never dropped).
 * `fallback` is the layout shown when the main key is empty (the page default).
 */
export function saveCurrentAsView(
  pageId: string,
  name: string,
  fallback?: PageLayout,
  { now = Date.now() }: CreateOptions = {},
): ViewResult {
  const state = loadViewsState(pageId);
  const error = validateViewName(state.views, name);
  if (error) return { ok: false, error };
  const current = currentLayout(pageId, fallback);
  if (!current) return { ok: false, error: 'There is no layout to save.' };
  const view: LayoutView = { id: newViewId(), name: normalizeViewName(name), layout: current, createdAt: now };
  const written = writeBack(state, current);
  const result = persist(pageId, { views: [...written.views, view], activeId: view.id });
  return result.ok ? { ...result, view } : result;
}

/**
 * Makes `id` the active view: first copies the layout on screen back into the active saved view,
 * then writes the chosen view's layout into the main key (Default removes it).
 */
export function switchView(pageId: string, id: string, fallback?: PageLayout): ViewResult {
  const state = loadViewsState(pageId);
  if (id === state.activeId) return { ok: true, state };
  const target = state.views.find((v) => v.id === id);
  if (id !== DEFAULT_VIEW_ID && !target) return { ok: false, error: 'That view no longer exists.' };
  const written = writeBack(state, currentLayout(pageId, fallback));
  return persist(pageId, { ...written, activeId: id }, target ? target.layout : null);
}

export function renameView(pageId: string, id: string, name: string): ViewResult {
  const state = loadViewsState(pageId);
  if (!state.views.some((v) => v.id === id)) return { ok: false, error: 'That view no longer exists.' };
  const error = validateViewName(state.views, name, id);
  if (error) return { ok: false, error };
  const normalized = normalizeViewName(name);
  return persist(pageId, {
    ...state,
    views: state.views.map((v) => (v.id === id ? { ...v, name: normalized } : v)),
  });
}

/** Deletes a saved view. Deleting the active one switches the page to Default. */
export function deleteView(pageId: string, id: string): ViewResult {
  const state = loadViewsState(pageId);
  if (!state.views.some((v) => v.id === id)) return { ok: false, error: 'That view no longer exists.' };
  const views = state.views.filter((v) => v.id !== id);
  if (state.activeId === id) return persist(pageId, { views, activeId: DEFAULT_VIEW_ID }, null);
  return persist(pageId, { ...state, views });
}

/**
 * Copies a saved view under a new name ("<name> copy" when none is given). The active view is
 * copied as it is on screen. The copy is not activated.
 */
export function duplicateView(
  pageId: string,
  id: string,
  fallback?: PageLayout,
  name?: string,
  { now = Date.now() }: CreateOptions = {},
): ViewResult {
  const state = loadViewsState(pageId);
  const source = state.views.find((v) => v.id === id);
  if (!source) return { ok: false, error: 'That view no longer exists.' };
  const copyName = name ?? uniqueCopyName(state.views, source.name);
  const error = validateViewName(state.views, copyName);
  if (error) return { ok: false, error };
  const layout = id === state.activeId ? (currentLayout(pageId, fallback) ?? source.layout) : source.layout;
  const view: LayoutView = { id: newViewId(), name: normalizeViewName(copyName), layout, createdAt: now };
  const result = persist(pageId, { ...state, views: [...state.views, view] });
  return result.ok ? { ...result, view } : result;
}

/** "<base>", then "<base> (2)", "<base> (3)", ... kept within the name limit and free in `views`. */
export function uniqueViewName(views: LayoutView[], base: string): string {
  const normalized = normalizeViewName(base).slice(0, MAX_VIEW_NAME_LENGTH) || 'View';
  if (validateViewName(views, normalized) === null) return normalized;
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = `${normalized.slice(0, MAX_VIEW_NAME_LENGTH - suffix.length).trimEnd()}${suffix}`;
    if (validateViewName(views, candidate) === null) return candidate;
  }
}

/** Page ids that have saved views or an active-view marker in storage. */
export function listViewPageIds(): string[] {
  const ids = new Set<string>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(VIEWS_PREFIX)) ids.add(key.slice(VIEWS_PREFIX.length));
      else if (key?.startsWith(ACTIVE_PREFIX)) ids.add(key.slice(ACTIVE_PREFIX.length));
    }
  } catch {
    // Storage unavailable: nothing to list.
  }
  return [...ids];
}

export interface WriteViewsOptions {
  /** Drop the page's existing saved views instead of appending to them. */
  replace?: boolean;
  now?: number;
}

/**
 * Adds views to a page (used by layout packs). Every added view gets a fresh id; a name that is
 * taken (or the built-in "Default") becomes "<name> (2)", "<name> (3)", ...
 *
 * `activeId` (an existing view id or `DEFAULT_VIEW_ID`) makes that view active when it is in the
 * resulting list; otherwise the current active view stays, or Default when `replace` removed it.
 * The page's main layout key is never touched: switch with `switchView` to load a view's layout.
 */
export function writeViews(
  pageId: string,
  views: ReadonlyArray<{ name: string; layout: PageLayout }>,
  activeId?: string,
  { replace = false, now = Date.now() }: WriteViewsOptions = {},
): ViewResult {
  const state = loadViewsState(pageId);
  const result: LayoutView[] = replace ? [] : [...state.views];
  for (const incoming of views) {
    result.push({
      id: newViewId(),
      name: uniqueViewName(result, incoming.name),
      layout: { ...incoming.layout, pageId },
      createdAt: now,
    });
  }
  const wanted = activeId ?? state.activeId;
  return persist(pageId, { views: result, activeId: resolveActiveId(result, wanted) });
}
