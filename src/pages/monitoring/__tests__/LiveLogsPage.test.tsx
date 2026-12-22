import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';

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
