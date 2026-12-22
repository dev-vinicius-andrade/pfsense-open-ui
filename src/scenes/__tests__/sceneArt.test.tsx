import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, renderHook } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { customSceneSchema, sceneParticleSchema, scenePatternSchema, type CustomScene, type SceneId } from '@/config/schema';
import { defaultConfig } from '@/config/defaults';
import { useConfigStore } from '@/stores/configStore';
import { getTheme } from '@/theme/theme';
import { SceneArt } from '../SceneArt';
import { SceneThumb } from '../SceneThumb';
import { knownLoginScene, resolveScene } from '../resolveScene';
import { useScene } from '../useScene';
import { SCENE_OPTIONS } from '../scenes';
import { LoginScene } from '../login/LoginScene';
import { LoginForm } from '../login/LoginForm';
import { resolveLoginText } from '../loginText';
import { SIGN_IN_ART } from '../backdrop/artRecipes';

const make = (...layers: unknown[]): CustomScene => customSceneSchema.parse({ id: 'mine', name: 'Mine', layers });
const base = { type: 'solid', color: '#101820' };
const ART = Object.keys(SIGN_IN_ART) as SceneId[];

const art = (scene: SceneId | CustomScene, surface: 'app' | 'sign-in' = 'app', mode: 'light' | 'dark' = 'dark') =>
  render(
    <ThemeProvider theme={getTheme(mode)}>
      <SceneArt scene={scene} surface={surface} testId="art" />
    </ThemeProvider>,
  );
const layer = (name: string) => [...screen.getByTestId('art').querySelectorAll<HTMLElement>(`[data-scene-layer="${name}"]`)];

/** Every CSS rule the page has, as text. */
const allCss = () => [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules].map((r) => r.cssText));

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ baseConfig: defaultConfig, config: defaultConfig });
});

