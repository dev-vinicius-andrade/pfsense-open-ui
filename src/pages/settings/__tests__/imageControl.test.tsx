import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { diffConfig } from '@/config/layered';
import type { AppConfig } from '@/config/schema';

const prepareImage = vi.fn();
vi.mock('@/scenes/login/image/prepareImage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/scenes/login/image/prepareImage')>();
  return { ...actual, prepareImage: (...args: unknown[]) => prepareImage(...args) };
});

import { ImageControl } from '../ImageControl';

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD';
const ADMIN = 'https://example.com/admin.jpg';

const withImage = (image?: string): AppConfig => ({ ...defaultConfig, login: { scene: 'image', image } });

function setStore(base: AppConfig, config: AppConfig = base) {
  useConfigStore.setState({ baseConfig: base, config });
}

const savedImage = () => useConfigStore.getState().config.login?.image;
const address = () => screen.getByLabelText('Or use an address') as HTMLInputElement;
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const resetButton = () => button('Reset to default: Sign-in picture');

beforeEach(() => {
  localStorage.clear();
  prepareImage.mockReset();
  setStore(withImage());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ImageControl', () => {
  it('saves a valid address on Enter and previews it', () => {
    render(<ImageControl />);
    expect(screen.getByText('No picture')).toBeTruthy();
    fireEvent.change(address(), { target: { value: '  https://example.com/beach.jpg ' } });
    fireEvent.keyDown(address(), { key: 'Enter' });
    expect(savedImage()).toBe('https://example.com/beach.jpg');
    expect(screen.getByRole('img', { name: 'Current sign-in picture' }).getAttribute('src')).toBe('https://example.com/beach.jpg');
    expect(address().value).toBe('https://example.com/beach.jpg');
  });

  it('saves a /path address on blur', () => {
    render(<ImageControl />);
    fireEvent.change(address(), { target: { value: '/images/login.webp' } });
    fireEvent.blur(address());
    expect(savedImage()).toBe('/images/login.webp');
  });

  it('shows an error and saves nothing for an invalid address', () => {
    render(<ImageControl />);
    for (const bad of ['javascript:alert(1)', 'https://example.com/a b.jpg', 'https://x.com/a.jpg")', 'data:image/svg+xml;base64,PHN2Zz4=']) {
      fireEvent.change(address(), { target: { value: bad } });
      fireEvent.keyDown(address(), { key: 'Enter' });
      expect(savedImage()).toBeUndefined();
      expect(screen.getByText(/without spaces or quotes/)).toBeTruthy();
      expect(address().getAttribute('aria-invalid')).toBe('true');
    }
    // Typing again clears the error.
    fireEvent.change(address(), { target: { value: 'https://example.com/ok.jpg' } });
    expect(screen.queryByText(/without spaces or quotes/)).toBeNull();
  });

  it('does not show an uploaded data URL in the address field', () => {
    setStore(withImage(), withImage(JPEG));
    render(<ImageControl />);
    expect(address().value).toBe('');
    expect(screen.getByRole('img', { name: 'Current sign-in picture' }).getAttribute('src')).toBe(JPEG);
  });

  it('removes the picture, saved as a removal over an admin picture', () => {
    const base = withImage(ADMIN);
    setStore(base);
    render(<ImageControl />);
    fireEvent.click(button('Remove picture'));
    expect(savedImage()).toBeUndefined();
    expect(diffConfig(base, useConfigStore.getState().config)).toEqual({ login: { image: null } });
    expect(button('Remove picture').disabled).toBe(true);
    expect(screen.getByText('No picture')).toBeTruthy();
  });

  it('resets to the admin picture and is disabled when it matches', () => {
    setStore(withImage(ADMIN), withImage(JPEG));
    render(<ImageControl />);
    expect(resetButton().disabled).toBe(false);
    fireEvent.click(resetButton());
    expect(savedImage()).toBe(ADMIN);
    expect(resetButton().disabled).toBe(true);
    expect(address().value).toBe(ADMIN);
  });

  it('shows a broken saved picture as not loadable', () => {
    setStore(withImage(), withImage('/gone.jpg'));
    render(<ImageControl />);
    fireEvent.error(screen.getByRole('img', { name: 'Current sign-in picture' }));
    expect(screen.getByText('This picture could not be loaded')).toBeTruthy();
  });

  it('saves a prepared upload', async () => {
    prepareImage.mockResolvedValue({ ok: true, dataUrl: JPEG, width: 10, height: 10 });
    const { container } = render(<ImageControl />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toBe('image/png,image/jpeg,image/webp,image/gif');
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(savedImage()).toBe(JPEG));
    expect(prepareImage).toHaveBeenCalledWith(file);
  });

  it('shows the upload error and saves nothing', async () => {
    prepareImage.mockResolvedValue({ ok: false, error: 'Choose a PNG, JPEG, WebP or GIF picture.' });
    const { container } = render(<ImageControl />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] } });
    expect((await screen.findByRole('alert')).textContent).toBe('Choose a PNG, JPEG, WebP or GIF picture.');
    expect(savedImage()).toBeUndefined();
  });

  it('puts the old picture back when the browser storage is full', async () => {
    setStore(withImage(), withImage(ADMIN));
    prepareImage.mockResolvedValue({ ok: true, dataUrl: JPEG, width: 10, height: 10 });
    const realSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (value.includes(JPEG)) throw new DOMException('full', 'QuotaExceededError');
      realSetItem.call(this, key, value);
    });
    const { container } = render(<ImageControl />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/no room left/);
    expect(savedImage()).toBe(ADMIN);
  });
});
