import { describe, it, expect } from 'vitest';
import {
  COALESCE_MS,
  canRedo,
  canUndo,
  createHistory,
  historyShortcut,
  isEditableTarget,
  recordChange,
  redo,
  undo,
} from '../editHistory';

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
});

describe('editHistory', () => {
  it('starts with nothing to undo or redo', () => {
    const h = createHistory('a');
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });

  it('records separate changes as separate undo steps', () => {
    let h = createHistory('a');
    h = recordChange(h, 'b', { now: 0 });
    h = recordChange(h, 'c', { now: COALESCE_MS + 1 });
    expect(h.past).toEqual(['a', 'b']);
    h = undo(h);
    expect(h.present).toBe('b');
    h = undo(h);
    expect(h.present).toBe('a');
    expect(canUndo(h)).toBe(false);
    h = redo(h);
    h = redo(h);
    expect(h.present).toBe('c');
    expect(canRedo(h)).toBe(false);
  });

  it('coalesces a burst of changes within the quiet window into one step', () => {
    let h = createHistory('a');
    h = recordChange(h, 'b', { now: 1000 });
    h = recordChange(h, 'c', { now: 1000 + COALESCE_MS - 1 });
    // The window slides: measured from the last change, not the first.
    h = recordChange(h, 'd', { now: 1000 + 2 * COALESCE_MS - 2 });
    expect(h.past).toEqual(['a']);
    expect(h.present).toBe('d');
    expect(undo(h).present).toBe('a');
  });

  it('never merges discrete changes, nor merges the next change into one', () => {
    let h = createHistory('a');
    h = recordChange(h, 'b', { now: 0 });
    h = recordChange(h, 'c', { now: 10, coalesce: false });
    h = recordChange(h, 'd', { now: 20 });
    expect(h.past).toEqual(['a', 'b', 'c']);
  });

  it('starts a new step after undo even inside the window', () => {
    let h = createHistory('a');
    h = recordChange(h, 'b', { now: 0 });
    h = recordChange(h, 'c', { now: COALESCE_MS + 1 });
    h = undo(h);
    h = recordChange(h, 'x', { now: COALESCE_MS + 2 });
    expect(h.past).toEqual(['a', 'b']);
    expect(h.present).toBe('x');
  });

  it('drops the redo stack when a new change is recorded', () => {
    let h = createHistory('a');
    h = recordChange(h, 'b', { now: 0, coalesce: false });
    h = undo(h);
    expect(canRedo(h)).toBe(true);
    h = recordChange(h, 'c', { now: 1, coalesce: false });
    expect(canRedo(h)).toBe(false);
    expect(h.future).toEqual([]);
  });

  it('ignores a change equal to the present value', () => {
    const h = recordChange(createHistory('a'), 'a', { now: 0 });
    expect(canUndo(h)).toBe(false);
  });

  it('keeps at most `limit` undo steps, dropping the oldest', () => {
    let h = createHistory(0);
    for (let i = 1; i <= 10; i++) h = recordChange(h, i, { now: i * 1000, limit: 3 });
    expect(h.past).toEqual([7, 8, 9]);
    expect(h.present).toBe(10);
  });

  it('works with null values (nothing stored)', () => {
    let h = createHistory<string | null>(null);
    h = recordChange(h, '{}', { now: 0, coalesce: false });
    h = recordChange(h, null, { now: 1, coalesce: false });
    expect(h.past).toEqual([null, '{}']);
    expect(undo(h).present).toBe('{}');
  });
});

describe('historyShortcut', () => {
  it('maps Ctrl/Cmd+Z to undo and Shift+Z or Ctrl+Y to redo', () => {
    expect(historyShortcut(key('z', { ctrlKey: true }))).toBe('undo');
    expect(historyShortcut(key('z', { metaKey: true }))).toBe('undo');
    expect(historyShortcut(key('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo');
    expect(historyShortcut(key('Z', { metaKey: true, shiftKey: true }))).toBe('redo');
    expect(historyShortcut(key('y', { ctrlKey: true }))).toBe('redo');
  });

  it('ignores other keys and modifier combinations', () => {
    expect(historyShortcut(key('z'))).toBeNull();
    expect(historyShortcut(key('z', { ctrlKey: true, altKey: true }))).toBeNull();
    expect(historyShortcut(key('a', { ctrlKey: true }))).toBeNull();
    expect(historyShortcut(key('y', { metaKey: true }))).toBeNull();
  });
});

describe('isEditableTarget', () => {
  it('detects text fields and contenteditable regions', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    const inner = document.createElement('span');
    editable.appendChild(inner);
    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(textarea)).toBe(true);
    expect(isEditableTarget(inner)).toBe(true);
  });

  it('treats other elements and non-elements as not editable', () => {
    expect(isEditableTarget(document.createElement('button'))).toBe(false);
    expect(isEditableTarget(document.body)).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget(window)).toBe(false);
  });
});
