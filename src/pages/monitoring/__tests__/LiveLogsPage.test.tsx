import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';

vi.mock('@/api/modules/monitoring', () => ({
  fetchLogs: vi.fn(),
}));

import { fetchLogs } from '@/api/modules/monitoring';
import { LiveLogsPage } from '../LiveLogsPage';

describe('LiveLogsPage auto-scroll', () => {
  const scrollTo = vi.fn();
  const scrollIntoView = vi.fn();
  const original = {
    scrollTo: Element.prototype.scrollTo,
    scrollIntoView: Element.prototype.scrollIntoView,
  };

  beforeEach(() => {
    vi.useFakeTimers();
    scrollTo.mockReset();
    scrollIntoView.mockReset();
    Element.prototype.scrollTo = scrollTo;
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.mocked(fetchLogs).mockResolvedValue({
      data: [
        { timestamp: new Date().toISOString(), severity: 'info', source: 'filterlog', message: 'pass in on wan' },
      ],
    } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
    Element.prototype.scrollTo = original.scrollTo;
    Element.prototype.scrollIntoView = original.scrollIntoView;
  });

  it('scrolls only the log table container, never the page', async () => {
    render(<LiveLogsPage />);
    scrollTo.mockClear();

    await act(() => vi.advanceTimersByTimeAsync(3000));
    screen.getByText('pass in on wan');

    const container = screen.getByRole('table').parentElement;
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo.mock.contexts[0]).toBe(container);
    expect(scrollTo).toHaveBeenCalledWith({ top: container?.scrollHeight, behavior: 'smooth' });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('LiveLogsPage max entries', () => {
  // `fetchLogs` returns oldest first.
  const entries = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({
      timestamp: new Date(Date.now() - (100 - from - i) * 1000).toISOString(),
      severity: 'info',
      source: 'filterlog',
      message: `entry ${from + i};`,
    }));
  const poll = () => act(() => vi.advanceTimersByTimeAsync(3000));
  // The first fetch runs on mount.
  const firstLoad = () => act(() => vi.advanceTimersByTimeAsync(0));

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the newest entries, keeping an expanded row open as older ones drop off', async () => {
    const first = entries(1, 5);
    vi.mocked(fetchLogs)
      .mockResolvedValueOnce({ data: first } as never)
      .mockResolvedValue({ data: [...first, ...entries(6, 6)] } as never);
    render(<LiveLogsPage config={{ maxEntries: 3 }} />);

    await firstLoad();
    expect(screen.queryByText('entry 2;')).toBeNull();
    screen.getByText('entry 3;');
    screen.getByText('entry 5;');

    fireEvent.click(screen.getByText('entry 5;'));
    const expanded = screen.getAllByText('entry 5;').length;
    expect(expanded).toBeGreaterThan(1);

    await poll();
    screen.getByText('entry 6;');
    expect(screen.queryByText('entry 3;')).toBeNull();
    expect(screen.getAllByText('entry 5;')).toHaveLength(expanded);
  });
});
