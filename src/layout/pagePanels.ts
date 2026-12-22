import type { CustomWidget } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { getPanelsForPage } from './panelRegistry';
import { loadPageLayout, savePageLayout } from './layoutStorage';
import { resolvePanelRef } from './core/resolvePanelRef';
import {
  addInstanceToLayout,
  createInstance,
  isInstanceId,
  nextPanelY,
  parseInstanceRef,
  removeInstanceFromLayout,
  sanitizeInstances,
} from './panelInstances';
import { builtinInstanceComponent, widgetInstanceComponent } from './panelInstanceComponents';
import type { PageLayout, PanelDefinition, PanelInstance, PanelLayout } from './types';

/**
 * A page's panels: its registered panels plus the instances stored in its layout, with each
 * panel matched to its layout entry. Shared by the canvas (usePagePanels), Settings > Dashboard
 * and the instance commands, so they all see the same list.
 */

export interface ResolvedPanel {
  definition: PanelDefinition;
  layout: PanelLayout;
}

/** Instance width; the height comes from the source panel. */
export const INSTANCE_DEFAULT_WIDTH = '50%';
/** Height of a custom widget instance, and of an instance whose source has no default height. */
export const INSTANCE_DEFAULT_HEIGHT = 240;
export const CUSTOM_WIDGET_CATEGORY = 'custom';

const EMPTY_WIDGETS: CustomWidget[] = [];

function currentCustomWidgets(): CustomWidget[] {
  return useConfigStore.getState().config.dashboard.customWidgets ?? EMPTY_WIDGETS;
}

/**
 * The panel definition an instance renders with, or undefined when its ref points at nothing
 * that exists (the instance is then skipped). A missing custom widget still gets a definition:
 * it renders a "Widget removed" placeholder so the user can see it and take it off the page.
 */
export function instanceDefinition(
  instance: PanelInstance,
  customWidgets: ReadonlyArray<CustomWidget> = currentCustomWidgets(),
): PanelDefinition | undefined {
  const parsed = parseInstanceRef(instance.ref);
  if (!parsed) return undefined;

  if (parsed.kind === 'widget') {
    const widget = customWidgets.find((w) => w.id === parsed.widgetId);
    return {
      id: instance.id,
      title: instance.title ?? widget?.title ?? 'Widget removed',
      description: widget ? (widget.description ?? '') : 'This custom widget no longer exists.',
      component: widgetInstanceComponent(parsed.widgetId),
      defaultLayout: { x: 0, y: 0, width: INSTANCE_DEFAULT_WIDTH, height: INSTANCE_DEFAULT_HEIGHT },
      category: CUSTOM_WIDGET_CATEGORY,
      minWidth: 200,
      minHeight: 120,
    };
  }

  const entry = resolvePanelRef(instance.ref);
  if (!entry) return undefined;
  const source = entry.definition;
  return {
    ...source,
    id: instance.id,
    title: instance.title ?? source.title,
    component: builtinInstanceComponent(source, entry.sourcePageId),
    defaultLayout: {
      x: 0,
      y: 0,
      width: INSTANCE_DEFAULT_WIDTH,
      height: source.defaultLayout.height || INSTANCE_DEFAULT_HEIGHT,
    },
    // An instance can always be moved, hidden and removed, even when its source is locked in place.
    locked: false,
    source: { pageId: entry.sourcePageId, panelId: source.id },
  };
}

/**
 * Registered panels of `pageId` followed by the instances stored in `layout`. Instances whose ref
 * resolves to nothing, or whose id clashes with a registered panel, are left out.
 */
export function getPagePanelDefinitions(
  pageId: string,
  layout: Pick<PageLayout, 'instances'> | undefined,
  customWidgets: ReadonlyArray<CustomWidget> = currentCustomWidgets(),
): PanelDefinition[] {
  const registered = getPanelsForPage(pageId);
  const instances = sanitizeInstances(layout?.instances);
  if (instances.length === 0) return registered;
  const taken = new Set(registered.map((d) => d.id));
  const extra: PanelDefinition[] = [];
  for (const instance of instances) {
    if (taken.has(instance.id)) continue;
    const definition = instanceDefinition(instance, customWidgets);
    if (definition) extra.push(definition);
  }
  return extra.length > 0 ? [...registered, ...extra] : registered;
}

