/**
 * Undo/redo history for one layout editing session. Pure: callers pass the clock in.
 *
 * Coalescing rule: a change recorded less than `coalesceMs` after the previous coalescible change
 * replaces the current entry instead of adding one, so a slider drag or a burst of typing is one
 * undo step. The window slides: each change restarts it. A discrete change (`coalesce: false`,
 * used for toolbar commands such as Reset or Fit width) always adds its own entry and is never
 * merged into by the next change. Undo and redo also close the window.
 */
export interface EditHistory<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  /** Time of the last coalescible change; null when the next change must start a new entry. */
  readonly lastChangeAt: number | null;
}

/** Most undo steps kept per session; older ones are dropped. */
export const HISTORY_LIMIT = 50;
/** Changes closer together than this (ms) form one undo step. */
export const COALESCE_MS = 400;

export interface RecordOptions {
  /** Current time in ms. */
  now: number;
  /** False for a discrete change that must be its own undo step. Default true. */
  coalesce?: boolean;
  coalesceMs?: number;
  limit?: number;
}

export function createHistory<T>(present: T): EditHistory<T> {
  return { past: [], present, future: [], lastChangeAt: null };
}

export function recordChange<T>(history: EditHistory<T>, next: T, options: RecordOptions): EditHistory<T> {
  const { now, coalesce = true, coalesceMs = COALESCE_MS, limit = HISTORY_LIMIT } = options;
  if (Object.is(next, history.present)) return history;
  const merge =
    coalesce && history.lastChangeAt != null && history.past.length > 0 && now - history.lastChangeAt < coalesceMs;
  let past = merge ? history.past : [...history.past, history.present];
  const max = Math.max(limit, 0);
  if (past.length > max) past = past.slice(past.length - max);
  return {
    past,
    present: next,
    future: [],
    lastChangeAt: coalesce ? now : null,
  };
}

export function canUndo<T>(history: EditHistory<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: EditHistory<T>): boolean {
  return history.future.length > 0;
}

export function undo<T>(history: EditHistory<T>): EditHistory<T> {
  if (!canUndo(history)) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
    lastChangeAt: null,
  };
}

export function redo<T>(history: EditHistory<T>): EditHistory<T> {
  if (!canRedo(history)) return history;
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
    lastChangeAt: null,
  };
}

export interface ShortcutKeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z and Ctrl+Y redo. Anything else is not a history shortcut. */
export function historyShortcut(event: ShortcutKeyEvent): 'undo' | 'redo' | null {
  if (event.altKey || !(event.ctrlKey || event.metaKey)) return null;
  const key = event.key.toLowerCase();
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo';
  if (key === 'y' && event.ctrlKey && !event.shiftKey) return 'redo';
  return null;
}

/** True when keystrokes belong to a text field: those keep their own native undo. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return true;
  return false;
}
