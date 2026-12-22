import { seeded, svgUrl } from './tiles';

/**
 * Repeating SVG tiles, drawn from numbers and colours only. The built-in scenes and the user-defined ones
 * (src/scenes/custom) share them. Every tile joins up with itself at its left and right edges; the ones
 * that fill an area join at the top and bottom too, so a layer can slide by one tile and start over.
 */
export interface Tile {
  image: string;
  width: number;
  height: number;
}

function tile(width: number, height: number, body: string, attrs = ''): Tile {
  return {
    image: svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}' ${attrs}>${body}</svg>`),
    width,
    height,
  };
}

const n = (value: number) => +value.toFixed(1);

/** Draws `body` once per neighbouring tile, so shapes that cross an edge come back in on the other side. */
const wrapped = (width: number, height: number, body: string) =>
  `<g id='t'>${body}</g>` +
  [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]
    .map(([x, y]) => `<use href='#t' x='${x * width}' y='${y * height}'/>`)
    .join('');

export function gridTile(color: string, cell = 48, line = 1): Tile {
  const at = line / 2;
  return tile(cell, cell, `<path d='M0 ${at}H${cell}M${at} 0V${cell}' stroke='${color}' stroke-width='${line}' fill='none'/>`);
}

export function dotsTile(color: string): Tile {
  return tile(28, 28, `<circle cx='14' cy='14' r='1.5' fill='${color}'/>`);
}

export function diagonalTile(color: string): Tile {
  return tile(24, 24, `<path d='M-6 6L6 -6M0 24L24 0M18 30L30 18' stroke='${color}' stroke-width='1.2' fill='none'/>`);
}

export function wavesTile(color: string): Tile {
  const row = (y: number) => `M0 ${y}C20 ${y - 14} 40 ${y - 14} 60 ${y}S100 ${y + 14} 120 ${y}`;
  return tile(120, 48, `<path d='${row(12)}${row(36)}' stroke='${color}' stroke-width='1.4' fill='none'/>`);
}

export function diamondsTile(color: string): Tile {
  return tile(48, 72, `<path d='M24 0L48 36L24 72L0 36Z' fill='${color}'/>`);
}

const DIRECTIONS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export type CircuitPart = 'traces' | 'litA' | 'litB' | 'all';

/** Cells of the grid floor. The lines are wide because the perspective thins them out. */
export const floorTile = (color: string): Tile => gridTile(color, 90, 2.5);

/**
 * Circuit board traces: random walks on a grid that run straight, bend by 45 degrees, never touch and end
 * in a round pad. One trace in four can light up; `part` picks the plain traces, one of two lit sets, or all of them.
 */
