import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { LoginSceneId } from '@/config/schema';
import { LOGIN_TEXT_DEFAULTS } from '@/scenes/loginText';
import { LoginScene } from '../LoginScene';
import { LoginForm } from '../LoginForm';
import { starfieldColours } from '../starfield/palette';

const text = { ...LOGIN_TEXT_DEFAULTS, title: 'Welcome' };
const SCENES: LoginSceneId[] = ['starfield', 'purple-door', 'pub'];

function renderScene(scene: LoginSceneId, accent?: string) {
  return render(
    <LoginScene scene={scene} accent={accent} crawl="A packet rolls by.">
      <LoginForm variant={scene} accent={accent} text={text} onSubmit={async () => {}} preview />
    </LoginScene>,
  );
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

describe('sign-in scenes with a scene colour', () => {
  for (const scene of SCENES) {
    for (const accent of [undefined, '#0000ff', '#ffffff', '#000000']) {
      it(`${scene} renders with accent ${accent ?? 'none'}`, () => {
        renderScene(scene, accent);
        expect(screen.getByRole('heading', { level: 1, name: 'Welcome' })).toBeTruthy();
        expect(screen.getByRole('button', { name: LOGIN_TEXT_DEFAULTS.buttonLabel })).toBeTruthy();
      });
    }
  }

  it('colours the crawl with the readable accent, and keeps the yellow without one', () => {
    const { unmount } = renderScene('starfield');
    expect(getComputedStyle(screen.getByText('A packet rolls by.')).color).toBe(rgb('#ffe81f'));
    unmount();
    renderScene('starfield', '#0000ff');
    const expected = starfieldColours('#0000ff').primary;
    expect(expected).not.toBe('#0000ff');
    expect(getComputedStyle(screen.getByText('A packet rolls by.')).color).toBe(rgb(expected));
  });
});
