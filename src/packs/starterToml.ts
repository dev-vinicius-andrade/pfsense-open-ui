import { stringify } from 'smol-toml';
import { toTomlSafe } from './packExport';
import type { StarterDefinition, StarterPack } from './starters/types';

/**
 * Serialises a starter's pack as a TOML layout pack (same library and null handling as
 * `exportPack`), so `parsePack(starterToToml(def))` gives back the validated pack.
 * Only the pack is written; the gallery metadata (tagline, highlights, ...) stays in code.
 */
export function starterToToml(def: StarterDefinition): string {
  const { pack, customPages, widgets, customShapes, scenes, layouts, theme, preferences, views } = def.pack;
  const ordered: StarterPack = { pack, layouts };
  if (customPages && customPages.length > 0) ordered.customPages = customPages;
  if (widgets && widgets.length > 0) ordered.widgets = widgets;
  if (customShapes && customShapes.length > 0) ordered.customShapes = customShapes;
  if (scenes && scenes.length > 0) ordered.scenes = scenes;
  if (theme) ordered.theme = theme;
  if (preferences && Object.keys(preferences).length > 0) ordered.preferences = preferences;
  if (views && Object.keys(views).length > 0) ordered.views = views;

  const name = def.name.replace(/[\r\n]+/g, ' ');
  const header = `# ${name} starter for pfsense-open-ui — apply it in UI Preferences > Starters, or import this file in UI Preferences > Layout Packs\n\n`;
  return header + stringify(toTomlSafe(ordered) as Record<string, unknown>);
}
