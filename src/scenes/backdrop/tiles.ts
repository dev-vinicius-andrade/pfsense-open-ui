import type { ScenePalette } from './scenePalette';

/** An inline SVG as a CSS `url()`: drawn by the browser, nothing fetched. */
export const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Deterministic pseudo-random numbers (mulberry32), so the same sky is drawn on every load. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface StarLayer {
  /** Side of the square tile, px. The layer drifts by exactly one tile per loop, so the loop is seamless. */
  tile: number;
  count: number;
  radius: [number, number];
  seed: number;
}

/** One repeating tile of stars: small dots of varying size and brightness, kept off the tile edges. */
export function starTile(layer: StarLayer, color: string): string {
  const next = seeded(layer.seed);
  const [rMin, rMax] = layer.radius;
  const margin = rMax + 1;
  let circles = '';
  for (let i = 0; i < layer.count; i++) {
    const x = margin + next() * (layer.tile - margin * 2);
    const y = margin + next() * (layer.tile - margin * 2);
    const r = rMin + next() * (rMax - rMin);
    const o = 0.45 + next() * 0.55;
    circles += `<circle cx='${x.toFixed(1)}' cy='${y.toFixed(1)}' r='${r.toFixed(2)}' fill-opacity='${o.toFixed(2)}'/>`;
  }
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${layer.tile}' height='${layer.tile}'><g fill='${color}'>${circles}</g></svg>`,
  );
}

export const DIAMOND_TILE = { width: 48, height: 72 };

/** Harlequin wallpaper: one filled diamond per tile; the tile corners form the open diamonds between them. */
export function diamondTile(palette: ScenePalette): string {
  const { width: w, height: h } = DIAMOND_TILE;
  const { diamond } = palette.overlays;
  const { diamondEdge } = palette.lines;
  const dots = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='1.6'/>`).join('');
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>` +
      `<path d='M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}L0 ${h / 2}Z' fill='${diamond}' stroke='${diamondEdge}' stroke-width='1'/>` +
      `<g fill='${diamondEdge}'>${dots}</g></svg>`,
  );
}

export const WAINSCOT_PANEL_WIDTH = 200;

/** One recessed wainscot panel; stretched to the band's height, its outline stays one pixel wide. */
export function wainscotTile(palette: ScenePalette): string {
  const { panelEdge } = palette.lines;
  const w = WAINSCOT_PANEL_WIDTH;
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='100' viewBox='0 0 ${w} 100' preserveAspectRatio='none'>` +
      `<rect x='18' y='16' width='${w - 36}' height='64' fill='none' stroke='${panelEdge}' stroke-width='1' vector-effect='non-scaling-stroke'/>` +
      `<rect x='24' y='22' width='${w - 48}' height='52' fill='none' stroke='${panelEdge}' stroke-width='1' vector-effect='non-scaling-stroke'/>` +
      `</svg>`,
  );
}

export const PLANK = { width: 128, count: 5, height: 768 };

/**
 * Five vertical boards side by side in light, plain and dark tones, each with soft wavy grain,
 * a seam on its left edge and an end joint at its own height, so the joints do not form a visible grid.
 */
export function plankTile(palette: ScenePalette): string {
  const { plankLight, plankDark } = palette.overlays;
  const { seam, seamLight, grain } = palette.lines;
  const { width: pw, count, height: h } = PLANK;
  const joints = [212, 548, 384, 96, 660];
  const tones = [plankLight, '', plankDark, plankLight, ''];
  const next = seeded(7);
  let body = '';
  for (let i = 0; i < count; i++) {
    const x0 = i * pw;
    if (tones[i]) body += `<rect x='${x0}' y='0' width='${pw}' height='${h}' fill='${tones[i]}'/>`;
    let grainPaths = '';
    for (let g = 0; g < 6; g++) {
      const x = x0 + 10 + next() * (pw - 20);
      const bend = () => (next() - 0.5) * 14;
      grainPaths += `<path d='M${x.toFixed(1)} 0C${(x + bend()).toFixed(1)} ${h / 3} ${(x + bend()).toFixed(1)} ${(h * 2) / 3} ${x.toFixed(1)} ${h}'/>`;
    }
    body += `<g fill='none' stroke='${grain}' stroke-width='1'>${grainPaths}</g>`;
    body += `<rect x='${x0}' y='0' width='2' height='${h}' fill='${seam}'/>`;
    body += `<rect x='${x0 + 2}' y='0' width='1' height='${h}' fill='${seamLight}'/>`;
    body += `<rect x='${x0}' y='${joints[i]}' width='${pw}' height='2' fill='${seam}'/>`;
    body += `<rect x='${x0}' y='${joints[i] + 2}' width='${pw}' height='1' fill='${seamLight}'/>`;
  }
  return svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${pw * count}' height='${h}'>${body}</svg>`);
}
