import { describe, it, expect, vi } from 'vitest';
import { getTheme } from '@/theme/theme';
import { colorSchemes } from '@/theme/schemes';
import { customSceneSchema, type CustomScene } from '@/config/schema';
import { css, parse, textContrast } from '../../backdrop/scenePalette';
import { guardedCardAlpha } from '../../login/image/cardAlpha';
import { flipLightness, paintForApp, paintForSignIn, sceneIsDark, sceneSpread, type ThemeColors } from '../paintScene';
import { SCENE_TEMPLATES, freeSceneName, newLayer, newSceneId } from '../templates';

const make = (...layers: unknown[]): CustomScene => customSceneSchema.parse({ id: 's', name: 'S', layers });

const PIXEL = 'data:image/png;base64,iVBORw0KGgo=';

/** Recipes that would make text unreadable if they were drawn as written. */
const HARSH: Record<string, CustomScene> = {
  white: make({ type: 'solid', color: '#ffffff' }),
  black: make({ type: 'solid', color: '#000000' }),
  grey: make({ type: 'solid', color: '#808080' }),
  stripes: make({ type: 'gradient', colors: ['#000000', '#ffffff', '#ff0000', '#00ff00'] }),
  whiteHills: make({ type: 'solid', color: '#000000' }, { type: 'pattern', pattern: 'hills', color: '#ffffff', opacity: 1 }),
  blackHills: make({ type: 'solid', color: '#ffffff' }, { type: 'pattern', pattern: 'hills', color: '#000000', opacity: 1 }),
  picture: make({ type: 'image', src: PIXEL }),
  pictureOnDark: make({ type: 'solid', color: '#0a0a12' }, { type: 'image', src: PIXEL }),
  blizzard: make({ type: 'solid', color: '#101820' }, { type: 'particles', kind: 'snow', color: '#ffffff', density: 60, size: 2, opacity: 1 }),
  pile: make(...Array.from({ length: 8 }, (_, i) => ({ type: 'solid', color: i % 2 ? '#ffdd00' : '#0022ff', opacity: 0.5 }))),
};

function themes(): { name: string; theme: ThemeColors }[] {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  return Object.entries(colorSchemes).flatMap(([name, scheme]) =>
    (['light', 'dark'] as const)
      .filter((mode) => scheme[mode])
      .map((mode) => {
        const { background, text } = getTheme(mode, name).palette;
        return { name: `${name} ${mode}`, theme: { mode, background: background.default, texts: [text.primary, text.secondary] } };
      }),
  );
}

const light: ThemeColors = { mode: 'light', background: '#fafafa', texts: ['#212121', '#546e7a'] };
const dark: ThemeColors = { mode: 'dark', background: '#121212', texts: ['#eceff1', '#b0bec5'] };

describe('contrast guard for user-defined scenes', () => {
  it('keeps the text of every built-in theme readable on any scene', () => {
    for (const { name, theme } of themes()) {
      const own = Math.min(...theme.texts.map((t) => textContrast(t, theme.background)));
      for (const [id, scene] of [...Object.entries(HARSH), ...SCENE_TEMPLATES.map((t) => [t.name, make(...t.layers)] as const)]) {
        const spread = sceneSpread(paintForApp(scene, theme).layers, theme.background);
        for (const text of theme.texts) {
          for (const surface of [spread.min, spread.max]) {
            expect(textContrast(text, css(surface)), `${name}, ${id}: ${text} on ${css(surface)}`).toBeGreaterThanOrEqual(Math.min(4.5, own - 0.02));
          }
        }
      }
    }
  });

  it('keeps the templates strong on the default theme', () => {
    for (const template of SCENE_TEMPLATES) {
      for (const theme of [light, dark]) {
        const { strength } = paintForApp(make(...template.layers), theme);
        expect(Math.min(strength.base, strength.rest), `${template.name} ${theme.mode}`).toBeGreaterThanOrEqual(0.39);
      }
    }
  });

  it('fades the layers in front before it touches the base', () => {
    const { strength } = paintForApp(HARSH.whiteHills, dark);
    expect(strength.base).toBe(1);
    expect(strength.rest).toBeGreaterThan(0);
    expect(strength.rest).toBeLessThan(0.5);
  });

  it('counts a picture as anything from black to white', () => {
    const { layers } = paintForApp(HARSH.picture, dark);
    expect(layers[0].opacity).toBeGreaterThan(0);
    expect(layers[0].opacity).toBeLessThan(0.4);
  });

  it('leaves the sign-in screen as authored', () => {
    expect(paintForSignIn(HARSH.whiteHills).layers.map((l) => l.opacity)).toEqual([1, 1]);
    expect(paintForSignIn(HARSH.whiteHills).layers.map((l) => l.layer)).toEqual(HARSH.whiteHills.layers);
  });
});