export function circuitTile(part: CircuitPart, trace: string, pad: string): Tile {
  const cells = 30;
  const size = 24;
  const next = seeded(4242);
  const taken = new Set<number>();
  const at = (x: number, y: number) => (((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells);
  let paths = '';
  let pads = '';
  let index = 0;
  for (let attempt = 0; attempt < 250; attempt++) {
    let x = Math.floor(next() * cells);
    let y = Math.floor(next() * cells);
    let direction = Math.floor(next() * 4) * 2;
    if (taken.has(at(x, y))) continue;
    const points = [[x, y]];
    const length = 5 + Math.floor(next() * 11);
    taken.add(at(x, y));
    for (let step = 0; step < length; step++) {
      if (step > 1 && next() < 0.26) direction = (direction + (next() < 0.5 ? 1 : 7)) % 8;
      const [dx, dy] = DIRECTIONS[direction];
      if (taken.has(at(x + dx, y + dy))) break;
      x += dx;
      y += dy;
      taken.add(at(x, y));
      points.push([x, y]);
    }
    if (points.length < 4) continue;
    const kind: CircuitPart = index % 4 === 1 ? 'litA' : index % 4 === 3 ? 'litB' : 'traces';
    index++;
    if (part !== 'all' && kind !== part) continue;
    paths += `M${points.map(([px, py]) => `${px * size + 12} ${py * size + 12}`).join('L')}`;
    for (const [px, py] of [points[0], points[points.length - 1]]) {
      pads += `<circle cx='${px * size + 12}' cy='${py * size + 12}' r='3.4'/>`;
    }
  }
  const side = cells * size;
  return tile(
    side,
    side,
    wrapped(
      side,
      side,
      `<path d='${paths}' stroke='${trace}' stroke-width='1.6' stroke-linejoin='round' fill='none'/><g fill='none' stroke='${pad}' stroke-width='1.8'>${pads}</g>`,
    ),
  );
}

export interface SkylineOptions {
  seed: number;
  width: number;
  height: number;
  /** Shortest and tallest roof, as a share of the tile height. */
  roofs: [number, number];
  /** Narrowest and widest building, px. */
  widths: [number, number];
}

interface Building {
  x: number;
  y: number;
  width: number;
  roof: number;
}

function buildings({ seed, width, height, roofs, widths }: SkylineOptions): Building[] {
  const next = seeded(seed);
  const list: Building[] = [];
  let x = 0;
  while (x < width) {
    let w = Math.round(widths[0] + next() * (widths[1] - widths[0]));
    // The last building fills the rest, so the tile ends flush.
    if (width - x - w < widths[0]) w = width - x;
    const share = roofs[0] + next() ** 1.4 * (roofs[1] - roofs[0]);
    list.push({ x, y: Math.round(height * (1 - share)), width: w, roof: Math.floor(next() * 5) });
    x += w;
  }
  return list;
}

/** A row of tower blocks standing on the bottom edge: flat, stepped, slanted and masted roofs. */
export function skylineTile(options: SkylineOptions, fill: string): Tile {
  const { height } = options;
  let d = `M0 ${height}`;
  let masts = '';
  for (const { x, y, width: w, roof } of buildings(options)) {
    if (roof === 1) d += `V${y + 10}H${x + 8}V${y}H${x + w - 8}V${y + 10}H${x + w}`;
    else if (roof === 2) d += `V${y + 14}L${x + w} ${y}`;
    else d += `V${y}H${x + w}`;
    if (roof === 3) masts += `<rect x='${Math.round(x + w / 2)}' y='${y - 22}' width='2' height='22'/>`;
  }
  return tile(options.width, height, `<g fill='${fill}'><path d='${d}V${height}Z'/>${masts}</g>`);
}

/** The lit windows of the same row. `phase` 0 or 1 picks half of them, so the halves can glow in turn. */
export function skylineWindowsTile(options: SkylineOptions, color: string, phase: 0 | 1): Tile {
  const next = seeded(options.seed + 1000);
  let d = '';
  for (const { x, y, width: w } of buildings(options)) {
    const columns = Math.floor((w - 12) / 9);
    const left = x + (w - columns * 9 + 4) / 2;
    for (let row = 0; y + 20 + row * 13 < options.height; row++) {
      for (let column = 0; column < columns; column++) {
        const lit = next() < 0.2;
        const half = next() < 0.5 ? 0 : 1;
        if (lit && half === phase) d += `M${n(left + column * 9)} ${y + 20 + row * 13}h4v6h-4z`;
      }
    }
  }
  return tile(options.width, options.height, `<path d='${d}' fill='${color}'/>`);
}

/** Rolling hills standing on the bottom edge: a sum of waves that fit the tile a whole number of times. */
export function hillsTile(fill: string, { width = 1200, height = 220, phase = 0 } = {}): Tile {
  const top = (x: number) => {
    const t = (x / width) * Math.PI * 2;
    return height * (0.5 - 0.22 * Math.sin(t + phase) - 0.14 * Math.sin(2 * t + 1.3 + phase * 2) - 0.07 * Math.sin(5 * t + 0.4));
  };
  let d = `M0 ${height}`;
  for (let x = 0; x <= width; x += 24) d += `L${x} ${n(top(x))}`;
  return tile(width, height, `<path d='${d}V${height}Z' fill='${fill}'/>`);
}

/** Vertical rain streaks, fading in from the top of each drop. */
export function rainTile(color: string, { seed = 5, count = 20, size = 1, width = 240, height = 480 } = {}): Tile {
  const next = seeded(seed);
  let drops = '';
  for (let i = 0; i < count; i++) {
    const length = (26 + next() * 44) * size;
    const x = 2 + next() * (width - 4);
    // Whole drops only: none crosses the tile edge, where it would be cut.
    const y = next() * (height - length);
    drops += `<rect x='${n(x)}' y='${n(y)}' width='${n(1.1 * size)}' height='${n(length)}' rx='${n(0.5 * size)}'/>`;
  }
  return tile(
    width,
    height,
    `<linearGradient id='d' x2='0' y2='1'><stop stop-color='${color}' stop-opacity='0'/><stop offset='1' stop-color='${color}'/></linearGradient><g fill='url(#d)'>${drops}</g>`,
  );
}

/** Soft round flakes or sparks of mixed size. */
export function flakesTile(color: string, { seed = 9, count = 20, size = 1, radius = [0.8, 2] as [number, number], side = 320 } = {}): Tile {
  const next = seeded(seed);
  let flakes = '';
  for (let i = 0; i < count; i++) {
    const r = (radius[0] + next() * (radius[1] - radius[0])) * size;
    const x = r + 1 + next() * (side - 2 * r - 2);
    const y = r + 1 + next() * (side - 2 * r - 2);
    flakes += `<circle cx='${n(x)}' cy='${n(y)}' r='${r.toFixed(2)}' fill-opacity='${(0.45 + next() * 0.55).toFixed(2)}'/>`;
  }
  return tile(side, side, `<g fill='${color}'>${flakes}</g>`);
}

/** A hanging curtain of light: narrow rays along a wavy hem, each fading out upwards. */
export function curtainTile(color: string, { seed = 3, width = 1440, height = 600 } = {}): Tile {
  const next = seeded(seed);
  const ray = 9;
  const phase = next() * 6;
  const ripple = Array.from({ length: 4 }, () => next() * 6);
  let rays = '';
  for (let x = 0; x < width; x += ray) {
    const t = (x / width) * Math.PI * 2;
    const hem = height * (0.72 + 0.14 * Math.sin(t + phase) + 0.06 * Math.sin(3 * t + ripple[0]));
    const length = height * (0.5 + 0.12 * Math.sin(2 * t + ripple[1]) + 0.08 * Math.sin(17 * t + ripple[2]));
    const bright = 0.5 + 0.28 * Math.sin(2 * t + ripple[3]) + 0.22 * Math.sin(23 * t + ripple[0]);
    rays += `<rect x='${x}' y='${n(hem - length)}' width='${ray + 0.5}' height='${n(length)}' fill-opacity='${Math.max(0, bright).toFixed(2)}'/>`;
  }
  return tile(
    width,
    height,
    `<linearGradient id='c' x2='0' y2='1'><stop stop-color='${color}' stop-opacity='0'/><stop offset='.82' stop-color='${color}'/><stop offset='1' stop-color='${color}' stop-opacity='0'/></linearGradient><g fill='url(#c)'>${rays}</g>`,
  );
}

/** A setting sun: a disc cut by gaps that widen towards the bottom. */
export function sunTile(color: string): Tile {
  let bands = `<rect width='200' height='84'/>`;
  for (let y = 86, gap = 3; y < 200; y += 12 + gap, gap += 1.4) bands += `<rect y='${n(y)}' width='200' height='12'/>`;
  return tile(200, 200, `<clipPath id='s'><circle cx='100' cy='100' r='99'/></clipPath><g clip-path='url(#s)' fill='${color}'>${bands}</g>`, "viewBox='0 0 200 200'");
}
