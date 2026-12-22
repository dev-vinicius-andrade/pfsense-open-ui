import type { BuiltInPanelShape, CustomPanelShape, PanelShape, ShapeSpec } from '@/config/panelShapeSchema';
import { NO_INSETS, isRadiusOnly, shapeBorderRadius, shapeClipPath, shapeInsets, type ShapeInsets } from './shapeGeometry';

export const PANEL_SHAPE_OPTIONS: { value: BuiltInPanelShape; label: string; hint: string }[] = [
  { value: 'rounded', label: 'Rounded', hint: 'Plain rectangle with the corner radius' },
  { value: 'pill', label: 'Pill', hint: 'Big round corners all around' },
  { value: 'elbow', label: 'Elbow', hint: 'One big round corner, top left' },
  { value: 'leaf', label: 'Leaf', hint: 'Big round corners on one diagonal, small on the other' },
  { value: 'tab', label: 'Tab', hint: 'One cut corner, top right' },
  { value: 'chamfer', label: 'Chamfer', hint: 'Two opposite corners cut at an angle' },
  { value: 'bevel', label: 'Bevel', hint: 'Both top corners cut, square at the bottom' },
  { value: 'hex', label: 'Hex', hint: 'All four corners cut, like a hex nut' },
  { value: 'octagon', label: 'Octagon', hint: 'All four corners cut deep, like a stop sign' },
  { value: 'steps', label: 'Steps', hint: 'Stepped, pixel-style corners' },
  { value: 'scoop', label: 'Scoop', hint: 'Inverted round corners, like a plaque' },
  { value: 'ticket', label: 'Ticket', hint: 'Round bites out of the left and right edges' },
  { value: 'stamp', label: 'Stamp', hint: 'Small round bites all around, like a postage stamp' },
  { value: 'notch', label: 'Notch', hint: 'An angled notch in the middle of the top edge' },
  { value: 'bracket', label: 'Bracket', hint: 'Sides set back between the corners, like square brackets' },
  { value: 'canopy', label: 'Canopy', hint: 'A raised, angled bump along the top edge' },
  { value: 'castle', label: 'Castle', hint: 'Battlements along the top edge' },
  { value: 'wave', label: 'Wave', hint: 'A rolling bottom edge' },
  { value: 'shield', label: 'Shield', hint: 'The bottom edge comes to a soft point' },
  { value: 'arrow', label: 'Arrow', hint: 'The right edge comes to a point' },
  { value: 'slant', label: 'Slant', hint: 'Leaning sides, like a parallelogram' },
];

const cut = (size: number) => ({ style: 'cut' as const, size });
const curve = (size: number) => ({ style: 'round' as const, size });
const scoop = (size: number) => ({ style: 'scoop' as const, size });
const step = (size: number) => ({ style: 'step' as const, size });
const all = <T>(corner: T) => ({ topLeft: corner, topRight: corner, bottomRight: corner, bottomLeft: corner });
const edge = <S extends string>(style: S, depth: number, width = 48, count = 1) => ({ style, depth, width, count });

/** The built-in shapes, in the same data form as a user's own. `rounded` is the plain card, so it has none. */
export const BUILT_IN_SHAPES: Record<Exclude<BuiltInPanelShape, 'rounded'>, ShapeSpec> = {
  chamfer: { corners: { topRight: cut(24), bottomLeft: cut(24) } },
  hex: { corners: all(cut(18)) },
  tab: { corners: { topRight: cut(30) } },
  slant: { edges: { left: edge('lean', 22), right: edge('lean', 22) } },
  elbow: { corners: { ...all(curve(6)), topLeft: curve(30) } },
  leaf: { corners: { topLeft: curve(28), topRight: curve(4), bottomRight: curve(28), bottomLeft: curve(4) } },
  arrow: { edges: { right: edge('point', 22) } },
  ticket: { corners: all(curve(6)), edges: { left: edge('bite', 14, 28), right: edge('bite', 14, 28) } },
  scoop: { corners: all(scoop(20)) },
  canopy: { edges: { top: edge('bump', 16, 128) } },
  steps: { corners: all(step(12)) },
  octagon: { corners: all(cut(30)) },
  bevel: { corners: { topLeft: cut(22), topRight: cut(22) } },
  shield: { corners: { bottomLeft: curve(24), bottomRight: curve(24) }, edges: { bottom: edge('point', 22) } },
  notch: { edges: { top: edge('notch', 12, 140) } },
  bracket: { edges: { left: edge('notch', 8, 400), right: edge('notch', 8, 400) } },
  wave: { edges: { bottom: edge('wave', 12, 48, 4) } },
  pill: { corners: all(curve(30)) },
  stamp: {
    edges: { top: edge('bite', 5, 10, 12), right: edge('bite', 5, 10, 6), bottom: edge('bite', 5, 10, 12), left: edge('bite', 5, 10, 6) },
  },
  castle: { edges: { top: edge('bump', 12, 90, 5) } },
};

