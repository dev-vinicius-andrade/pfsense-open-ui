import type { CustomScene, SceneLayer, SceneParticle, ScenePattern } from '@/config/schema';
import {
  TARGET_CONTRAST,
  css,
  largestPassing,
  luminance,
  over,
  parse,
  textContrast,
  type Rgba,
  type SceneMode,
} from '../backdrop/scenePalette';

/**
 * Turns a user-defined scene into the layers to draw. Behind the app the scene is made to fit the theme:
 * a dark scene gets light colours on a light theme (and the other way round), then its layers fade until
 * the theme's text reads on every spot, as `resolveScenePalette` does for the built-in scenes. On the
 * sign-in screen, where the form has its own card, it is drawn as authored.
 */
export interface PaintedLayer {
  /** The layer with colours for this surface; `opacity` is what to draw it with. */
  layer: SceneLayer;
  opacity: number;
}

export interface PaintedScene {
  layers: PaintedLayer[];
  /** 1 = as authored; lower = faded for the text's sake. `base` is the backmost layer, `rest` the others. */
  strength: { base: number; rest: number };
}

export interface ThemeColors {
  mode: SceneMode;
  background: string;
  texts: string[];
}

/** Patterns that fill areas text can sit on. The others are thin lines and dots. */
const FILLED_PATTERNS: readonly ScenePattern[] = ['diamonds', 'hills', 'skyline'];

/**
 * How much of its opacity a thin pattern or a field of particles counts for: they cover little of the
 * space behind a letter, so they may be stronger than a filled area, but not without limit.
 */
const THIN = 0.35;

/** The spread of colours a spot can have, per channel. */
interface Spread {
  min: Rgba;
  max: Rgba;
}

/** Above this luminance black text reads better than white. */
const isDark = (color: Rgba) => luminance(color) < 0.179;

function layerColors(layer: SceneLayer): string[] {
  if (layer.type === 'gradient') return layer.colors;
  return layer.type === 'image' ? [] : [layer.color];
}

/** Is the scene made for dark surroundings? Judged by its backmost plain layer; null when it has none. */
export function sceneIsDark(scene: CustomScene): boolean | null {
  const base = scene.layers.find((l) => (l.type === 'solid' || l.type === 'gradient') && l.opacity >= 0.5);
  if (!base) return null;
  const colors = layerColors(base).map(parse);
  const mean = [0, 1, 2].map((i) => colors.reduce((sum, c) => sum + c[i], 0) / colors.length);
  return isDark([mean[0], mean[1], mean[2], 1]);
}

