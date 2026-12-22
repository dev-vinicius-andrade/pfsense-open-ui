import type { ShapeCorner, ShapeEdge, ShapeSpec } from '@/config/panelShapeSchema';

/**
 * Turns a shape's data into a CSS polygon and the paddings that keep a panel's title and content
 * inside it. Every point is a `Len`: a distance along one side of the panel that can be written as
 * CSS and worked out for a given size, so the tests check the very outline the browser draws.
 */
interface Len {
  /** CSS math without the outer `calc()`. */
  expr: string;
  at: (size: number) => number;
  /** Set when the length is just `frac * 100% + px`, which adds up without nesting. */
  linear?: { frac: number; px: number };
}

const round = (n: number) => Math.round(n * 100) / 100;

function linear(frac: number, px: number): Len {
  const pct = round(frac * 100);
  const p = round(px);
  let expr: string;
  if (pct === 0) expr = `${p}px`;
  else if (p === 0) expr = `${pct}%`;
  else expr = `${pct}% ${p < 0 ? '-' : '+'} ${Math.abs(p)}px`;
  return { expr, at: (size) => frac * size + px, linear: { frac, px } };
}

const ZERO = linear(0, 0);
const isZero = (a: Len) => a.linear?.frac === 0 && a.linear.px === 0;

function scale(a: Len, k: number): Len {
  if (k === 0) return ZERO;
  if (a.linear) return linear(a.linear.frac * k, a.linear.px * k);
  if (k === 1) return a;
  return { expr: `${Math.round(k * 10000) / 10000} * (${a.expr})`, at: (size) => k * a.at(size) };
}

function add(a: Len, b: Len): Len {
  if (a.linear && b.linear) return linear(a.linear.frac + b.linear.frac, a.linear.px + b.linear.px);
  if (isZero(a)) return b;
  if (isZero(b)) return a;
  return { expr: `${a.expr} + ${b.expr}`, at: (size) => a.at(size) + b.at(size) };
}

const sub = (a: Len, b: Len): Len => add(a, scale(b, -1));

const pick = (name: 'min' | 'max', a: Len, b: Len): Len => ({
  expr: `${name}(${a.expr}, ${b.expr})`,
  at: (size) => Math[name](a.at(size), b.at(size)),
});

/** From the far side: `100% - a`. */
const fromEnd = (a: Len): Len => sub(linear(1, 0), a);

const css = (a: Len): string => (/^-?[\d.]+(px|%)$/.test(a.expr) ? a.expr.replace(/^0(px|%)$/, '0') : `calc(${a.expr})`);

type Point = [x: Len, y: Len];
type EdgeName = 'top' | 'right' | 'bottom' | 'left';

/** Styles whose parts stick out, so the rest of that edge (and its corners) moves in by the depth. */
const RAISED = new Set<ShapeEdge['style']>(['bump', 'wave', 'point']);

const isStraight = (edge: ShapeEdge | undefined): edge is undefined => !edge || edge.style === 'straight';
const cornerSize = (corner: ShapeCorner | undefined) => (!corner || corner.style === 'square' ? 0 : corner.size);

/** How far in an edge sits at its first and last corner, going clockwise. */
function edgeEnds(edge: ShapeEdge | undefined): { start: number; end: number } {
  if (isStraight(edge)) return { start: 0, end: 0 };
  if (RAISED.has(edge.style)) return { start: edge.depth, end: edge.depth };
  return { start: 0, end: edge.style === 'lean' ? edge.depth : 0 };
}

const ARC_STEPS = 8;

/**
 * Corner outline as fractions of its size, measured inwards from the corner itself, starting on the
 * vertical side and ending on the horizontal one.
 */
function cornerProfile(style: ShapeCorner['style']): [number, number][] {
  const arc = Array.from({ length: ARC_STEPS + 1 }, (_, i) => (i / ARC_STEPS) * (Math.PI / 2));
  switch (style) {
    case 'cut':
      return [[0, 1], [1, 0]];
    case 'step':
      return [[0, 1], [1, 1], [1, 0]];
    case 'round':
      return arc.map((a) => [1 - Math.cos(a), 1 - Math.sin(a)]);
    case 'scoop':
      return arc.map((a) => [Math.sin(a), Math.cos(a)]);
    default:
      return [[0, 0]];
  }
}

