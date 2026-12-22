import { describe, expect, it } from 'vitest';
import {
  builtInPanelShapeSchema,
  customPanelShapeSchema,
  shapeCornerStyleSchema,
  shapeEdgeStyleSchema,
  type CustomPanelShape,
  type ShapeSpec,
} from '@/config/panelShapeSchema';
import { BUILT_IN_SHAPES, PANEL_SHAPE_OPTIONS, panelShapeStyle, resolvePanelShape, shapeBodySx } from '../panelShape';
import { HEADER_HEIGHT_PX, HEADER_PADDING_PX, NO_INSETS, TITLE_TOP_PX, shapeClipPath, shapeInsets, shapeOutlineAt } from '../shapeGeometry';

type Pt = [number, number];
const EPS = 0.01;

function isInside([x, y]: Pt, polygon: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The first point of the rectangle's outline that the shape cuts away, if any. */
function clippedPoint(rect: { x0: number; y0: number; x1: number; y1: number }, polygon: Pt[]): Pt | null {
  const { x0, y0, x1, y1 } = { x0: rect.x0 + EPS, y0: rect.y0 + EPS, x1: rect.x1 - EPS, y1: rect.y1 - EPS };
  if (x1 <= x0 || y1 <= y0) return null; // no room at this size: nothing is drawn, so nothing is cut
  const at = (t: number, a: number, b: number) => a + (b - a) * t;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const points: Pt[] = [[at(t, x0, x1), y0], [at(t, x0, x1), y1], [x0, at(t, y0, y1)], [x1, at(t, y0, y1)]];
    const cut = points.find((p) => !isInside(p, polygon));
    if (cut) return cut;
  }
  return null;
}

function titleBox(spec: ShapeSpec, w: number) {
  const i = shapeInsets(spec);
  return {
    x0: HEADER_PADDING_PX + i.headerInset,
    x1: w - HEADER_PADDING_PX - i.headerInsetRight,
    y0: i.topInset + TITLE_TOP_PX,
    y1: i.topInset + HEADER_HEIGHT_PX - TITLE_TOP_PX,
  };
}

/** The scroll area of a panel whose own padding is 0, the hardest case. */
function bodyBox(spec: ShapeSpec, w: number, h: number) {
  const i = shapeInsets(spec);
  return { x0: i.bodyLeft, x1: w - i.bodyRight, y0: i.topInset + HEADER_HEIGHT_PX, y1: h - i.bodyBottom };
}

const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** True when two parts of the outline cross, which would punch a hole in the panel. */
function crossesItself(polygon: Pt[]): boolean {
  for (let i = 0; i < polygon.length; i++) {
    const [a, b] = [polygon[i], polygon[(i + 1) % polygon.length]];
    for (let j = i + 2; j < polygon.length; j++) {
      const [c, d] = [polygon[j], polygon[(j + 1) % polygon.length]];
      if (cross(a, b, c) * cross(a, b, d) < -EPS && cross(c, d, a) * cross(c, d, b) < -EPS) return true;
    }
  }
  return false;
}

/** Repeatable pseudo-random shapes (mulberry32), covering every corner and edge style together. */
function randomShapes(count: number): CustomPanelShape[] {
  let seed = 7;
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)];
  const corner = () => ({ style: pick(shapeCornerStyleSchema.options), size: next() * 40 });
  const edge = () => ({ style: pick(shapeEdgeStyleSchema.options), depth: next() * 30, width: next() * 450, count: 1 + next() * 13 });
  return Array.from({ length: count }, (_, i) =>
    customPanelShapeSchema.parse({
      id: `random-${i}`,
      name: `Random ${i}`,
      corners: { topLeft: corner(), topRight: corner(), bottomRight: corner(), bottomLeft: corner() },
      edges: { top: edge(), right: edge(), bottom: edge(), left: edge() },
    }),
  );
}

const SIZES: Pt[] = [[1400, 900], [480, 320], [300, 150], [180, 110]];
const BUILT_INS = Object.entries(BUILT_IN_SHAPES) as [string, ShapeSpec][];

