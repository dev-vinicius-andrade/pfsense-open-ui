import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { SCENE_OPTIONS } from '@/scenes/scenes';
import type { SceneId } from '@/config/schema';
import { getTheme } from '@/theme/theme';
import { AppBackdrop } from '../AppBackdrop';

function renderBackdrop(scene: SceneId | undefined, mode: 'light' | 'dark' = 'dark') {
  return render(
    <ThemeProvider theme={getTheme(mode)}>
      <AppBackdrop scene={scene} />
    </ThemeProvider>,
  );
}

describe('AppBackdrop', () => {
  it('renders nothing without a scene', () => {
    const { container } = renderBackdrop(undefined);
    expect(container.innerHTML).toBe('');
    expect(screen.queryByTestId('app-backdrop')).toBeNull();
  });

  it.each(SCENE_OPTIONS.map((o) => o.id))('%s: draws its scene in a fixed, inert layer under the app', (scene) => {
    renderBackdrop(scene);
    const layer = screen.getByTestId('app-backdrop');
    expect(layer.getAttribute('data-scene')).toBe(scene);
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    const style = getComputedStyle(layer);
    expect(style.position).toBe('fixed');
    expect(style.zIndex).toBe('-1');
    expect(style.pointerEvents).toBe('none');
    // The drawer painted something inside it.
    expect(layer.children.length).toBeGreaterThan(0);
  });

  it('starfield has three star layers', () => {
    renderBackdrop('starfield');
    const layers = screen.getByTestId('app-backdrop').querySelectorAll('[data-star-layer]');
    expect([...layers].map((l) => l.getAttribute('data-star-layer'))).toEqual(['starFar', 'starMid', 'starNear']);
  });

  it('draws a light variant on a light theme and a dark one on a dark theme', () => {
    const { unmount } = renderBackdrop('purple-door', 'dark');
    const dark = getComputedStyle(screen.getByTestId('app-backdrop')).backgroundColor;
    unmount();
    renderBackdrop('purple-door', 'light');
    const light = getComputedStyle(screen.getByTestId('app-backdrop')).backgroundColor;
    const level = (rgb: string) => (rgb.match(/\d+/g) ?? []).slice(0, 3).reduce((sum, v) => sum + Number(v), 0);
    expect(level(dark)).toBeLessThan(200);
    expect(level(light)).toBeGreaterThan(600);
  });

  it('works under a plain MUI theme too', () => {
    render(
      <ThemeProvider theme={createTheme()}>
        <AppBackdrop scene="pub" />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('app-backdrop').getAttribute('data-scene')).toBe('pub');
  });
});
