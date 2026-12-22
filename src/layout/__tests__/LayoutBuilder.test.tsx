import { lazy } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useUiStore } from '@/stores/uiStore';
import { ThemeProvider, createTheme } from '@mui/material';
import { LayoutBuilder } from '../LayoutBuilder';
import { registerPanels } from '../panelRegistry';
import { isInstanceId } from '../panelInstances';
import { usePanelInstanceCommands } from '../panelInstanceCommands';
import type { PanelDefinition, PanelLayout } from '../types';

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

describe('LayoutBuilder panel instances', () => {
  const KEY = 'pfsense-layout-lb-inst';
  const base = {
    pageId: 'lb-inst',
    version: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    snapGridSize: 16,
    updatedAt: 1,
    panels: [{ id: 'p1', x: 0, y: 0, width: 400, height: 200, visible: true }],
  };
  const stored = JSON.stringify(base);
  const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
  const instanceNodes = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>('[data-layout-panel-id]')).filter((el) =>
      isInstanceId(el.dataset.layoutPanelId ?? ''),
    );

  /** Shows the ids it was rendered with, and drives the instance commands of its LayoutBuilder. */
  function CommandsPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
    const commands = usePanelInstanceCommands();
    const ownId = layout?.id ?? '';
    return (
      <div>
        <span>{`body ${panelId} ${ownId}`}</span>
        <button type="button" onClick={() => commands?.addInstance('lb-inst:p1', 'Panel One copy')}>
          {`Duplicate ${ownId}`}
        </button>
        {isInstanceId(ownId) && (
          <button type="button" onClick={() => commands?.removeInstance(ownId)}>
            {`Remove ${ownId}`}
          </button>
        )}
      </div>
    );
  }

  const commandsPanel: PanelDefinition = {
    ...panel,
    component: lazy(() => Promise.resolve({ default: CommandsPanel })),
  };

  beforeEach(() => {
    registerPanels('lb-inst', [commandsPanel]);
    useUiStore.setState({ layoutEditMode: false });
  });

  it('adds a copy of a panel as one undo step, and redo puts it back', async () => {
    localStorage.setItem(KEY, stored);
    useUiStore.setState({ layoutEditMode: true });
    try {
      const { container } = render(ui('lb-inst'));
      fireEvent.click(await screen.findByRole('button', { name: 'Duplicate p1' }));

      // The copy renders the source component with the source panel id and its own layout.
      expect(await screen.findByText(/^body p1 inst-/)).toBeTruthy();
      expect(instanceNodes(container)).toHaveLength(1);
      expect(screen.getByText('Panel One copy')).toBeTruthy();
      const afterAdd = localStorage.getItem(KEY);
      expect(JSON.parse(afterAdd ?? '{}').instances).toHaveLength(1);

      fireEvent.click(button('Undo'));
      expect(localStorage.getItem(KEY)).toBe(stored);
      expect(instanceNodes(container)).toHaveLength(0);
      expect(screen.queryByText(/^body p1 inst-/)).toBeNull();

      fireEvent.click(button('Redo'));
      expect(localStorage.getItem(KEY)).toBe(afterAdd);
      expect(instanceNodes(container)).toHaveLength(1);
      expect(await screen.findByText(/^body p1 inst-/)).toBeTruthy();
    } finally {
      useUiStore.setState({ layoutEditMode: false });
    }
  });

  it('removes a copy as one undo step, and Cancel discards the whole session', async () => {
    localStorage.setItem(KEY, stored);
    render(ui('lb-inst'));
    act(() => useUiStore.setState({ layoutEditMode: true }));

    fireEvent.click(await screen.findByRole('button', { name: 'Duplicate p1' }));
    const remove = await screen.findByRole('button', { name: /^Remove inst-/ });
    fireEvent.click(remove);
    expect(screen.queryByText(/^body p1 inst-/)).toBeNull();
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}').instances).toBeUndefined();

    fireEvent.click(button('Undo'));
    expect(await screen.findByText(/^body p1 inst-/)).toBeTruthy();

    fireEvent.click(button('Cancel'));
    fireEvent.click(button('Discard'));
    expect(localStorage.getItem(KEY)).toBe(stored);
    expect(screen.queryByText(/^body p1 inst-/)).toBeNull();
  });

  it('Reset to Default takes the copies off the page', async () => {
    localStorage.setItem(KEY, stored);
    useUiStore.setState({ layoutEditMode: true });
    try {
      const { container } = render(ui('lb-inst'));
      fireEvent.click(await screen.findByRole('button', { name: 'Duplicate p1' }));
      expect(instanceNodes(container)).toHaveLength(1);

      fireEvent.click(button('Reset to Default'));
      fireEvent.click(button('Reset'));
      expect(localStorage.getItem(KEY)).toBeNull();
      expect(instanceNodes(container)).toHaveLength(0);
    } finally {
      useUiStore.setState({ layoutEditMode: false });
    }
  });

  it('renders stored instances outside edit mode, with a placeholder for a deleted custom widget', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        ...base,
        instances: [
          { id: 'inst-copy', ref: 'lb-inst:p1' },
          { id: 'inst-gone', ref: 'widget:deleted-widget' },
          { id: 'inst-unknown', ref: 'lb-inst:no-such-panel' },
        ],
        panels: [
          ...base.panels,
          { id: 'inst-copy', x: 0, y: 216, width: 400, height: 200, visible: true },
          { id: 'inst-gone', x: 0, y: 432, width: 400, height: 200, visible: true },
          { id: 'inst-unknown', x: 0, y: 648, width: 400, height: 200, visible: true },
        ],
      }),
    );
    render(ui('lb-inst'));
    expect(await screen.findByText('body p1 inst-copy')).toBeTruthy();
    expect(await screen.findByText('This custom widget no longer exists in UI Preferences > Custom Widgets.')).toBeTruthy();
    // Header titles: the original and its copy, and the removed widget (header + placeholder text).
    expect(screen.getAllByText('Panel One')).toHaveLength(2);
    expect(screen.getAllByText('Widget removed')).toHaveLength(2);
    // The instance whose panel does not exist renders nothing.
    expect(screen.getAllByText(/^body p1/)).toHaveLength(2);
  });
});