describe('built-in shapes', () => {
  it('offers every shape the schema accepts, each once', () => {
    const values = PANEL_SHAPE_OPTIONS.map((o) => o.value);
    expect(new Set(values).size).toBe(values.length);
    expect([...values].sort()).toEqual([...builtInPanelShapeSchema.options].sort());
  });

  it('are valid shapes under the limits a user has', () => {
    for (const [name, spec] of BUILT_INS) {
      const parsed = customPanelShapeSchema.parse({ id: name, name, ...spec });
      expect({ corners: parsed.corners, edges: parsed.edges }, name).toEqual({ corners: spec.corners, edges: spec.edges });
    }
  });

  it('keeps the plain rectangle for rounded and for no value', () => {
    expect(panelShapeStyle(undefined)).toEqual({ clipped: false, ...NO_INSETS });
    expect(panelShapeStyle('rounded')).toEqual({ clipped: false, ...NO_INSETS });
  });

  it('draws round-only shapes with corner radii, so they keep their border', () => {
    for (const shape of ['elbow', 'leaf', 'pill'] as const) {
      const style = panelShapeStyle(shape);
      expect(style.clipped, shape).toBe(false);
      expect(style.clipPath, shape).toBeUndefined();
    }
    expect(panelShapeStyle('elbow').borderRadius).toBe('30px 6px 6px 6px');
  });

  it('clips the others and squares their corners', () => {
    for (const shape of ['chamfer', 'ticket', 'wave', 'castle'] as const) {
      const style = panelShapeStyle(shape);
      expect(style.clipped, shape).toBe(true);
      expect(style.clipPath, shape).toMatch(/^polygon\(/);
      expect(style.borderRadius, shape).toBe('0');
    }
  });

  it('scales the outline with the unit', () => {
    expect(panelShapeStyle('tab', 0.5).clipPath).toContain('15px');
  });
});

// Hundreds of shapes at several sizes: slow when the whole suite runs in parallel.
describe('panel text and shapes', { timeout: 30_000 }, () => {
  const shapes = [...BUILT_INS, ...randomShapes(300).map((s): [string, ShapeSpec] => [JSON.stringify(s), s])];

  it('never cuts the title, at any size', () => {
    for (const [name, spec] of shapes)
      for (const [w, h] of SIZES) expect(clippedPoint(titleBox(spec, w), shapeOutlineAt(spec, w, h)), `${name} ${w}x${h}`).toBeNull();
  });

  it('never cuts the body, even with no panel padding', () => {
    for (const [name, spec] of shapes)
      for (const [w, h] of SIZES) expect(clippedPoint(bodyBox(spec, w, h), shapeOutlineAt(spec, w, h)), `${name} ${w}x${h}`).toBeNull();
  });

  it('would notice a missing inset', () => {
    const spec = BUILT_IN_SHAPES.octagon;
    expect(clippedPoint({ ...bodyBox(spec, 300, 200), y1: 200 }, shapeOutlineAt(spec, 300, 200))).not.toBeNull();
  });

  it('never folds the outline over itself, down to the smallest panel', () => {
    for (const [name, spec] of shapes)
      for (const [w, h] of [...SIZES, [100, 60] as Pt]) expect(crossesItself(shapeOutlineAt(spec, w, h)), `${name} ${w}x${h}`).toBe(false);
  });

  it('uses up the panel padding before it adds space', () => {
    const chamfer = panelShapeStyle('chamfer');
    expect(chamfer.bodyBottom).toBe(14);
    expect(shapeBodySx(chamfer, 8)).toEqual({ p: '8px', ml: '14px', pl: '0px', mb: '14px', pb: '0px' });
    expect(shapeBodySx(chamfer, 24)).toEqual({ p: '24px', ml: '14px', pl: '10px', mb: '14px', pb: '10px' });
    expect(shapeBodySx(panelShapeStyle('rounded'), 8)).toEqual({ p: '8px' });
  });
});

describe('custom shapes', () => {
  const gem = customPanelShapeSchema.parse({ id: 'gem', name: 'Gem', corners: { topLeft: { style: 'cut', size: 20 } } });

  it('resolves custom:<id>, and draws rounded when it does not exist', () => {
    expect(resolvePanelShape('custom:gem', [gem])).toBe(gem);
    expect(panelShapeStyle('custom:gem', 1, [gem]).clipPath).toContain('20px');
    expect(panelShapeStyle('custom:gone', 1, [gem])).toEqual(panelShapeStyle('rounded'));
    expect(panelShapeStyle('custom:gem')).toEqual(panelShapeStyle('rounded'));
  });

  it('does not mix up a custom id with a built-in name', () => {
    expect(resolvePanelShape('custom:hex', [])).toBeUndefined();
    expect(resolvePanelShape('hex', [{ ...gem, id: 'hex' }])).toBe(BUILT_IN_SHAPES.hex);
  });

  it('writes only numbers and CSS math', () => {
    for (const shape of randomShapes(100)) {
      expect(shapeClipPath(shape)).toMatch(/^polygon\((?:calc|min|max|px|[\d.%\s,()*+-])+\)$/);
      expect(shapeClipPath(shape)).not.toMatch(/NaN|Infinity/);
    }
  });
});
