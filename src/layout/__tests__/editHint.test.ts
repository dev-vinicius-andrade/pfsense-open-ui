import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EDIT_HINT_DISMISSED_KEY, dismissEditHint, isEditHintDismissed } from '../editHint';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('edit-mode hint dismissal', () => {
  it('is not dismissed on first visit', () => {
    expect(isEditHintDismissed()).toBe(false);
  });

  it('remembers the dismissal in localStorage', () => {
    dismissEditHint();
    expect(localStorage.getItem(EDIT_HINT_DISMISSED_KEY)).toBe('1');
    expect(isEditHintDismissed()).toBe(true);
  });

  it('uses the agreed storage key', () => {
    expect(EDIT_HINT_DISMISSED_KEY).toBe('pfsense-edit-hint-dismissed');
  });

  it('treats unreadable storage as not dismissed', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(isEditHintDismissed()).toBe(false);
  });

  it('ignores a failing write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => dismissEditHint()).not.toThrow();
  });

  it('handles missing storage', () => {
    expect(isEditHintDismissed(null)).toBe(false);
    expect(() => dismissEditHint(null)).not.toThrow();
  });
});
