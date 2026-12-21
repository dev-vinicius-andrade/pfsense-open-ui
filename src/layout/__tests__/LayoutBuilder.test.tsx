import { lazy } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
});
