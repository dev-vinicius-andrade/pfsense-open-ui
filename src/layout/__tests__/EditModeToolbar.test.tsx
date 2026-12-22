import type { ComponentProps } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { EditModeToolbar } from '../EditModeToolbar';
import { useUiStore } from '@/stores/uiStore';

function renderToolbar(overrides: Partial<ComponentProps<typeof EditModeToolbar>> = {}) {
  const props = {
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    canUndo: false,
    canRedo: false,
    onCancel: vi.fn(),
    hasChanges: false,
    onReset: vi.fn(),
    onFitWidth: vi.fn(),
    onFitHeight: vi.fn(),
    onAlignLeft: vi.fn(),
    onAutoArrange: vi.fn(),
    ...overrides,
  };
  render(
    <ThemeProvider theme={createTheme()}>
      <EditModeToolbar {...props} />
    </ThemeProvider>,
  );
  return props;
}

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

beforeEach(() => {
  localStorage.clear();
  useUiStore.setState({ layoutEditMode: true });
});

describe('EditModeToolbar history and cancel', () => {
  it('disables Undo and Redo when there is nothing to step through', () => {
    renderToolbar();
    expect(button('Undo').disabled).toBe(true);
    expect(button('Redo').disabled).toBe(true);
  });

  it('enables Undo and Redo independently and calls their handlers', () => {
    const props = renderToolbar({ canUndo: true });
    expect(button('Undo').disabled).toBe(false);
    expect(button('Redo').disabled).toBe(true);
    fireEvent.click(button('Undo'));
    expect(props.onUndo).toHaveBeenCalledTimes(1);
  });

  it('enables Redo when it can redo', () => {
    const props = renderToolbar({ canRedo: true });
    expect(button('Redo').disabled).toBe(false);
    fireEvent.click(button('Redo'));
    expect(props.onRedo).toHaveBeenCalledTimes(1);
  });

  it('cancels without asking when the session made no changes', () => {
    const props = renderToolbar();
    fireEvent.click(button('Cancel'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks before discarding changes, and only discards on confirm', async () => {
    const props = renderToolbar({ hasChanges: true, canUndo: true });
    fireEvent.click(button('Cancel'));
    expect(screen.getByText('Discard changes made in this editing session?')).toBeTruthy();
    expect(props.onCancel).not.toHaveBeenCalled();
    fireEvent.click(button('Keep editing'));
    expect(props.onCancel).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(button('Cancel'));
    fireEvent.click(button('Discard'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it('Done leaves edit mode without cancelling', () => {
    const props = renderToolbar({ hasChanges: true });
    fireEvent.click(button('Done, exit edit mode'));
    expect(useUiStore.getState().layoutEditMode).toBe(false);
    expect(props.onCancel).not.toHaveBeenCalled();
  });
});