describe('SceneArt', () => {
  it.each(ART)('%s draws on both surfaces, in light and dark, inert and hidden', (id) => {
    for (const surface of ['app', 'sign-in'] as const) {
      for (const mode of ['light', 'dark'] as const) {
        const { unmount } = art(id, surface, mode);
        const root = screen.getByTestId('art');
        expect(root.getAttribute('aria-hidden')).toBe('true');
        expect(getComputedStyle(root).pointerEvents).toBe('none');
        expect(root.querySelectorAll('[data-scene-layer]').length).toBeGreaterThan(0);
        unmount();
      }
    }
  });

  it('recolours a built-in scene on the sign-in screen with the accent', () => {
    render(<SceneArt scene="circuit" surface="sign-in" accent="#ff0000" testId="art" />);
    expect(decodeURIComponent(layer('lit-a')[0].style.backgroundImage)).toContain('rgba(255, 0, 0, 0.85)');
    expect(decodeURIComponent(layer('traces')[0].style.backgroundImage)).not.toContain('rgba(255, 0, 0');
  });

  it('draws every pattern and particle kind', () => {
    for (const pattern of scenePatternSchema.options) {
      const { unmount } = art(make(base, { type: 'pattern', pattern, color: '#40c0ff', speed: 1 }));
      expect(layer(pattern), pattern).toHaveLength(1);
      expect(layer(pattern)[0].dataset.moving, pattern).toBe('true');
      expect(decodeURIComponent(layer(pattern)[0].style.backgroundImage)).toContain('#40c0ff');
      unmount();
    }
    for (const kind of sceneParticleSchema.options) {
      const { unmount } = art(make(base, { type: 'particles', kind, color: '#40c0ff', density: 1 }));
      expect(layer(kind), kind).toHaveLength(2);
      unmount();
    }
  });

  it('stands still at speed 0, and only animates transform and opacity', () => {
    art(make(base, { type: 'particles', kind: 'snow', color: '#ffffff', speed: 0 }));
    expect(layer('snow').map((l) => l.dataset.moving)).toEqual(['false', 'false']);
    for (const id of ART) art(id, 'sign-in');
    const frames = allCss().filter((rule) => rule.startsWith('@keyframes'));
    expect(frames.length).toBeGreaterThan(0);
    for (const rule of frames) {
      const properties = [...rule.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      expect(properties.every((p) => p === 'transform' || p === 'opacity'), rule).toBe(true);
    }
  });

  it('switches animation off under reduced motion', () => {
    art('rain');
    const className = layer('rain-near')[0].className.split(' ').pop()!;
    const rule = allCss().find((r) => r.includes('prefers-reduced-motion') && r.includes(className));
    expect(rule).toMatch(/animation:\s*none/);
  });

  it('shows a picture as an image, only once it has loaded', () => {
    art(make(base, { type: 'image', src: '/wall.jpg', opacity: 0.8 }), 'sign-in');
    const [img] = layer('image') as HTMLImageElement[];
    expect(img.tagName).toBe('IMG');
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(img.style.opacity).toBe('0');
    fireEvent.load(img);
    expect(img.style.opacity).toBe('0.8');
    fireEvent.error(img);
    expect(img.style.opacity).toBe('0');
  });

  it('a thumbnail scales the art down and holds it still', () => {
    const { container } = render(<SceneThumb scene="rain" surface="app" width={128} />);
    expect(container.innerHTML).toContain('scale(0.1)');
    expect(allCss().some((r) => r.includes('animation: none !important'))).toBe(true);
  });
});

describe('scene lookup', () => {
  const mine = make(base);

  it('finds built-in and user-defined scenes; anything else is none', () => {
    for (const { id } of SCENE_OPTIONS) expect(resolveScene(id, undefined)).toBe(id);
    expect(resolveScene('custom:mine', [mine])).toBe(mine);
    for (const ref of [undefined, 'image', 'custom:gone', 'toString']) expect(resolveScene(ref, [mine])).toBeUndefined();
    expect(resolveScene('custom:mine', [{ ...mine, layers: [{ type: 'solid', color: 'url(x)', opacity: 1 }] }])).toBeUndefined();
    expect(knownLoginScene('custom:gone', [mine])).toBeUndefined();
    expect(knownLoginScene('image', undefined)).toBe('image');
  });

  it('follows the store', () => {
    useConfigStore.getState().saveScene(mine);
    const { result, rerender } = renderHook(() => useScene('custom:mine'));
    expect(result.current).toEqual(mine);
    useConfigStore.getState().removeScene('mine');
    rerender();
    expect(result.current).toBeUndefined();
  });
});

describe('sign-in screen', () => {
  const text = resolveLoginText(undefined);
  const screenFor = (ref: Parameters<typeof LoginForm>[0]['variant'], scenes?: CustomScene[]) => {
    const scene = ref === 'plain' ? undefined : knownLoginScene(ref, scenes);
    return render(
      <LoginScene scene={scene} customScenes={scenes}>
        <LoginForm variant={scene ?? 'plain'} text={text} onSubmit={async () => {}} preview />
      </LoginScene>,
    );
  };

  it.each(ART)('%s puts the form on a frosted card over the art', (id) => {
    screenFor(id);
    expect(screen.getByTestId('sign-in-art').dataset.scene).toBe(id);
    expect(screen.getByTestId('image-login-card')).toBeTruthy();
    expect(screen.getByRole('button', { name: text.buttonLabel })).toBeTruthy();
  });

  it('draws a user-defined scene the same way', () => {
    screenFor('custom:mine', [make(base)]);
    expect(screen.getByTestId('sign-in-art').dataset.scene).toBe('custom:mine');
    expect(screen.getByTestId('image-login-card')).toBeTruthy();
  });

  it('is the plain page when the scene is gone', () => {
    screenFor('custom:mine', []);
    expect(screen.queryByTestId('sign-in-art')).toBeNull();
    expect(screen.queryByTestId('image-login-card')).toBeNull();
    expect(screen.getByRole('button', { name: text.buttonLabel })).toBeTruthy();
  });
});
