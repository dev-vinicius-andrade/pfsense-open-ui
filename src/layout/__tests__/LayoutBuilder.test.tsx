import { lazy } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useUiStore } from '@/stores/uiStore';
import { ThemeProvider, createTheme } from '@mui/material';
import { LayoutBuilder } from '../LayoutBuilder';
import { registerPanels } from '../panelRegistry';
import type { PanelDefinition } from '../types';

const panel: PanelDefinition = {
  id: 'p1',
  title: 'Panel One',
  description: '',
  component: lazy(() => Promise.resolve({ default: () => <div>panel-one-body</div> })),
  defaultLayout: { x: 0, y: 0, width: 400, height: 200 },
  category: 'test',
};

const ui = (pageId: string) => (
  <ThemeProvider theme={createTheme()}>
    <LayoutBuilder pageId={pageId}>
      <div>fallback-content</div>
    </LayoutBuilder>
  </ThemeProvider>
);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  registerPanels('lb-with-panels', [panel]);
});

describe('LayoutBuilder', () => {
  it('renders children when the page has no registered panels', () => {
    render(ui('lb-none'));
    expect(screen.getByText('fallback-content')).toBeTruthy();
  });

  it('survives one instance moving from a page without panels to one with panels', () => {
    const { rerender } = render(ui('lb-none'));
    expect(screen.getByText('fallback-content')).toBeTruthy();
    rerender(ui('lb-with-panels'));
    expect(screen.queryByText('fallback-content')).toBeNull();
  });

  it('survives moving from a page with panels to one without', () => {
    const { rerender } = render(ui('lb-with-panels'));
    rerender(ui('lb-none'));
    expect(screen.getByText('fallback-content')).toBeTruthy();
  });

  it('adds a hidden panel from the Add widget gallery and keeps the gallery open', () => {
    const hidden: PanelDefinition = { ...panel, id: 'p2', title: 'Panel Two' };
    registerPanels('lb-gallery', [panel, hidden]);
    localStorage.setItem(
      'pfsense-layout-lb-gallery',
      JSON.stringify({
        pageId: 'lb-gallery',
        version: 2,
        canvasWidth: 1200,
        canvasHeight: 800,
        snapGridSize: 16,
        updatedAt: 1,
        panels: [
          { id: 'p1', x: 0, y: 0, width: 400, height: 200, visible: true },
          { id: 'p2', x: 0, y: 240, width: 400, height: 200, visible: false },
        ],
      }),
    );
    useUiStore.setState({ layoutEditMode: true });
    try {
      const { container } = render(ui('lb-gallery'));
      expect(container.querySelector('[data-layout-panel-id="p2"]')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Add widget' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add Panel Two' }));
      expect(container.querySelector('[data-layout-panel-id="p2"]')).not.toBeNull();
      expect(screen.getByRole('dialog', { name: 'Add widget' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Add Panel Two' })).toBeNull();
    } finally {
      useUiStore.setState({ layoutEditMode: false });
    }
  });
});

describe('LayoutBuilder editing session', () => {
  const KEY = 'pfsense-layout-lb-session';
  const stored = JSON.stringify({
    pageId: 'lb-session',
    version: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    snapGridSize: 16,
    updatedAt: 1,
    panels: [{ id: 'p1', x: 40, y: 0, width: 400, height: 200, visible: true }],
  });
  const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

  beforeEach(() => {
    registerPanels('lb-session', [panel]);
    useUiStore.setState({ layoutEditMode: false });
  });

  it('Cancel restores the layout stored when editing began', () => {
    localStorage.setItem(KEY, stored);
    render(ui('lb-session'));
    act(() => useUiStore.setState({ layoutEditMode: true }));

    fireEvent.click(button('Fit width'));
    expect(localStorage.getItem(KEY)).not.toBe(stored);
    expect(button('Undo').disabled).toBe(false);

    fireEvent.click(button('Cancel'));
    fireEvent.click(button('Discard'));
    expect(localStorage.getItem(KEY)).toBe(stored);
    expect(useUiStore.getState().layoutEditMode).toBe(false);
  });

  it('Cancel removes the saved layout when none existed before editing', () => {
    useUiStore.setState({ layoutEditMode: true });
    render(ui('lb-session'));
    fireEvent.click(button('Fit height'));
    expect(localStorage.getItem(KEY)).not.toBeNull();

    fireEvent.click(button('Cancel'));
    fireEvent.click(button('Discard'));
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('undoes and redoes changes, including from the keyboard', () => {
    localStorage.setItem(KEY, stored);
    useUiStore.setState({ layoutEditMode: true });
    render(ui('lb-session'));

    fireEvent.click(button('Fit width'));
    const afterFit = localStorage.getItem(KEY);
    fireEvent.click(button('Undo'));
    expect(localStorage.getItem(KEY)).toBe(stored);
    expect(button('Undo').disabled).toBe(true);
    expect(button('Redo').disabled).toBe(false);

    fireEvent.click(button('Redo'));
    expect(localStorage.getItem(KEY)).toBe(afterFit);

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(localStorage.getItem(KEY)).toBe(stored);
    fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(localStorage.getItem(KEY)).toBe(afterFit);
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(localStorage.getItem(KEY)).toBe(afterFit);
    useUiStore.setState({ layoutEditMode: false });
  });

  it('makes Reset to Default undoable without reloading', async () => {
    localStorage.setItem(KEY, stored);
    useUiStore.setState({ layoutEditMode: true });
    render(ui('lb-session'));

    fireEvent.click(button('Reset to Default'));
    fireEvent.click(button('Reset'));
    expect(localStorage.getItem(KEY)).toBeNull();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(button('Undo'));
    expect(localStorage.getItem(KEY)).toBe(stored);
    useUiStore.setState({ layoutEditMode: false });
  });

  it('Done keeps the session changes', () => {
    localStorage.setItem(KEY, stored);
    useUiStore.setState({ layoutEditMode: true });
    render(ui('lb-session'));
    fireEvent.click(button('Fit width'));
    const afterFit = localStorage.getItem(KEY);
    fireEvent.click(button('Done, exit edit mode'));
    expect(localStorage.getItem(KEY)).toBe(afterFit);
    expect(localStorage.getItem(KEY)).not.toBe(stored);
  });
});