describe('light and dark', () => {
  const night = make({ type: 'gradient', colors: ['#05070e', '#0a0e1c'] }, { type: 'particles', kind: 'stars', color: '#ffffff' });

  it('tells dark scenes from light ones by their base', () => {
    expect(sceneIsDark(night)).toBe(true);
    expect(sceneIsDark(make({ type: 'solid', color: '#fbf8f1' }))).toBe(false);
    expect(sceneIsDark(HARSH.picture)).toBeNull();
  });

  it('turns a dark scene light on a light theme, and leaves it alone on a dark one', () => {
    const [sky, stars] = paintForApp(night, light).layers.map((l) => l.layer);
    expect(sky.type === 'gradient' && sky.colors).toEqual(['#fcfdfe', '#f9fafd']);
    expect(stars.type === 'particles' && stars.color).toBe('#999999');
    expect(paintForApp(night, dark).layers[0].layer).toBe(night.layers[0]);
  });

  it('flips lightness and keeps the hue', () => {
    expect(flipLightness('#000000')).toBe('#ffffff');
    expect(flipLightness('#0a1e5a')).toBe('#a5b9f5');
    expect(flipLightness(flipLightness('#3a7bd5'))).toBe('#3a7bd5');
  });
});

describe('sign-in card', () => {
  it('is solid enough for the text of every theme on black and on white', () => {
    for (const { name, theme } of themes()) {
      const { palette } = getTheme(theme.mode, name.split(' ')[0]);
      const paper = parse(palette.background.paper);
      const alpha = guardedCardAlpha(palette, 0.88);
      const own = Math.min(...[palette.text.primary, palette.text.secondary].map((t) => textContrast(t, palette.background.paper)));
      for (const v of [0, 255]) {
        const card = css([0, 1, 2].map((i) => paper[i] * alpha + v * (1 - alpha)).concat(1) as [number, number, number, number]);
        for (const text of [palette.text.primary, palette.text.secondary]) {
          expect(textContrast(text, card), `${name} ${alpha}`).toBeGreaterThanOrEqual(Math.min(4.5, own - 0.02));
        }
      }
    }
  });
});

describe('templates and ids', () => {
  it('make valid layers of every type', () => {
    for (const type of ['solid', 'gradient', 'pattern', 'particles'] as const) expect(() => make(newLayer(type))).not.toThrow();
    // A picture has to be chosen first.
    expect(() => make(newLayer('image'))).toThrow();
  });

  it('build a readable id that is not taken', () => {
    const taken = [{ ...make(newLayer('solid')), id: 'cafe-noir-0000' }];
    const values = [0, 0.5];
    const id = newSceneId('Café  Noir!', taken, () => values.shift() ?? 0.5);
    expect(id).toMatch(/^cafe-noir-[a-z0-9]{4}$/);
    expect(id).not.toBe('cafe-noir-0000');
    expect(customSceneSchema.shape.id.safeParse(newSceneId('日本', [])).success).toBe(true);
    expect(customSceneSchema.shape.id.safeParse(newSceneId('x'.repeat(40), [])).success).toBe(true);
  });

  it('number a name that is in use', () => {
    const taken = [{ ...make(newLayer('solid')), name: 'Rain' }, { ...make(newLayer('solid')), name: 'rain 2' }];
    expect(freeSceneName('Rain', taken)).toBe('Rain 3');
    expect(freeSceneName('Snow', taken)).toBe('Snow');
  });
});
