/** localStorage key remembering that the first-time edit-mode hint was dismissed. */
export const EDIT_HINT_DISMISSED_KEY = 'pfsense-edit-hint-dismissed';

export const EDIT_HINT_TEXT =
  'Drag panels to move, drag edges to resize, click a panel to style it. Changes save as you go.';

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** True once the user has dismissed the edit-mode hint. Unreadable storage counts as not dismissed. */
export function isEditHintDismissed(storage: Storage | null = defaultStorage()): boolean {
  try {
    return storage?.getItem(EDIT_HINT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Remember the dismissal. A storage failure (quota, privacy mode) is ignored: the hint just returns next time. */
export function dismissEditHint(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.setItem(EDIT_HINT_DISMISSED_KEY, '1');
  } catch {
    // ignore
  }
}
