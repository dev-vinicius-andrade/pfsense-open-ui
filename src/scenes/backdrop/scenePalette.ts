import { decomposeColor, hslToRgb } from '@mui/material/styles';
import type { SceneId } from '@/config/schema';
import { ART_RECIPES, SIGN_IN_ART, isArtScene } from './artRecipes';

export type SceneMode = 'light' | 'dark';

/**
 * A scene's colours in one theme mode.
 * - `base`: top and bottom of the base gradient (opaque colours).
 * - `overlays`: rgba layers that cover areas (glow, vignette, wallpaper fill). Text can sit on them.
 * - `stacks`: overlays that can meet on one spot; each stack is checked for text contrast over both base colours.
 * - `lines`: thin details (stars, seams, rails). Too small to carry text, so they are not contrast-checked.
 */
export interface SceneRecipe {
  base: [string, string];
  overlays: Record<string, string>;
  stacks: string[][];
  lines: Record<string, string>;
}

/** The colours a drawer paints with, already toned for the current theme. */
export interface ScenePalette {
  base: [string, string];
  overlays: Record<string, string>;
  lines: Record<string, string>;
  /** 1 = the scene's own base colours; lower = blended towards the theme background so text stays readable. */
  strength: number;
  /** 1 = overlays (glow, vignette, wallpaper) at full opacity; lower = faded for the same reason. */
  overlayStrength: number;
}

/** What every scene drawer receives. */
export interface SceneDrawerProps {
  palette: ScenePalette;
}

/** A full-screen layer inside the backdrop. */
export const FILL = { position: 'absolute', inset: 0 } as const;

/** Darkens (or, in light mode, faintly tints) the edges; the centre stays clear. */
export const vignette = (color: string) => ({
  ...FILL,
  backgroundImage: `radial-gradient(ellipse at 50% 45%, transparent 55%, ${color} 100%)`,
});

/** WCAG AA for body text. A hair above 4.5 so rounding to whole rgb values cannot dip below it. */
export const TARGET_CONTRAST = 4.55;

export const SCENE_RECIPES: Record<SceneId, Record<SceneMode, SceneRecipe>> = {
  ...ART_RECIPES,
  starfield: {
    dark: {
      base: ['#05070e', '#0a0e1c'],
      overlays: {
        nebulaViolet: 'rgba(112, 74, 196, 0.2)',
        nebulaTeal: 'rgba(38, 132, 160, 0.14)',
        vignette: 'rgba(0, 0, 0, 0.4)',
      },
      stacks: [['nebulaViolet', 'nebulaTeal'], ['vignette']],
      lines: {
        starFar: 'rgba(196, 210, 255, 0.45)',
        starMid: 'rgba(222, 230, 255, 0.6)',
        starNear: 'rgba(255, 255, 255, 0.75)',
      },
    },
    light: {
      base: ['#f7f9fc', '#f3f6fb'],
      overlays: {
        nebulaViolet: 'rgba(150, 124, 222, 0.05)',
        nebulaTeal: 'rgba(86, 168, 200, 0.045)',
        vignette: 'rgba(60, 80, 120, 0.025)',
      },
      stacks: [['nebulaViolet', 'vignette'], ['nebulaTeal', 'vignette']],
      lines: {
        starFar: 'rgba(92, 112, 160, 0.34)',
        starMid: 'rgba(80, 100, 150, 0.44)',
        starNear: 'rgba(70, 90, 140, 0.55)',
      },
    },
  },
  'purple-door': {
    dark: {
      base: ['#2a1740', '#1c0f2c'],
      overlays: {
        lightPool: 'rgba(255, 214, 250, 0.07)',
        diamond: 'rgba(255, 236, 255, 0.025)',
        wainscot: 'rgba(8, 0, 18, 0.3)',
        vignette: 'rgba(8, 0, 16, 0.5)',
      },
      stacks: [['lightPool', 'diamond'], ['wainscot', 'vignette']],
      lines: {
        diamondEdge: 'rgba(255, 220, 255, 0.05)',
        rail: 'rgba(212, 172, 92, 0.32)',
        railShade: 'rgba(0, 0, 0, 0.35)',
        panelEdge: 'rgba(255, 220, 255, 0.05)',
      },
    },
    light: {
      base: ['#f8f4fd', '#f6f1fc'],
      overlays: {
        lightPool: 'rgba(255, 255, 255, 0.5)',
        diamond: 'rgba(112, 72, 164, 0.022)',
        wainscot: 'rgba(255, 255, 255, 0.55)',
        vignette: 'rgba(72, 32, 112, 0.02)',
      },
      stacks: [['diamond', 'vignette'], ['wainscot', 'vignette']],
      lines: {
        diamondEdge: 'rgba(112, 72, 164, 0.08)',
        rail: 'rgba(164, 120, 40, 0.4)',
        railShade: 'rgba(255, 255, 255, 0.8)',
        panelEdge: 'rgba(112, 72, 164, 0.09)',
      },
    },
  },
  pub: {
    dark: {
      base: ['#24170e', '#170e08'],
      overlays: {
        plankLight: 'rgba(255, 204, 150, 0.04)',
        plankDark: 'rgba(0, 0, 0, 0.2)',
        lampGlow: 'rgba(255, 172, 88, 0.2)',
        vignette: 'rgba(0, 0, 0, 0.55)',
      },
      stacks: [['plankLight', 'lampGlow'], ['plankDark', 'vignette']],
      lines: {
        seam: 'rgba(0, 0, 0, 0.45)',
        seamLight: 'rgba(255, 210, 160, 0.06)',
        grain: 'rgba(255, 200, 140, 0.035)',
      },
    },
    light: {
      base: ['#fcf8f1', '#f9f4eb'],
      overlays: {
        plankLight: 'rgba(255, 255, 255, 0.2)',
        plankDark: 'rgba(150, 100, 50, 0.025)',
        lampGlow: 'rgba(255, 246, 226, 0.7)',
        vignette: 'rgba(110, 70, 30, 0.025)',
      },
      stacks: [['plankDark', 'vignette']],
      lines: {
        seam: 'rgba(120, 80, 40, 0.16)',
        seamLight: 'rgba(255, 255, 255, 0.6)',
        grain: 'rgba(140, 95, 50, 0.04)',
      },
    },
  },
};

