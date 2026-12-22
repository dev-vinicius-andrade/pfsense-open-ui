import {
  MAX_CUSTOM_SHAPES,
  MAX_SHAPES_PER_PACK,
  MAX_SHAPE_NAME_LENGTH,
  customShapeRef,
  type CustomPanelShape,
  type PanelShape,
} from '@/config/panelShapeSchema';
import type { AppConfig } from '@/config/schema';

/**
 * Adds shapes by id: a shape with the same id is updated, others are kept. Past the limit the extra
 * new ones are left out, because a config over the limit would not load again.
 */
export function mergeCustomShapes(
  existing: readonly CustomPanelShape[] | undefined,
  incoming: readonly CustomPanelShape[],
): CustomPanelShape[] {
  const byId = new Map((existing ?? []).map((s) => [s.id, s]));
  for (const shape of incoming) {
    if (byId.has(shape.id) || byId.size < MAX_CUSTOM_SHAPES) byId.set(shape.id, shape);
  }
  return [...byId.values()];
}

export const withCustomShape = (config: AppConfig, shape: CustomPanelShape): AppConfig => ({
  ...config,
  customShapes: mergeCustomShapes(config.customShapes, [shape]),
});

export function withoutCustomShape(config: AppConfig, id: string, adminShape: PanelShape | undefined): AppConfig {
  const ref = customShapeRef(id);
  const inUse = config.layout.panelShape === ref;
  return {
    ...config,
    customShapes: (config.customShapes ?? []).filter((s) => s.id !== id),
    ...(inUse ? { layout: { ...config.layout, panelShape: adminShape === ref ? undefined : adminShape } } : {}),
  };
}

/** The shapes to put in a pack, the one in use first so it always fits. */
export function shapesForPack(shapes: readonly CustomPanelShape[], inUse: PanelShape | undefined): CustomPanelShape[] {
  const isInUse = (s: CustomPanelShape) => customShapeRef(s.id) === inUse;
  return [...shapes.filter(isInUse), ...shapes.filter((s) => !isInUse(s))].slice(0, MAX_SHAPES_PER_PACK);
}

/** A free id made from the name. */
export function newShapeId(name: string, existing: readonly CustomPanelShape[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/, '') || 'shape';
  const taken = new Set(existing.map((s) => s.id));
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** "Gem copy", then "Gem copy 2", kept inside the name limit. */
export function copyName(name: string, existing: readonly CustomPanelShape[]): string {
  const taken = new Set(existing.map((s) => s.name.toLowerCase()));
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? ' copy' : ` copy ${n}`;
    const candidate = name.slice(0, MAX_SHAPE_NAME_LENGTH - suffix.length).trimEnd() + suffix;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}