export interface PanelShapeStyle extends ShapeInsets {
  /** Applied to the panel card; undefined keeps the normal rounded rectangle. */
  clipPath?: string;
  borderRadius?: string;
  /** True when the outline is cut away, so the wrapper adds a glow edge in its place. */
  clipped: boolean;
}

const PLAIN: PanelShapeStyle = { ...NO_INSETS, clipped: false };

/** The data behind a shape setting; undefined for the plain card and for a custom shape that no longer exists. */
export function resolvePanelShape(
  shape: PanelShape | undefined,
  customShapes: readonly CustomPanelShape[] = [],
): ShapeSpec | undefined {
  if (!shape || shape === 'rounded') return undefined;
  if (shape.startsWith('custom:')) return customShapes.find((s) => `custom:${s.id}` === shape);
  return BUILT_IN_SHAPES[shape as keyof typeof BUILT_IN_SHAPES];
}

/** Every panel on a page asks for the same shape, so its CSS is built once per shape and scale. */
const cache = new WeakMap<ShapeSpec, Map<number, PanelShapeStyle>>();

/**
 * The CSS for a shape's data. Sizes are px so a short panel and a tall one get the same corner;
 * `unit` scales the outline down for the small swatches in settings (the insets stay full size).
 */
export function shapeSpecStyle(spec: ShapeSpec | undefined, unit = 1): PanelShapeStyle {
  if (!spec) return PLAIN;
  let byUnit = cache.get(spec);
  if (!byUnit) cache.set(spec, (byUnit = new Map()));
  let style = byUnit.get(unit);
  if (!style) {
    style = isRadiusOnly(spec)
      ? { ...shapeInsets(spec), clipped: false, borderRadius: shapeBorderRadius(spec, unit) }
      : { ...shapeInsets(spec), clipped: true, borderRadius: '0', clipPath: shapeClipPath(spec, unit) };
    byUnit.set(unit, style);
  }
  return style;
}

export function panelShapeStyle(
  shape: PanelShape | undefined,
  unit = 1,
  customShapes?: readonly CustomPanelShape[],
): PanelShapeStyle {
  return shapeSpecStyle(resolvePanelShape(shape, customShapes), unit);
}

/** Card, header and body styles for a shape: shared by real panels and the previews in settings. */
export const shapeCardSx = (shape: PanelShapeStyle) => ({
  ...(shape.clipPath ? { clipPath: shape.clipPath } : {}),
  ...(shape.topInset ? { paddingTop: `${shape.topInset}px` } : {}),
});

/** The outer glow follows a clipped card, which has no border on its cut edges. */
export const SHAPE_GLOW = (color: string) => `drop-shadow(0 0 1px ${color})`;

/**
 * Body spacing for a panel with `padding` px of its own. The inset goes outside the scroll area, so
 * content that scrolls never slides under a cut corner, and it uses up the padding before adding space.
 */
export function shapeBodySx(shape: PanelShapeStyle, padding: number) {
  const rest = (inset: number) => `${Math.max(0, padding - inset)}px`;
  return {
    p: `${padding}px`,
    ...(shape.bodyLeft ? { ml: `${shape.bodyLeft}px`, pl: rest(shape.bodyLeft) } : {}),
    ...(shape.bodyRight ? { mr: `${shape.bodyRight}px`, pr: rest(shape.bodyRight) } : {}),
    ...(shape.bodyBottom ? { mb: `${shape.bodyBottom}px`, pb: rest(shape.bodyBottom) } : {}),
  };
}
