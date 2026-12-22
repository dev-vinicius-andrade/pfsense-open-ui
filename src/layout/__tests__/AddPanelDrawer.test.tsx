import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { AddPanelDrawer } from '../AddPanelDrawer';
import type { PanelDefinition, PanelLayout } from '../types';

function panel(id: string, title: string, category: string, visible: boolean, description = '') {
  const definition: PanelDefinition = {
    id,
    title,
    description,
    component: null as unknown as PanelDefinition['component'],
    defaultLayout: { x: 0, y: 0, width: 100, height: 100 },
    category,
  };
  const layout: PanelLayout = { id, x: 0, y: 0, width: 100, height: 100, visible };
  return { definition, layout };
}

const panels = [
  panel('gateways', 'Gateways', 'network', true, 'Gateway monitoring status'),
  panel('interfaces', 'Interfaces', 'network', false, 'Interface status and traffic'),
  panel('services', 'Services', 'services', false, 'Running services status'),
];

function renderDrawer(onAddPanel = vi.fn(), list = panels) {
  render(
    <ThemeProvider theme={createTheme()}>
      <AddPanelDrawer open onClose={() => {}} panels={list} onAddPanel={onAddPanel} />
    </ThemeProvider>,
  );
  return onAddPanel;
}

describe('AddPanelDrawer', () => {
  it('lists hidden panels with Add buttons and visible ones without', () => {
    renderDrawer();
    expect(screen.getByRole('button', { name: 'Add Interfaces' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add Services' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Gateways' })).toBeNull();
    const gateways = screen.getByRole('listitem', { name: 'Gateways' });
    expect(within(gateways).getByText('Visible')).toBeTruthy();
  });

  it('focuses the search box when opened', () => {
    renderDrawer();
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search widgets' }));
  });

  it('narrows the list as the user types', () => {
    renderDrawer();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search widgets' }), { target: { value: 'traffic' } });
    expect(screen.getByRole('button', { name: 'Add Interfaces' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Services' })).toBeNull();
    expect(screen.queryByRole('listitem', { name: 'Gateways' })).toBeNull();
  });

  it('filters by category chip', () => {
    renderDrawer();
    fireEvent.click(screen.getByRole('button', { name: 'Services' }));
    expect(screen.getByRole('button', { name: 'Add Services' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Interfaces' })).toBeNull();
  });

  it('shows an empty state for no matches and clears the filters', () => {
    renderDrawer();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search widgets' }), { target: { value: 'zzz' } });
    expect(screen.getByText('No widgets match your search.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(screen.getByRole('button', { name: 'Add Services' })).toBeTruthy();
  });

  it('says so when every panel is already showing', () => {
    renderDrawer(vi.fn(), [panels[0]]);
    expect(screen.getByText('Every widget on this page is already showing.')).toBeTruthy();
  });

  it('calls onAddPanel with the panel id and stays open', () => {
    const onAddPanel = renderDrawer();
    fireEvent.click(screen.getByRole('button', { name: 'Add Services' }));
    expect(onAddPanel).toHaveBeenCalledWith('services');
    expect(screen.getByRole('dialog', { name: 'Add widget' })).toBeTruthy();
  });
});