/** Layout entry for a panel that has none stored yet. */
export function defaultPanelEntry(def: PanelDefinition): PanelLayout {
  return {
    id: def.id,
    x: def.defaultLayout.x,
    y: def.defaultLayout.y,
    width: def.defaultLayout.width,
    height: def.defaultLayout.height,
    minWidth: def.minWidth,
    minHeight: def.minHeight,
    maxWidth: def.maxWidth,
    maxHeight: def.maxHeight,
    visible: true,
    ...(def.defaultStyle ?? {}),
  };
}

function clamp(layout: PanelLayout): PanelLayout {
  return { ...layout, x: Math.max(layout.x, 0), y: Math.max(layout.y, 0), height: Math.max(layout.height, 1) };
}

/**
 * Matches each definition with its stored layout entry. A registered panel without one uses its
 * default position; an instance without one is placed below everything else, so it never lands
 * on top of another panel. Sorted visible first, then top to bottom, then left to right.
 */
export function resolvePanels(definitions: ReadonlyArray<PanelDefinition>, stored: PageLayout): ResolvedPanel[] {
  const storedById = new Map(stored.panels.map((p) => [p.id, p]));
  const resolved: ResolvedPanel[] = [];
  const unplaced: PanelDefinition[] = [];
  for (const definition of definitions) {
    const entry = storedById.get(definition.id);
    if (!entry && isInstanceId(definition.id)) {
      unplaced.push(definition);
      continue;
    }
    resolved.push({ definition, layout: clamp(entry ?? defaultPanelEntry(definition)) });
  }
  for (const definition of unplaced) {
    const y = nextPanelY(resolved.map((p) => p.layout));
    resolved.push({ definition, layout: clamp({ ...defaultPanelEntry(definition), x: 0, y }) });
  }
  resolved.sort((a, b) => {
    if (a.layout.visible !== b.layout.visible) return a.layout.visible ? -1 : 1;
    if (a.layout.y !== b.layout.y) return a.layout.y - b.layout.y;
    return a.layout.x - b.layout.x;
  });
  return resolved;
}

/** True when `ref` points at a registered panel or an existing custom widget. */
export function isInstanceRefAvailable(
  ref: string,
  customWidgets: ReadonlyArray<CustomWidget> = currentCustomWidgets(),
): boolean {
  const parsed = parseInstanceRef(ref);
  if (!parsed) return false;
  if (parsed.kind === 'widget') return customWidgets.some((w) => w.id === parsed.widgetId);
  return resolvePanelRef(ref) !== undefined;
}

export interface AddInstanceOptions {
  /** Random source for the instance id, injectable for tests. */
  random?: () => number;
}

/**
 * Places a new instance of `ref` on `pageId` and saves the page layout: the instance is added to
 * `instances` with a visible layout entry below every other panel. Returns the instance, or
 * undefined when `ref` points at nothing that exists (nothing is saved then).
 *
 * This only writes storage. Inside a LayoutBuilder use `usePanelInstanceCommands()`, which also
 * records the change as one undo step and re-renders the page.
 */
export function addInstance(
  pageId: string,
  ref: string,
  title?: string,
  { random }: AddInstanceOptions = {},
): PanelInstance | undefined {
  const customWidgets = currentCustomWidgets();
  if (!isInstanceRefAvailable(ref, customWidgets)) return undefined;
  const registered = getPanelsForPage(pageId);
  const stored = loadPageLayout(pageId, registered);
  const definitions = getPagePanelDefinitions(pageId, stored, customWidgets);
  const instance = createInstance(ref, sanitizeInstances(stored.instances), {
    title,
    takenIds: [...registered.map((d) => d.id), ...stored.panels.map((p) => p.id)],
    random,
  });
  if (!instance) return undefined;
  const definition = instanceDefinition(instance, customWidgets);
  if (!definition) return undefined;
  const y = nextPanelY(resolvePanels(definitions, stored).map((p) => p.layout));
  const entry: PanelLayout = { ...defaultPanelEntry(definition), x: 0, y };
  savePageLayout(addInstanceToLayout(stored, instance, entry));
  return instance;
}

/**
 * Takes the instance `instanceId` off `pageId` (its layout entry too) and saves the page layout.
 * Returns false when the page has no such instance (nothing is saved then).
 * Inside a LayoutBuilder use `usePanelInstanceCommands()` instead, for undo and re-render.
 */
export function removeInstance(pageId: string, instanceId: string): boolean {
  const stored = loadPageLayout(pageId, getPanelsForPage(pageId));
  const next = removeInstanceFromLayout(stored, instanceId);
  if (next === stored) return false;
  savePageLayout(next);
  return true;
}
