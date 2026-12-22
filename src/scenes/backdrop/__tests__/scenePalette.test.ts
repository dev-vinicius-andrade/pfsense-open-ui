import { describe, it, expect, vi, afterEach } from 'vitest';
import { getTheme } from '@/theme/theme';
import { colorSchemes } from '@/theme/schemes';
import { SCENE_OPTIONS } from '@/scenes/scenes';
import { SCENE_RECIPES, paletteSurfaces, resolveScenePalette, textContrast, type SceneMode } from '../scenePalette';

afterEach(() => vi.restoreAllMocks());

/** Every built-in scheme in every mode it ships, plus the default palettes. */
function themeVariants(): Array<{ name: string; mode: SceneMode }> {
  const variants: Array<{ name: string; mode: SceneMode }> = [];
  for (const [name, scheme] of Object.entries(colorSchemes)) {
    if (scheme.light) variants.push({ name, mode: 'light' });
    if (scheme.dark) variants.push({ name, mode: 'dark' });
  }
  return variants;
}

function themeColors(name: string, mode: SceneMode) {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { palette } = getTheme(mode, name);
  return { background: palette.background.default, texts: [palette.text.primary, palette.text.secondary] };
}

describe('scene palettes', () => {
  it('have a recipe for every scene in both modes', () => {
    for (const { id } of SCENE_OPTIONS) {
      expect(SCENE_RECIPES[id].dark, id).toBeDefined();
      expect(SCENE_RECIPES[id].light, id).toBeDefined();
    }
  });

  it('draw at full strength on the default theme, in both modes', () => {
    for (const { id } of SCENE_OPTIONS) {
      for (const mode of ['light', 'dark'] as const) {
        const palette = resolveScenePalette(id, mode, themeColors('default-teal', mode));
        expect([palette.strength, palette.overlayStrength], `${id} ${mode}`).toEqual([1, 1]);
      }
    }
  });

  it('keep the theme text at 4.5:1 or better on every area of every scene, for every built-in scheme', () => {
    for (const { name, mode } of themeVariants()) {
      const theme = themeColors(name, mode);
      const own = Math.min(...theme.texts.map((t) => textContrast(t, theme.background)));
      for (const { id } of SCENE_OPTIONS) {
        const palette = resolveScenePalette(id, mode, theme);
        const surfaces = paletteSurfaces(palette, SCENE_RECIPES[id][mode].stacks);
        for (const surface of surfaces) {
          for (const text of theme.texts) {
            expect(textContrast(text, surface), `${name} ${mode} ${id}: ${text} on ${surface}`).toBeGreaterThanOrEqual(
              Math.min(4.5, own - 0.01),
            );
          }
        }
      }
    }
  });

  it('tones a scene down rather than letting it hurt a theme with weak text colours', () => {
    const weak = { background: '#fafafa', texts: ['#767676'] }; // ~4.5:1 on #fafafa, no headroom
    const palette = resolveScenePalette('purple-door', 'light', weak);
    expect(Math.min(palette.strength, palette.overlayStrength)).toBeLessThan(1);
    for (const surface of paletteSurfaces(palette, SCENE_RECIPES['purple-door'].light.stacks)) {
      expect(textContrast('#767676', surface)).toBeGreaterThanOrEqual(Math.min(4.5, textContrast('#767676', '#fafafa')) - 0.01);
    }
  });

  it('reads translucent text colours as the browser draws them', () => {
    // MUI's default light text.secondary is black at 60%: ~5.7:1 on white, not 21:1.
    expect(textContrast('rgba(0, 0, 0, 0.6)', '#ffffff')).toBeCloseTo(5.74, 1);
  });
});
