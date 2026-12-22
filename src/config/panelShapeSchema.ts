import { z } from 'zod';

/**
 * Panel shapes as data. A shape says what each corner and each edge looks like, in px; the app alone
 * turns that into CSS (src/layout/shapeGeometry.ts). No CSS, SVG or path text is ever read from a
 * shape, so one that comes in a shared pack cannot carry any.
 */

/** Longest corner cut: it must stay above the 36px panel header's bottom edge. */
export const MAX_CORNER_SIZE = 30;
export const MIN_EDGE_DEPTH = 2;
export const MAX_EDGE_DEPTH = 24;
export const MIN_EDGE_WIDTH = 8;
export const MAX_EDGE_WIDTH = 400;
export const MAX_EDGE_COUNT = 12;
export const MAX_SHAPE_NAME_LENGTH = 40;
/** Shapes a config may hold, and how many one pack may bring. */
export const MAX_CUSTOM_SHAPES = 50;
export const MAX_SHAPES_PER_PACK = 10;

/** A whole number inside the bounds; a value outside them is pulled to the nearest bound, not refused. */
const clamped = (min: number, max: number) => z.number().transform((n) => Math.min(max, Math.max(min, Math.round(n))));

export const shapeCornerStyleSchema = z.enum(['square', 'round', 'cut', 'scoop', 'step']);
export type ShapeCornerStyle = z.infer<typeof shapeCornerStyleSchema>;

export const shapeEdgeStyleSchema = z.enum(['straight', 'notch', 'bite', 'bump', 'wave', 'point', 'lean']);
export type ShapeEdgeStyle = z.infer<typeof shapeEdgeStyleSchema>;

const shapeCornerSchema = z.object({
  style: shapeCornerStyleSchema,
  size: clamped(0, MAX_CORNER_SIZE).default(16),
});
export type ShapeCorner = z.infer<typeof shapeCornerSchema>;

const shapeEdgeSchema = z.object({
  style: shapeEdgeStyleSchema,
  /** How far the edge moves in or out. */
  depth: clamped(MIN_EDGE_DEPTH, MAX_EDGE_DEPTH).default(10),
  /** Length of one notch, bite or bump along the edge; shortened on a panel too small for it. */
  width: clamped(MIN_EDGE_WIDTH, MAX_EDGE_WIDTH).default(48),
  /** How many notches, bites, bumps or waves, evenly spread. */
  count: clamped(1, MAX_EDGE_COUNT).default(1),
});
export type ShapeEdge = z.infer<typeof shapeEdgeSchema>;

const SHAPE_ID = '[a-z0-9][a-z0-9_-]{0,47}';

export const customPanelShapeSchema = z.object({
  id: z.string().regex(new RegExp(`^${SHAPE_ID}$`)),
  name: z.string().trim().min(1).max(MAX_SHAPE_NAME_LENGTH),
  /** A corner left out is square. */
  corners: z
    .object({
      topLeft: shapeCornerSchema.optional(),
      topRight: shapeCornerSchema.optional(),
      bottomRight: shapeCornerSchema.optional(),
      bottomLeft: shapeCornerSchema.optional(),
    })
    .optional(),
  /** An edge left out is straight. */
  edges: z
    .object({
      top: shapeEdgeSchema.optional(),
      right: shapeEdgeSchema.optional(),
      bottom: shapeEdgeSchema.optional(),
      left: shapeEdgeSchema.optional(),
    })
    .optional(),
});
export type CustomPanelShape = z.infer<typeof customPanelShapeSchema>;
/** What a shape looks like, without its id and name. */
export type ShapeSpec = Pick<CustomPanelShape, 'corners' | 'edges'>;

export const builtInPanelShapeSchema = z.enum([
  'rounded', 'chamfer', 'hex', 'tab', 'slant', 'elbow', 'leaf', 'arrow', 'ticket', 'scoop', 'canopy', 'steps',
  'octagon', 'bevel', 'shield', 'notch', 'bracket', 'wave', 'pill', 'stamp', 'castle',
]);
export type BuiltInPanelShape = z.infer<typeof builtInPanelShapeSchema>;

/** `custom:<id>` points at an entry of `customShapes`; the prefix keeps it apart from built-in names. */
export type CustomPanelShapeRef = `custom:${string}`;
const customPanelShapeRefSchema = z
  .string()
  .regex(new RegExp(`^custom:${SHAPE_ID}$`))
  .transform((v) => v as CustomPanelShapeRef);

/** Outline of every panel card: a built-in name or `custom:<id>`. An id with no shape draws as rounded. */
export const panelShapeSchema = z.union([builtInPanelShapeSchema, customPanelShapeRefSchema]);
export type PanelShape = z.infer<typeof panelShapeSchema>;

export const customPanelShapesSchema = z.array(customPanelShapeSchema).max(MAX_CUSTOM_SHAPES);

export const customShapeRef = (id: string): CustomPanelShapeRef => `custom:${id}`;