/** The parts of one edge between its corners as [along, inwards], left to right or top to bottom. */
function edgeFeature(edge: ShapeEdge | undefined, lo: Len, hi: Len, unit: number): [Len, Len][] {
  if (isStraight(edge) || edge.style === 'lean') return [];
  const segment = sub(hi, lo);
  const along = (t: number) => add(lo, scale(segment, t));
  const depth = (f: number) => linear(0, edge.depth * unit * f);
  if (edge.style === 'point') return [[along(0.5), ZERO]];

  if (edge.style === 'wave') {
    const steps = edge.count * 8;
    return Array.from({ length: steps - 1 }, (_, i) => {
      const t = (i + 1) / steps;
      return [along(t), depth((1 + Math.cos(2 * Math.PI * edge.count * t)) / 2)];
    });
  }

  const half = pick('min', linear(0, (edge.width * unit) / 2), scale(segment, 0.45 / edge.count));
  // Sloped sides, 1.5px along for each px in, but never more than half of the part.
  const flat = pick('max', sub(half, linear(0, 1.5 * edge.depth * unit)), scale(half, 0.5));
  const points: [Len, Len][] = [];
  for (let i = 0; i < edge.count; i++) {
    const center = along((i + 0.5) / edge.count);
    if (edge.style === 'bite') {
      for (let k = 0; k <= ARC_STEPS; k++) {
        const a = (k / ARC_STEPS) * Math.PI;
        points.push([sub(center, scale(half, round(Math.cos(a)))), depth(Math.sin(a))]);
      }
    } else {
      const [base, tip] = edge.style === 'notch' ? [depth(0), depth(1)] : [depth(1), depth(0)];
      points.push([sub(center, half), base], [sub(center, flat), tip], [add(center, flat), tip], [add(center, half), base]);
    }
  }
  return points;
}

/** The outline, clockwise from the top left corner. */
function outline(spec: ShapeSpec, unit: number): Point[] {
  const { corners = {}, edges = {} } = spec;
  const ends = {
    top: edgeEnds(edges.top),
    right: edgeEnds(edges.right),
    bottom: edgeEnds(edges.bottom),
    left: edgeEnds(edges.left),
  };
  const px = (n: number) => linear(0, n * unit);

  const depthOf = (edge: ShapeEdge | undefined) => (isStraight(edge) ? 0 : edge.depth);
  // Two corners never take more than what the edges leave of a side, however small the panel.
  const maxX = linear(0.5, (-(depthOf(edges.left) + depthOf(edges.right)) * unit) / 2);
  const maxY = linear(0.5, (-(depthOf(edges.top) + depthOf(edges.bottom)) * unit) / 2);

  /** One corner between its left or right edge (`side`) and top or bottom edge (`level`), as distances from both. */
  const corner = (def: ShapeCorner | undefined, side: ShapeEdge | undefined, dx: number, level: ShapeEdge | undefined, dy: number) => {
    const size = px(cornerSize(def));
    const sx = isZero(size) ? ZERO : pick('min', size, maxX);
    const sy = isZero(size) ? ZERO : pick('min', size, maxY);
    return {
      points: cornerProfile(isZero(size) ? 'square' : (def?.style ?? 'square')).map(
        ([a, b]): Point => [add(px(dx), scale(sx, a)), add(px(dy), scale(sy, b))],
      ),
      // Where the parts of the edges start: past the corner, and past anything the other edge cuts in.
      x: add(px(dx), add(sx, px(Math.max(0, depthOf(side) - dx - cornerSize(def))))),
      y: add(px(dy), add(sy, px(Math.max(0, depthOf(level) - dy - cornerSize(def))))),
    };
  };

  const tl = corner(corners.topLeft, edges.left, ends.left.end, edges.top, ends.top.start);
  const tr = corner(corners.topRight, edges.right, ends.right.start, edges.top, ends.top.end);
  const br = corner(corners.bottomRight, edges.right, ends.right.end, edges.bottom, ends.bottom.start);
  const bl = corner(corners.bottomLeft, edges.left, ends.left.start, edges.bottom, ends.bottom.end);

  const span = (edge: EdgeName, start: Len, end: Len) => edgeFeature(edges[edge], start, fromEnd(end), unit);
  const feature: Record<EdgeName, [Len, Len][]> = {
    top: span('top', tl.x, tr.x),
    right: span('right', tr.y, br.y),
    bottom: span('bottom', bl.x, br.x),
    left: span('left', tl.y, bl.y),
  };

  return [
    ...tl.points,
    ...feature.top.map(([along, inward]): Point => [along, inward]),
    ...tr.points.map(([x, y]): Point => [fromEnd(x), y]).reverse(),
    ...feature.right.map(([along, inward]): Point => [fromEnd(inward), along]),
    ...br.points.map(([x, y]): Point => [fromEnd(x), fromEnd(y)]),
    ...feature.bottom.map(([along, inward]): Point => [along, fromEnd(inward)]).reverse(),
    ...bl.points.map(([x, y]): Point => [x, fromEnd(y)]).reverse(),
    ...feature.left.map(([along, inward]): Point => [inward, along]).reverse(),
  ];
}

export function shapeClipPath(spec: ShapeSpec, unit = 1): string {
  return `polygon(${outline(spec, unit).map(([x, y]) => `${css(x)} ${css(y)}`).join(', ')})`;
}