export type Rgba = [number, number, number, number];

export function parse(color: string): Rgba {
  const { type, values } = decomposeColor(color.startsWith('hsl') ? hslToRgb(color) : color);
  if (type === 'color') return [values[0] * 255, values[1] * 255, values[2] * 255, values[3] ?? 1];
  return [values[0], values[1], values[2], values[3] ?? 1];
}

/** `top` painted over an opaque `bottom`, as the browser composites it (sRGB). */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3];
  return [top[0] * a + bottom[0] * (1 - a), top[1] * a + bottom[1] * (1 - a), top[2] * a + bottom[2] * (1 - a), 1];
}

function mix(from: Rgba, to: Rgba, t: number): Rgba {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t, 1];
}

export function luminance([r, g, b]: Rgba): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast of `text` (which may be translucent, like MUI's default greys) drawn on an opaque `surface`. */
export function textContrast(text: string, surface: string): number {
  const bg = parse(surface);
  const fg = over(parse(text), [bg[0], bg[1], bg[2], 1]);
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const css = ([r, g, b, a]: Rgba) =>
  a >= 1 ? `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})` : `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${+a.toFixed(3)})`;

function tone(recipe: SceneRecipe, background: string, strength: number, overlayStrength: number): ScenePalette {
  const bg = parse(background);
  const scale = (colors: Record<string, string>, by: number) =>
    Object.fromEntries(
      Object.entries(colors).map(([name, value]) => {
        const c = parse(value);
        return [name, css([c[0], c[1], c[2], c[3] * by])];
      }),
    );
  return {
    base: [css(mix(bg, parse(recipe.base[0]), strength)), css(mix(bg, parse(recipe.base[1]), strength))],
    overlays: scale(recipe.overlays, overlayStrength),
    lines: scale(recipe.lines, strength),
    strength,
    overlayStrength,
  };
}

/** Every opaque colour text can land on: both base colours, bare and under each overlay stack. */
export function paletteSurfaces(palette: ScenePalette, stacks: string[][]): string[] {
  const surfaces: string[] = [];
  for (const base of palette.base) {
    surfaces.push(base);
    for (const stack of stacks) {
      const painted = stack.reduce((under, name) => over(parse(palette.overlays[name]), under), parse(base));
      surfaces.push(css(painted));
    }
  }
  return surfaces;
}

function minContrast(surfaces: string[], texts: string[]): number {
  let min = Infinity;
  for (const surface of surfaces) for (const text of texts) min = Math.min(min, textContrast(text, surface));
  return min;
}

/** The largest value in [0, 1] for which `passes` holds, assuming it holds at 0 and fails at 1. */
export function largestPassing(passes: (t: number) => boolean): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (passes(mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo * 100) / 100;
}

/**
 * The scene's colours for the current theme. The scene is drawn at full strength when the theme's text
 * colours stay readable (4.5:1) on every area of it. Otherwise the overlays (glow, vignette, wallpaper)
 * fade first, keeping the scene's own base colour; only if the base colour alone is too close to the text
 * is it blended towards the theme background as well. A theme whose text already misses 4.5:1 on its own
 * background is held to that background's contrast instead (the scene never makes it worse).
 */
export function resolveScenePalette(
  scene: SceneId,
  mode: SceneMode,
  theme: { background: string; texts: string[] },
): ScenePalette {
  const recipe = SCENE_RECIPES[scene][mode];
  const at = (strength: number, overlayStrength: number) => tone(recipe, theme.background, strength, overlayStrength);
  const contrastAt = (strength: number, overlayStrength: number) =>
    minContrast(paletteSurfaces(at(strength, overlayStrength), recipe.stacks), theme.texts);

  const goal = Math.min(TARGET_CONTRAST, contrastAt(0, 0));
  if (contrastAt(1, 1) >= goal) return at(1, 1);
  if (contrastAt(1, 0) >= goal) return at(1, largestPassing((o) => contrastAt(1, o) >= goal));
  return at(largestPassing((s) => contrastAt(s, 0) >= goal), 0);
}

/**
 * A scene's colours for the sign-in screen, where the form has its own card and no text sits on the art:
 * always the full-strength night version. `accent` replaces the scene's main colour, keeping its opacity.
 */
export function signInScenePalette(scene: SceneId, accent?: string): ScenePalette {
  const art = isArtScene(scene) ? SIGN_IN_ART[scene] : { ...SCENE_RECIPES[scene].dark, accentKeys: [] };
  const recolour = (colors: Record<string, string>) => {
    if (!accent) return { ...colors };
    const [r, g, b] = parse(accent);
    return Object.fromEntries(
      Object.entries(colors).map(([key, value]) => [key, art.accentKeys.includes(key) ? css([r, g, b, parse(value)[3]]) : value]),
    );
  };
  return { base: art.base, overlays: recolour(art.overlays), lines: recolour(art.lines), strength: 1, overlayStrength: 1 };
}
