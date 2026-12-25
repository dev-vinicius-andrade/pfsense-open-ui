import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePolling } from '../usePolling';

/** A callback whose calls stay open until the test resolves them. */
function pendingCalls() {
  const resolvers: (() => void)[] = [];
  const callback = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        resolvers.push(resolve);
      }),
  );
  const finishLast = () => act(async () => resolvers[resolvers.length - 1]());
  return { callback, finishLast };
}

const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('usePolling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    setHidden(false);
    vi.useRealTimers();
  });

  it('calls at once on mount, not one interval later', () => {
    const callback = vi.fn();
    renderHook(() => usePolling({ callback, intervalMs: 5000 }));
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('never starts a call while the previous one is still running', async () => {
    const { callback, finishLast } = pendingCalls();
    renderHook(() => usePolling({ callback, intervalMs: 3000 }));
    expect(callback).toHaveBeenCalledTimes(1);

    // A slow firewall: the first answer takes 10 s. A fixed interval would have sent three more.
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(callback).toHaveBeenCalledTimes(1);

    await finishLast();
    await act(() => vi.advanceTimersByTimeAsync(2999));
    expect(callback).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('keeps polling after a failed call', async () => {
    const callback = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined);
    renderHook(() => usePolling({ callback, intervalMs: 1000 }));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('uses the newest callback', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ callback }) => usePolling({ callback, intervalMs: 1000 }), {
      initialProps: { callback: first },
    });
    rerender({ callback: second });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('does nothing while disabled and stops on unmount', async () => {
    const callback = vi.fn();
    const { rerender, unmount } = renderHook(({ enabled }) => usePolling({ callback, intervalMs: 1000, enabled }), {
      initialProps: { enabled: false },
    });
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(callback).not.toHaveBeenCalled();

    rerender({ enabled: true });
    expect(callback).toHaveBeenCalledTimes(1);
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('does not schedule again when a call finishes after unmount', async () => {
    const { callback, finishLast } = pendingCalls();
    const { unmount } = renderHook(() => usePolling({ callback, intervalMs: 1000 }));
    unmount();
    await finishLast();
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('pauses while the tab is hidden and resumes one interval after it is shown', async () => {
    const callback = vi.fn();
    renderHook(() => usePolling({ callback, intervalMs: 1000 }));
    expect(callback).toHaveBeenCalledTimes(1);

    act(() => setHidden(true));
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(callback).toHaveBeenCalledTimes(1);

    act(() => setHidden(false));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('starts one chain only when the tab is shown again during a running call', async () => {
    const { callback, finishLast } = pendingCalls();
    renderHook(() => usePolling({ callback, intervalMs: 1000 }));
    act(() => setHidden(true));
    act(() => setHidden(false));
    await finishLast();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(callback).toHaveBeenCalledTimes(2);
    await finishLast();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(callback).toHaveBeenCalledTimes(3);
  });
});
