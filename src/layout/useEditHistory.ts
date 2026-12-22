import { useCallback, useEffect, useState } from 'react';
import {
  canRedo,
  canUndo,
  createHistory,
  historyShortcut,
  isEditableTarget,
  recordChange,
  redo as redoHistory,
  undo as undoHistory,
  type EditHistory,
} from './editHistory';

/** The raw stored value of a layout key; null means nothing is stored (defaults apply). */
type RawLayout = string | null;

interface Session {
  storageKey: string;
  /** What was stored when editing began, restored exactly by cancel. */
  snapshot: RawLayout;
  history: EditHistory<RawLayout>;
}

function readRaw(storageKey: string): RawLayout {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function writeRaw(storageKey: string, raw: RawLayout): void {
  try {
    if (raw == null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, raw);
  } catch (error) {
    console.error(`Failed to restore layout ${storageKey}:`, error);
  }
}

function startSession(storageKey: string): Session {
  const snapshot = readRaw(storageKey);
  return { storageKey, snapshot, history: createHistory(snapshot) };
}

interface UseEditHistoryOptions {
  /** localStorage key of the layout being edited. */
  storageKey: string;
  /** True while edit mode is on. A session starts when this turns on (or the key changes) and ends when it turns off. */
  active: boolean;
  /** Called after undo, redo or cancel rewrote the stored layout, so the caller re-reads it. */
  onRestore: () => void;
  /** Clock, injectable for tests. */
  now?: () => number;
}

export interface EditHistoryControls {
  /** Record the layout as it is now stored. Call after each save. `coalesce: false` makes it its own undo step. */
  record: (options?: { coalesce?: boolean }) => void;
  undo: () => void;
  redo: () => void;
  /** Restore what was stored when editing began (removing the key if nothing was). */
  cancel: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** True when the stored layout differs from what it was when editing began. */
  hasChanges: boolean;
}

/**
 * Undo/redo and discard for one layout editing session. The layout keeps saving as you go; this
 * tracks the stored values so they can be stepped back and forth, or put back as they were.
 * Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl+Y work while active, except inside text fields.
 */
export function useEditHistory({ storageKey, active, onRestore, now = Date.now }: UseEditHistoryOptions): EditHistoryControls {
  const [session, setSession] = useState<Session | null>(() => (active ? startSession(storageKey) : null));

  // Start a session on entering edit mode (snapshotting before any change), end it on leaving.
  const scopeKey = active ? storageKey : null;
  if ((session?.storageKey ?? null) !== scopeKey) {
    setSession(scopeKey == null ? null : startSession(scopeKey));
  }
  const current = session?.storageKey === scopeKey ? session : null;

  const record = useCallback(
    (options?: { coalesce?: boolean }) => {
      const raw = readRaw(storageKey);
      const time = now();
      setSession((s) =>
        s && s.storageKey === storageKey
          ? { ...s, history: recordChange(s.history, raw, { now: time, coalesce: options?.coalesce }) }
          : s,
      );
    },
    [storageKey, now],
  );

  const step = useCallback(
    (move: (h: EditHistory<RawLayout>) => EditHistory<RawLayout>) => {
      if (!current) return;
      const next = move(current.history);
      if (next === current.history) return;
      writeRaw(current.storageKey, next.present);
      setSession({ ...current, history: next });
      onRestore();
    },
    [current, onRestore],
  );

  const undo = useCallback(() => step(undoHistory), [step]);
  const redo = useCallback(() => step(redoHistory), [step]);

  const cancel = useCallback(() => {
    if (!current) return;
    writeRaw(current.storageKey, current.snapshot);
    setSession({ ...current, history: createHistory(current.snapshot) });
    onRestore();
  }, [current, onRestore]);

  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const action = historyShortcut(event);
      if (!action || isEditableTarget(event.target)) return;
      event.preventDefault();
      if (action === 'undo') undo();
      else redo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, undo, redo]);

  return {
    record,
    undo,
    redo,
    cancel,
    canUndo: current != null && canUndo(current.history),
    canRedo: current != null && canRedo(current.history),
    hasChanges: current != null && current.history.present !== current.snapshot,
  };
}