/** The same outline worked out in px for a panel of one size. */
export function shapeOutlineAt(spec: ShapeSpec, width: number, height: number): [number, number][] {
  return outline(spec, 1).map(([x, y]) => [x.at(width), y.at(height)]);
}

/** True when plain corner radii draw the shape, so the card keeps its real border and shadow. */
export function isRadiusOnly({ corners = {}, edges = {} }: ShapeSpec): boolean {
  return (
    Object.values(corners).every((c) => !c || c.style === 'round' || cornerSize(c) === 0) &&
    Object.values(edges).every((e) => isStraight(e))
  );
}

export function shapeBorderRadius({ corners = {} }: ShapeSpec, unit = 1): string {
  return [corners.topLeft, corners.topRight, corners.bottomRight, corners.bottomLeft]
    .map((c) => `${round(cornerSize(c) * unit)}px`)
    .join(' ');
}

/** Paddings (px) that keep the panel's title and content off the parts of the card that are cut away. */
export interface ShapeInsets {
  /** Above the header, when the top edge moves in anywhere. */
  topInset: number;
  /** Extra header padding on each side, on top of its own `HEADER_PADDING_PX`. */
  headerInset: number;
  headerInsetRight: number;
  /** Space around the scrolling body. The panel's own padding counts towards it. */
  bodyLeft: number;
  bodyRight: number;
  bodyBottom: number;
}

export const NO_INSETS: ShapeInsets = {
  topInset: 0,
  headerInset: 0,
  headerInsetRight: 0,
  bodyLeft: 0,
  bodyRight: 0,
  bodyBottom: 0,
};

export const HEADER_HEIGHT_PX = 36;
export const HEADER_PADDING_PX = 12;
/** The title's text sits between these offsets of the header, also at the largest font scale. */
export const TITLE_TOP_PX = 4;
const TITLE_GAP_PX = 4;
const BODY_GAP_PX = 2;
/** A leaning edge has only started to move in by the end of the header, even on the shortest panel (60px). */
const LEAN_AT_HEADER = HEADER_HEIGHT_PX / 60;

/** Width cut away at `dy` px below the corner. */
function cornerReach(corner: ShapeCorner | undefined, dy: number): number {
  const s = cornerSize(corner);
  if (!corner || dy >= s) return 0;
  switch (corner.style) {
    case 'cut':
      return s - dy;
    case 'step':
      return s;
    case 'round':
      return s - Math.sqrt(s * s - (s - dy) ** 2);
    case 'scoop':
      return Math.sqrt(s * s - dy * dy);
    default:
      return 0;
  }
}

/** The offset from a bottom corner at which a rectangle's corner clears it. */
function cornerClearance(corner: ShapeCorner | undefined): { x: number; y: number } {
  const s = cornerSize(corner);
  switch (corner?.style) {
    case 'cut':
      return { x: s / 2, y: s / 2 };
    case 'round':
      return { x: s * (1 - Math.SQRT1_2), y: s * (1 - Math.SQRT1_2) };
    case 'scoop':
      return { x: s * Math.SQRT1_2, y: s * Math.SQRT1_2 };
    case 'step':
      return { x: 0, y: s };
    default:
      return { x: 0, y: 0 };
  }
}

/** Joins an edge's depth with its corner's: they add up when the corner moved in with the edge. */
function join(edge: ShapeEdge | undefined, corner: number, leanFraction = 1): number {
  if (isStraight(edge)) return corner;
  if (edge.style === 'lean') return edge.depth * leanFraction + corner;
  return RAISED.has(edge.style) ? edge.depth + corner : Math.max(edge.depth, corner);
}

export function shapeInsets({ corners = {}, edges = {} }: ShapeSpec): ShapeInsets {
  const topInset = isStraight(edges.top) ? 0 : edges.top.depth;
  // A notch or bite leaves the corners at the very top while the header moves below it.
  const titleTop = TITLE_TOP_PX + (edges.top?.style === 'notch' || edges.top?.style === 'bite' ? topInset : 0);
  const header = (needed: number) => (needed > 0 ? Math.max(0, Math.ceil(needed + TITLE_GAP_PX - HEADER_PADDING_PX)) : 0);
  const body = (needed: number) => (needed > 0 ? Math.ceil(needed) + BODY_GAP_PX : 0);

  const bl = cornerClearance(corners.bottomLeft);
  const br = cornerClearance(corners.bottomRight);
  return {
    topInset,
    headerInset: header(join(edges.left, cornerReach(corners.topLeft, titleTop))),
    headerInsetRight: header(join(edges.right, cornerReach(corners.topRight, titleTop), LEAN_AT_HEADER)),
    bodyLeft: body(join(edges.left, bl.x)),
    bodyRight: body(join(edges.right, br.x)),
    bodyBottom: body(join(edges.bottom, Math.max(bl.y, br.y))),
  };
}
