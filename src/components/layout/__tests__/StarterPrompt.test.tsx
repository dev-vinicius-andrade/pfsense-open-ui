import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { StarterDefinition } from '@/packs/starters/types';

const { starters, applyPackMock } = vi.hoisted(() => {
  const make = (id: 'specialist' | 'homelab' | 'junior', name: string): StarterDefinition => ({
    id,
    name,
    tagline: `${name} tagline`,
    audience: '',
    highlights: [],
    pack: { pack: { formatVersion: 1, name }, layouts: {} },
  });
  return {
    starters: [make('specialist', 'Firewall specialist'), make('homelab', 'Home lab'), make('junior', 'Junior admin')],
    applyPackMock: vi.fn(() => ({ layouts: 1, customPages: 0, views: 0, preferencesApplied: [] })),
  };
});

vi.mock('@/packs/starters', () => ({ STARTERS: starters }));
vi.mock('@/packs/packImport', () => ({ applyPack: applyPackMock }));

import { StarterPrompt } from '@/components/StarterPrompt';
import { STARTER_PROMPT_KEY } from '@/pages/settings/starterHelpers';
import { useAuthStore } from '@/auth/authStore';
import { useUiStore } from '@/stores/uiStore';

const TITLE = 'How do you use your firewall?';

function renderPrompt(onApplied = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<StarterPrompt onApplied={onApplied} />} />
        <Route path="/ui-preferences" element={<div>UI Preferences page</div>} />
      </Routes>
    </MemoryRouter>,
  );
  return onApplied;
}

beforeEach(() => {
  localStorage.clear();
  applyPackMock.mockClear();
  useAuthStore.setState({ isAuthenticated: true, token: 't' });
  useUiStore.setState({ layoutEditMode: false });
});

describe('StarterPrompt visibility', () => {
  it('shows to a fresh authenticated user with the three starters', () => {
    renderPrompt();
    const dialog = screen.getByRole('dialog', { name: TITLE });
    expect(within(dialog).getAllByRole('region')).toHaveLength(3);
    expect(within(dialog).getByText('Home lab tagline')).toBeTruthy();
  });

  it('stays hidden when any layout is saved', () => {
    localStorage.setItem('pfsense-layout-dashboard', '{"panels":[]}');
    renderPrompt();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays hidden after it was dismissed or a starter was applied', () => {
    localStorage.setItem(STARTER_PROMPT_KEY, 'dismissed');
    const { unmount } = render(
      <MemoryRouter>
        <StarterPrompt />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    localStorage.setItem(STARTER_PROMPT_KEY, 'homelab');
    renderPrompt();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays hidden when signed out or while editing a layout', () => {
    useAuthStore.setState({ isAuthenticated: false });
    const { unmount } = render(
      <MemoryRouter>
        <StarterPrompt />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    useAuthStore.setState({ isAuthenticated: true });
    useUiStore.setState({ layoutEditMode: true });
    renderPrompt();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('StarterPrompt decisions', () => {
  it('applies the chosen starter with merge and remembers it', () => {
    const onApplied = renderPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Apply the Home lab setup' }));
    expect(applyPackMock).toHaveBeenCalledWith(starters[1].pack, 'merge');
    expect(localStorage.getItem(STARTER_PROMPT_KEY)).toBe('homelab');
    expect(onApplied).toHaveBeenCalledOnce();
  });

  it('remembers Not now', () => {
    renderPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(localStorage.getItem(STARTER_PROMPT_KEY)).toBe('dismissed');
    expect(applyPackMock).not.toHaveBeenCalled();
  });

  it('Browse in UI Preferences opens the Starters tab and remembers the choice', () => {
    renderPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Browse in UI Preferences' }));
    expect(screen.getByText('UI Preferences page')).toBeTruthy();
    expect(localStorage.getItem(STARTER_PROMPT_KEY)).toBe('dismissed');
  });

  it('keeps the dialog open and shows the error when applying fails', () => {
    applyPackMock.mockImplementationOnce(() => {
      throw new Error('bad pack');
    });
    renderPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Apply the Junior admin setup' }));
    expect(screen.getByText('Could not apply Junior admin: bad pack')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: TITLE })).toBeTruthy();
    expect(localStorage.getItem(STARTER_PROMPT_KEY)).toBeNull();
  });
});
