import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { StarterDefinition } from '@/packs/starters/types';

const { starters, starterToTomlMock, applyPackMock } = vi.hoisted(() => {
  const make = (id: 'specialist' | 'homelab' | 'junior', name: string): StarterDefinition => ({
    id,
    name,
    tagline: `${name} tagline`,
    audience: `${name} audience text.`,
    highlights: [`${name} highlight one`, `${name} highlight two`],
    note: id === 'junior' ? 'Hiding pages is focus, not security.' : undefined,
    pack: {
      pack: { formatVersion: 1, name },
      layouts: { dashboard: { pageId: 'dashboard', panels: [] } as never, firewall: { pageId: 'firewall', panels: [] } as never },
      customPages:
        id === 'specialist'
          ? [
              { id: 'triage', title: 'Triage', icon: 'Dashboard', slug: 'triage' },
              { id: 'tunnels', title: 'Tunnels', icon: 'Dashboard', slug: 'tunnels', parent: 'vpn' },
            ]
          : [],
      preferences: { layout: { density: 'compact', preset: 'enterprise' } },
      views: { dashboard: [{ name: 'Incident', layout: { pageId: 'dashboard', panels: [] } as never }] },
    },
  });
  return {
    starters: [make('specialist', 'Firewall specialist'), make('homelab', 'Home lab'), make('junior', 'Junior admin')],
    starterToTomlMock: vi.fn((def: StarterDefinition) => `[pack]\nname = "${def.pack.pack.name}"\n`),
    applyPackMock: vi.fn(() => ({ layouts: 2, customPages: 2, views: 1, preferencesApplied: ['layout.density'] })),
  };
});

vi.mock('@/packs/starters', () => ({ STARTERS: starters }));
vi.mock('@/packs/starterToml', () => ({ starterToToml: starterToTomlMock }));
vi.mock('@/packs/packImport', () => ({ applyPack: applyPackMock }));

import { StartersTab } from '../StartersTab';
import { STARTER_PROMPT_KEY } from '../starterHelpers';

function renderTab() {
  return render(
    <MemoryRouter initialEntries={['/ui-preferences?tab=starters']}>
      <Routes>
        <Route path="/ui-preferences" element={<StartersTab />} />
        <Route path="/dashboard" element={<div>Dashboard page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const card = (name: string) => screen.getByRole('region', { name });

beforeEach(() => {
  localStorage.clear();
  starterToTomlMock.mockClear();
  applyPackMock.mockClear();
});

describe('StartersTab', () => {
  it('renders one labelled card per starter with highlights and chips', () => {
    renderTab();
    expect(screen.getByRole('heading', { name: 'Starter setups' })).toBeTruthy();
    expect(screen.getAllByRole('region')).toHaveLength(3);
    const specialist = card('Firewall specialist');
    expect(within(specialist).getByText('Firewall specialist highlight one')).toBeTruthy();
    expect(within(specialist).getByText('Compact · Enterprise')).toBeTruthy();
    expect(within(specialist).getByText('2 pages')).toBeTruthy();
    expect(within(specialist).getByText('1 view')).toBeTruthy();
  });

  it('previews details with custom page paths, the note and the TOML from starterToToml', () => {
    renderTab();
    fireEvent.click(within(card('Firewall specialist')).getByRole('button', { name: 'Preview details of Firewall specialist' }));
    const dialog = screen.getByRole('dialog', { name: 'Firewall specialist' });
    expect(starterToTomlMock).toHaveBeenCalledWith(starters[0]);
    expect(within(dialog).getByLabelText('Firewall specialist TOML preview').textContent).toContain(
      'name = "Firewall specialist"',
    );
    expect(within(dialog).getByText('/p/triage')).toBeTruthy();
    expect(within(dialog).getByText('/vpn/tunnels')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Download Firewall specialist as .toml' })).toBeTruthy();
  });

  it('shows the starter note as an alert in the preview', () => {
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Preview details of Junior admin' }));
    const dialog = screen.getByRole('dialog', { name: 'Junior admin' });
    expect(within(dialog).getByText('Hiding pages is focus, not security.')).toBeTruthy();
  });

  it('merges only after confirmation and reports the summary', async () => {
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Merge Firewall specialist into my setup' }));
    expect(applyPackMock).not.toHaveBeenCalled();
    const confirm = screen.getByRole('dialog', { name: 'Merge Firewall specialist into your setup?' });
    expect(within(confirm).getByText(/existing layouts, pages and views stay/)).toBeTruthy();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Merge' }));

    expect(applyPackMock).toHaveBeenCalledWith(starters[0].pack, 'merge');
    expect(screen.getByText(/Applied Firewall specialist: 2 layouts, 2 pages, 1 view, 1 preference/)).toBeTruthy();
    expect(localStorage.getItem(STARTER_PROMPT_KEY)).toBe('specialist');

    // The closing dialog keeps the page aria-hidden until its exit transition ends.
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard' }));
    expect(screen.getByText('Dashboard page')).toBeTruthy();
  });

  it('replaces after confirmation, explaining what is overwritten', () => {
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Replace my setup with Home lab' }));
    const confirm = screen.getByRole('dialog', { name: 'Replace your setup with Home lab?' });
    expect(within(confirm).getByText(/All your saved page layouts and custom pages are removed/)).toBeTruthy();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Replace' }));
    expect(applyPackMock).toHaveBeenCalledWith(starters[1].pack, 'replace');
  });

  it('cancelling the confirmation applies nothing', () => {
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Replace my setup with Home lab' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(applyPackMock).not.toHaveBeenCalled();
  });

  it('shows an apply error', () => {
    applyPackMock.mockImplementationOnce(() => {
      throw new Error('storage full');
    });
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Merge Junior admin into my setup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect(screen.getByText('Could not apply Junior admin: storage full')).toBeTruthy();
    expect(localStorage.getItem(STARTER_PROMPT_KEY)).toBeNull();
  });
});
