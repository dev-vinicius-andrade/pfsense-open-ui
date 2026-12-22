import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ImageScene } from '../image/ImageScene';
import { safeLoginImage } from '../image/safeLoginImage';
import { LoginForm } from '../LoginForm';
import { resolveLoginText } from '@/scenes/loginText';

const TEXT = resolveLoginText(undefined);

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const scene = () => screen.getByTestId('image-scene');
const picture = () => scene().querySelector('img');

function renderScene(image?: string) {
  return render(
    <ImageScene image={image}>
      <button type="button">Form</button>
    </ImageScene>,
  );
}

describe('ImageScene', () => {
  it('shows the picture full size under a scrim once it has loaded, with the form on top', () => {
    renderScene(PNG);
    const img = picture();
    expect(img).not.toBeNull();
    expect(img!.getAttribute('src')).toBe(PNG);
    expect(img!.getAttribute('alt')).toBe('');
    expect(img!.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(scene().getAttribute('data-picture')).toBe('loading');
    expect(screen.queryByTestId('image-scene-scrim')).toBeNull();

    fireEvent.load(img!);
    expect(scene().getAttribute('data-picture')).toBe('loaded');
    expect(screen.getByTestId('image-scene-scrim')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Form' })).toBeTruthy();
  });

  it('accepts an address', () => {
    renderScene('https://example.com/pictures/beach.jpg');
    expect(picture()!.getAttribute('src')).toBe('https://example.com/pictures/beach.jpg');
  });

  it('is the plain page without a picture', () => {
    renderScene(undefined);
    expect(picture()).toBeNull();
    expect(scene().getAttribute('data-picture')).toBe('none');
    expect(screen.getByRole('button', { name: 'Form' })).toBeTruthy();
  });

  it('drops a picture that fails to load and keeps the form', () => {
    renderScene('/missing.jpg');
    fireEvent.error(picture()!);
    expect(picture()).toBeNull();
    expect(screen.queryByTestId('image-scene-scrim')).toBeNull();
    expect(scene().getAttribute('data-picture')).toBe('failed');
    expect(screen.getByRole('button', { name: 'Form' })).toBeTruthy();
  });

  it('treats a value the schema refuses as no picture', () => {
    for (const bad of [
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'javascript:alert(1)',
      'https://example.com/a.jpg") ; background: red',
      'ftp://example.com/a.jpg',
      'data:image/png;base64,abc def',
    ]) {
      const { unmount } = renderScene(bad);
      expect(picture()).toBeNull();
      expect(scene().getAttribute('data-picture')).toBe('none');
      unmount();
    }
  });

  it('a new picture starts loading again after a failed one', () => {
    const { rerender } = renderScene('/missing.jpg');
    fireEvent.error(picture()!);
    rerender(
      <ImageScene image={PNG}>
        <button type="button">Form</button>
      </ImageScene>,
    );
    expect(picture()!.getAttribute('src')).toBe(PNG);
    expect(scene().getAttribute('data-picture')).toBe('loading');
  });
});

describe('safeLoginImage', () => {
  it('passes valid values and drops the rest', () => {
    expect(safeLoginImage(PNG)).toBe(PNG);
    expect(safeLoginImage('/images/a.webp')).toBe('/images/a.webp');
    expect(safeLoginImage('')).toBeUndefined();
    expect(safeLoginImage(undefined)).toBeUndefined();
    expect(safeLoginImage('url(x)')).toBeUndefined();
  });
});

describe('LoginForm variant image', () => {
  it('draws the frosted card with the working form', () => {
    render(<LoginForm variant="image" text={TEXT} onSubmit={async () => {}} preview />);
    expect(screen.getByTestId('image-login-card')).toBeTruthy();
    expect(screen.getByText(TEXT.title)).toBeTruthy();
    expect(screen.getByRole('button', { name: TEXT.buttonLabel })).toBeTruthy();
  });
});
