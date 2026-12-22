import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useGlobalShortcuts } from '../useGlobalShortcuts';
import { useShortcutBindingsStore } from '../bindingsStore';
import { useShortcutsStore } from '../shortcutsStore';
import { GO_PREFIX_ID } from '../shortcutDefinitions';
import { GoShortcutHint } from '../KeyboardShortcutsDialog';
import { useCommandPalette } from '@/hooks/useCommandPalette';

function LocationProbe() {
  return <div data-testid="location">{useLocation().pathname}</div>;
}

function Shell({ openSearch, toggleNav }: { openSearch: () => void; toggleNav: () => void }) {
  useGlobalShortcuts({ openSearch, toggleNav });
  return (
    <>
      <LocationProbe />
      <GoShortcutHint />
    </>
  );
}

function renderShell() {
  const openSearch = vi.fn();
  const toggleNav = vi.fn();
  render(
    <MemoryRouter initialEntries={['/somewhere']}>
      <Routes>
        <Route path="*" element={<Shell openSearch={openSearch} toggleNav={toggleNav} />} />
      </Routes>
    </MemoryRouter>,
  );
  return { openSearch, toggleNav };
}

const keyDown = (key: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key, ...init });

beforeEach(() => {
  localStorage.clear();
  useShortcutBindingsStore.getState().reload();
  useShortcutsStore.setState({ enabled: true, goPending: false, pendingPrefix: null, dialogOpen: false });
});

describe('useGlobalShortcuts with changed bindings', () => {
  it('uses the new key at once and no longer reacts to the old one', () => {
    const { openSearch, toggleNav } = renderShell();
    keyDown('/');
    expect(openSearch).toHaveBeenCalledTimes(1);

    act(() => {
      useShortcutBindingsStore.getState().setBinding('search', 'q');
      useShortcutBindingsStore.getState().setBinding('toggleNav', 'mod+b');
    });
    keyDown('/');
    expect(openSearch).toHaveBeenCalledTimes(1);
    keyDown('q');
    expect(openSearch).toHaveBeenCalledTimes(2);
    keyDown('[');
    expect(toggleNav).not.toHaveBeenCalled();
    keyDown('b', { ctrlKey: true });
    expect(toggleNav).toHaveBeenCalledTimes(1);
  });

  it('navigates with a changed prefix and target letter, and the hint lists them', () => {
    act(() => {
      useShortcutBindingsStore.getState().setBinding(GO_PREFIX_ID, 'h');
      useShortcutBindingsStore.getState().setBinding('go.firewall', 'h w');
    });
    renderShell();
    act(() => {
      keyDown('h');
    });
    expect(useShortcutsStore.getState().pendingPrefix).toBe('h');
    const hint = screen.getByRole('alert');
    expect(hint.textContent).toContain('h… then');
    expect(hint.textContent).toContain('w');
    act(() => {
      keyDown('w');
    });
    expect(screen.getByTestId('location').textContent).toBe('/firewall');
    expect(useShortcutsStore.getState().pendingPrefix).toBeNull();
  });
});

describe('useCommandPalette with a changed binding', () => {
  const wrapper = ({ children }: { children: ReactNode }) => <>{children}</>;

  it('toggles on the new Ctrl/Cmd chord, even while typing, and not on the old one', () => {
    act(() => useShortcutBindingsStore.getState().setBinding('searchPalette', 'mod+p'));
    const { result } = renderHook(() => useCommandPalette(), { wrapper });
    act(() => {
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    });
    expect(result.current.open).toBe(false);
    const input = document.createElement('input');
    document.body.append(input);
    act(() => {
      fireEvent.keyDown(input, { key: 'p', metaKey: true });
    });
    expect(result.current.open).toBe(true);
    input.remove();
  });

  it('leaves a bare-key palette binding to the global shortcuts', () => {
    act(() => useShortcutBindingsStore.getState().setBinding('searchPalette', 'k'));
    const { result } = renderHook(() => useCommandPalette(), { wrapper });
    act(() => {
      fireEvent.keyDown(document, { key: 'k' });
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    });
    expect(result.current.open).toBe(false);
  });
});
