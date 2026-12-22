import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ShortcutBindingsEditor } from '../ShortcutBindingsEditor';
import { SHORTCUT_BINDINGS_KEY, useShortcutBindingsStore } from '@/shortcuts/bindingsStore';
import { useShortcutsStore } from '@/shortcuts/shortcutsStore';
import { CAPTURE_SEQUENCE_PAUSE_MS, GO_PREFIX_ID } from '@/shortcuts/shortcutDefinitions';

const effective = () => useShortcutBindingsStore.getState().effective;
const status = () => screen.getByRole('status');

/** The row of a shortcut, found by its action label. */
function row(label: string) {
  return screen.getByRole('rowheader', { name: label }).closest('tr') as HTMLElement;
}

function startChange(name: string) {
  const button = screen.getByRole('button', { name: `Change ${name}` });
  fireEvent.click(button);
  return screen.getByRole('button', { name: `Cancel changing ${name}` });
}

beforeEach(() => {
  localStorage.clear();
  useShortcutBindingsStore.getState().reload();
  useShortcutsStore.setState({ enabled: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ShortcutBindingsEditor', () => {
  it('lists every shortcut with its keys', () => {
    render(<ShortcutBindingsEditor />);
    expect(within(row('Search pages and settings')).getByText('/')).toBeTruthy();
    const palette = row('Search pages and settings (alternative)');
    expect(within(palette).getByText('K')).toBeTruthy();
    const dashboard = row('Dashboard');
    expect(within(dashboard).getByText('G')).toBeTruthy();
    expect(within(dashboard).getByText('then')).toBeTruthy();
  });

  it('records a key combination and saves it at once', () => {
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Search pages and settings');
    expect(document.activeElement).toBe(capture);
    expect(status().textContent).toContain('Press the new keys for Search pages and settings');
    expect(within(row('Search pages and settings')).getByText('Press the new keys… (Esc cancels)')).toBeTruthy();

    fireEvent.keyDown(capture, { key: 'Control', ctrlKey: true }); // modifier alone: keep waiting
    fireEvent.keyDown(capture, { key: 'j', ctrlKey: true });
    expect(effective().search).toBe('mod+j');
    expect(JSON.parse(localStorage.getItem(SHORTCUT_BINDINGS_KEY)!)).toEqual({ search: 'mod+j' });
    expect(status().textContent).toMatch(/Search pages and settings is now (Ctrl|Cmd)\+J\./);
    expect(screen.getByRole('button', { name: 'Change Search pages and settings' })).toBeTruthy();
  });

  it('records a two-step sequence from two bare keys', () => {
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Show keyboard shortcuts');
    fireEvent.keyDown(capture, { key: 'g' });
    expect(status().textContent).toContain('Press a second key');
    expect(effective().help).toBe('?');
    fireEvent.keyDown(capture, { key: 'h' });
    expect(effective().help).toBe('g h');
  });

  it('keeps a bare key on its own after the pause', () => {
    vi.useFakeTimers();
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Show keyboard shortcuts');
    fireEvent.keyDown(capture, { key: 'h' });
    act(() => {
      vi.advanceTimersByTime(CAPTURE_SEQUENCE_PAUSE_MS - 1);
    });
    expect(effective().help).toBe('?');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(effective().help).toBe('h');
  });

  it('the go-to prefix takes a single key at once', () => {
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Go-to prefix');
    fireEvent.keyDown(capture, { key: 'h' });
    expect(effective()[GO_PREFIX_ID]).toBe('h');
    expect(effective()['go.dashboard']).toBe('h d');
  });

  it('Esc cancels without changing anything; the key does not reach the page', () => {
    const pageHandler = vi.fn();
    window.addEventListener('keydown', pageHandler);
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Show keyboard shortcuts');
    fireEvent.keyDown(capture, { key: 'g' });
    fireEvent.keyDown(capture, { key: 'Escape' });
    expect(effective().help).toBe('?');
    expect(status().textContent).toBe('Change cancelled.');
    expect(pageHandler).not.toHaveBeenCalled();
    window.removeEventListener('keydown', pageHandler);
  });

  it('leaving the button cancels the recording', () => {
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Show keyboard shortcuts');
    fireEvent.blur(capture);
    expect(screen.getByRole('button', { name: 'Change Show keyboard shortcuts' })).toBeTruthy();
  });

  it('leaving the button while a first key waits keeps the old keys', () => {
    vi.useFakeTimers();
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Search pages and settings');
    fireEvent.keyDown(capture, { key: 'q' });
    fireEvent.blur(capture);
    act(() => {
      vi.advanceTimersByTime(CAPTURE_SEQUENCE_PAUSE_MS);
    });
    expect(effective().search).toBe('/');
  });

  it('shows the clash after the pause with Swap and Unbind', () => {
    vi.useFakeTimers();
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Search pages and settings');
    fireEvent.keyDown(capture, { key: 'e' });
    act(() => {
      vi.advanceTimersByTime(CAPTURE_SEQUENCE_PAUSE_MS);
    });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('E is already used by "Start or finish customizing this page".');
    expect(effective().search).toBe('/');

    fireEvent.click(within(alert).getByRole('button', { name: 'Swap' }));
    expect(effective().search).toBe('e');
    expect(effective().toggleEdit).toBe('/');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('can unbind the other shortcut instead', () => {
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Collapse or expand the sidebar');
    fireEvent.keyDown(capture, { key: 'k', ctrlKey: true });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('is already used by "Search pages and settings (alternative)"');
    fireEvent.click(within(alert).getByRole('button', { name: 'Unbind Search pages and settings (alternative)' }));
    expect(effective().toggleNav).toBe('mod+k');
    expect(effective().searchPalette).toBeNull();
  });

  it('refuses a reserved key', () => {
    render(<ShortcutBindingsEditor />);
    const capture = startChange('Show keyboard shortcuts');
    fireEvent.keyDown(capture, { key: 'Escape', shiftKey: true });
    expect(screen.getByRole('alert').textContent).toContain('Esc and Tab are reserved');
    expect(effective().help).toBe('?');
  });

  it('unbinds, resets one and resets all', () => {
    render(<ShortcutBindingsEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'Unbind Show keyboard shortcuts' }));
    expect(effective().help).toBeNull();
    expect(within(row('Show keyboard shortcuts')).getByText('Not set')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Change Show keyboard shortcuts' }));

    fireEvent.click(screen.getByRole('button', { name: 'Reset Show keyboard shortcuts' }));
    expect(effective().help).toBe('?');
    expect((screen.getByRole('button', { name: 'Reset Show keyboard shortcuts' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Unbind Go-to prefix' }));
    expect(effective()['go.nat']).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all' }));
    expect(effective()['go.nat']).toBe('g n');
    expect(localStorage.getItem(SHORTCUT_BINDINGS_KEY)).toBeNull();
    expect(status().textContent).toBe('All shortcuts are back to their defaults.');
  });

  it('offers to turn shortcuts back on when they are off', () => {
    useShortcutsStore.setState({ enabled: false });
    render(<ShortcutBindingsEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(useShortcutsStore.getState().enabled).toBe(true);
  });
});