const toHex = (color: readonly number[]) => `#${color.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** The colour with its lightness turned upside down (dark blue becomes pale blue); hue and saturation stay. */
export function flipLightness(hex: string): string {
  const [r, g, b] = parse(hex);
  const shift = 255 - Math.max(r, g, b) - Math.min(r, g, b);
  return toHex([r + shift, g + shift, b + shift]);
}

/**
 * A colour that fills areas, flipped for the other mode and moved most of the way to white or black: a page
 * needs a paler (or deeper) ground than a mirror image gives, and moving it here keeps more of the hue than
 * fading it towards the theme background later.
 */
function flipFill(hex: string, mode: SceneMode): string {
  const flipped = parse(flipLightness(hex)).slice(0, 3);
  return toHex(flipped.map((v) => (mode === 'light' ? 255 - (255 - v) * 0.2 : v * 0.5)));
}

/** A thin detail, flipped: white stars become grey, not black, on a light page. */
const flipDetail = (hex: string, mode: SceneMode) =>
  toHex(parse(flipLightness(hex)).slice(0, 3).map((v) => (mode === 'light' ? v + (255 - v) * 0.6 : v)));

const isFill = (layer: SceneLayer) =>
  layer.type === 'solid' || layer.type === 'gradient' || (layer.type === 'pattern' && FILLED_PATTERNS.includes(layer.pattern));

function flipLayer(layer: SceneLayer, mode: SceneMode): SceneLayer {
  if (layer.type === 'image') return layer;
  if (layer.type === 'gradient') return { ...layer, colors: layer.colors.map((c) => flipFill(c, mode)) };
  return { ...layer, color: isFill(layer) ? flipFill(layer.color, mode) : flipDetail(layer.color, mode) };
}

const channelwise = (pick: (...values: number[]) => number, colors: Rgba[]): Rgba => [
  pick(...colors.map((c) => c[0])),
  pick(...colors.map((c) => c[1])),
  pick(...colors.map((c) => c[2])),
  1,
];

/** What `layer`, drawn at `opacity`, makes of the colours below it. */
function paintOver(below: Spread, layer: SceneLayer, opacity: number): Spread {
  let colors: Rgba[];
  let alpha = opacity;
  let coversAll = false;
  if (layer.type === 'solid' || layer.type === 'gradient') {
    // Channel by channel, every colour along a gradient lies between its stops.
    colors = layerColors(layer).map(parse);
    coversAll = true;
  } else if (layer.type === 'image') {
    // Nothing is known about the picture: it may be black in one place and white in another.
    colors = [[0, 0, 0, 1], [255, 255, 255, 1]];
  } else {
    colors = [parse(layer.color)];
    if (!isFill(layer)) alpha *= THIN;
  }
  const at = (color: Rgba, under: Rgba) => over([color[0], color[1], color[2], alpha], under);
  const min = channelwise(Math.min, colors.map((c) => at(c, below.min)));
  const max = channelwise(Math.max, colors.map((c) => at(c, below.max)));
  if (coversAll) return { min, max };
  return { min: channelwise(Math.min, [min, below.min]), max: channelwise(Math.max, [max, below.max]) };
}

/** The darkest and lightest colour any spot of the painted scene can have, over the theme background. */
export function sceneSpread(layers: PaintedLayer[], background: string): Spread {
  const base = parse(background);
  const start: Rgba = [base[0], base[1], base[2], 1];
  return layers.reduce<Spread>((below, { layer, opacity }) => paintOver(below, layer, opacity), { min: start, max: start });
}

/** The worst contrast `text` can meet within a spread. 1 when the colours go from darker to lighter than the text. */
function worstContrast(text: string, { min, max }: Spread): number {
  const parsed = parse(text);
  const lighter = [min, max].map((surface) => luminance(over(parsed, surface)) >= luminance(surface));
  if (lighter[0] !== lighter[1]) return 1;
  return Math.min(textContrast(text, css(min)), textContrast(text, css(max)));
}

export function paintForSignIn(scene: CustomScene): PaintedScene {
  return { layers: scene.layers.map((layer) => ({ layer, opacity: layer.opacity })), strength: { base: 1, rest: 1 } };
}

export function paintForApp(scene: CustomScene, theme: ThemeColors): PaintedScene {
  const dark = sceneIsDark(scene);
  const flip = dark !== null && dark !== (theme.mode === 'dark');
  const layers = flip ? scene.layers.map((layer) => flipLayer(layer, theme.mode)) : scene.layers;

  const at = (base: number, rest: number): PaintedScene => ({
    layers: layers.map((layer, i) => ({ layer, opacity: layer.opacity * (i === 0 ? base : rest) })),
    strength: { base, rest },
  });
  const contrastAt = (base: number, rest: number) => {
    const spread = sceneSpread(at(base, rest).layers, theme.background);
    return Math.min(...theme.texts.map((text) => worstContrast(text, spread)));
  };

  // A theme whose text is weak on its own background is held to that, as for the built-in scenes.
  const goal = Math.min(TARGET_CONTRAST, contrastAt(0, 0));
  if (contrastAt(1, 1) >= goal) return at(1, 1);
  // The strongest base that works alone. When it leaves the layers in front next to no room, a paler base
  // that lets them show is the better picture; when even that does not help, the base stays.
  const alone = contrastAt(1, 0) >= goal ? 1 : largestPassing((t) => contrastAt(t, 0) >= goal);
  const restFor = (base: number) => (contrastAt(base, 1) >= goal ? 1 : largestPassing((t) => contrastAt(base, t) >= goal));
  const base = [1, 0.8, 0.6, 0.4].map((share) => alone * share).find((b) => restFor(b) >= 0.4) ?? alone;
  return at(base, restFor(base));
}

export const PARTICLE_LABELS: Record<SceneParticle, string> = { stars: 'Stars', rain: 'Rain', snow: 'Snow', embers: 'Embers' };

export const PATTERN_LABELS: Record<ScenePattern, string> = {
  grid: 'Grid',
  dots: 'Dots',
  diagonal: 'Diagonal lines',
  waves: 'Waves',
  diamonds: 'Diamonds',
  circuit: 'Circuit traces',
  floor: 'Grid floor',
  hills: 'Hills',
  skyline: 'City skyline',
};
