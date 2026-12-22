import { DEFAULT_PANEL_GAP } from './canvasConstants';
import { splitPanelRef } from './core/resolvePanelRef';
import type { PageLayout, PanelInstance, PanelLayout } from './types';

/**
 * Pure helpers for panel instances: extra panels a user places on a page, stored in the page's
 * layout (`PageLayout.instances`) so undo, Cancel, Views and packs carry them with no extra storage.
 *
 * An instance renders either a built-in panel (`<sourcePageId>:<panelId>`, resolved through the
 * panel catalog) or a custom widget (`widget:<customWidgetId>`).
 */

export type { PanelInstance } from './types';

/** Every instance id starts with this; no registered panel id does. */
export const INSTANCE_ID_PREFIX = 'inst-';
export const WIDGET_REF_PREFIX = 'widget:';

const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const ID_LENGTH = 8;
const MAX_ID_ATTEMPTS = 100;
const MAX_REF_LENGTH = 256;
const MAX_TITLE_LENGTH = 80;

export type ParsedInstanceRef =
  | { kind: 'widget'; widgetId: string }
  | { kind: 'panel'; sourcePageId: string; panelId: string };

export function isInstanceId(id: string): boolean {
  return id.startsWith(INSTANCE_ID_PREFIX) && id.length > INSTANCE_ID_PREFIX.length;
}

export function widgetRef(widgetId: string): string {
  return `${WIDGET_REF_PREFIX}${widgetId}`;
}

/** What a ref points at, or undefined when it is malformed. */
export function parseInstanceRef(ref: string): ParsedInstanceRef | undefined {
  if (typeof ref !== 'string' || ref.length === 0 || ref.length > MAX_REF_LENGTH) return undefined;
  if (ref.startsWith(WIDGET_REF_PREFIX)) {
    const widgetId = ref.slice(WIDGET_REF_PREFIX.length);
    return widgetId ? { kind: 'widget', widgetId } : undefined;
  }
  const parts = splitPanelRef(ref);
  return parts ? { kind: 'panel', ...parts } : undefined;
}

/** A fresh `inst-xxxxxxxx` id not in `taken`. `random` returns [0, 1), injectable for tests. */
export function createInstanceId(taken: Iterable<string>, random: () => number = Math.random): string {
  const used = new Set(taken);
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt++) {
    let suffix = '';
    for (let i = 0; i < ID_LENGTH; i++) {
      suffix += ID_ALPHABET[Math.floor(random() * ID_ALPHABET.length) % ID_ALPHABET.length];
    }
    const id = `${INSTANCE_ID_PREFIX}${suffix}`;
    if (!used.has(id)) return id;
  }
  // Only reachable with a broken random source; a counter still guarantees uniqueness.
  for (let n = 1; ; n++) {
    const id = `${INSTANCE_ID_PREFIX}${n}`;
    if (!used.has(id)) return id;
  }
}

function cleanTitle(title: unknown): string | undefined {
  if (typeof title !== 'string') return undefined;
  const trimmed = title.trim().slice(0, MAX_TITLE_LENGTH);
  return trimmed || undefined;
}

export interface CreateInstanceOptions {
  title?: string;
  /** Other ids on the page (e.g. registered panel ids) the new id must not take. */
  takenIds?: Iterable<string>;
  random?: () => number;
}

/** A new instance for `ref`, with an id unique among `existing` and `takenIds`. Undefined for a malformed ref. */
export function createInstance(
  ref: string,
  existing: ReadonlyArray<PanelInstance>,
  { title, takenIds = [], random }: CreateInstanceOptions = {},
): PanelInstance | undefined {
  if (!parseInstanceRef(ref)) return undefined;
  const id = createInstanceId([...existing.map((i) => i.id), ...takenIds], random);
  const cleaned = cleanTitle(title);
  return cleaned ? { id, ref, title: cleaned } : { id, ref };
}

/** `instances` without the one with `id`. */
export function withoutInstance(instances: ReadonlyArray<PanelInstance>, id: string): PanelInstance[] {
  return instances.filter((instance) => instance.id !== id);
}

/**
 * Stored instances that can be used: objects with an instance id and a well-formed ref, first
 * occurrence of each id. Anything else (corrupt storage, a hand-edited pack) is dropped, never thrown.
 */
export function sanitizeInstances(value: unknown): PanelInstance[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: PanelInstance[] = [];
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, ref, title } = entry as Record<string, unknown>;
    if (typeof id !== 'string' || !isInstanceId(id) || seen.has(id)) continue;
    if (typeof ref !== 'string' || !parseInstanceRef(ref)) continue;
    seen.add(id);
    const cleaned = cleanTitle(title);
    result.push(cleaned ? { id, ref, title: cleaned } : { id, ref });
  }
  return result;
}

/** Top edge for a panel placed below every visible panel (0 on an empty page). */
export function nextPanelY(panels: ReadonlyArray<PanelLayout>, gap: number = DEFAULT_PANEL_GAP): number {
  let bottom = 0;
  for (const panel of panels) {
    if (!panel.visible) continue;
    bottom = Math.max(bottom, panel.y + panel.height);
  }
  return bottom > 0 ? bottom + gap : 0;
}

/** `layout` with `instance` added and its layout `entry` (keyed by the instance id) stored. */
export function addInstanceToLayout(layout: PageLayout, instance: PanelInstance, entry: PanelLayout): PageLayout {
  return {
    ...layout,
    instances: [...withoutInstance(sanitizeInstances(layout.instances), instance.id), instance],
    panels: [...layout.panels.filter((p) => p.id !== instance.id), { ...entry, id: instance.id }],
  };
}

/** `layout` without the instance `id` and its layout entry. Returns `layout` itself when there is no such instance. */
export function removeInstanceFromLayout(layout: PageLayout, id: string): PageLayout {
  const instances = sanitizeInstances(layout.instances);
  if (!instances.some((instance) => instance.id === id)) return layout;
  const remaining = withoutInstance(instances, id);
  const next: PageLayout = { ...layout, panels: layout.panels.filter((p) => p.id !== id) };
  if (remaining.length > 0) next.instances = remaining;
  else delete next.instances;
  return next;
}
