import { describe, it, expect, vi } from 'vitest';
import { render, renderHook, screen } from '@testing-library/react';
import { MutationErrorAlert } from '../MutationErrorAlert';
import { describeMutationError, useResetMutationsOnOpen } from '../mutationError';

/** The shape axios (and the demo mock client) rejects with when the REST API answers 4xx. */
function apiError(status: number, message: string) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data: { code: status, status: 'error', message } },
  });
}

const CRON_MISSING = "The requested action requires the 'pfSense-pkg-Cron' package but it is not installed.";

describe('describeMutationError', () => {
  it('is null when there is no error', () => {
    expect(describeMutationError(null)).toBeNull();
    expect(describeMutationError(undefined)).toBeNull();
  });

  it("takes the REST API's message over the transport text", () => {
    expect(describeMutationError(apiError(400, 'Field `rekey_time` must be less than the `lifetime`.'))).toEqual({
      message: 'Field `rekey_time` must be less than the `lifetime`.',
    });
  });

  it('falls back to the error text when there is no response body', () => {
    expect(describeMutationError(new Error('Network Error'))).toEqual({ message: 'Network Error' });
    expect(describeMutationError({})).toEqual({ message: 'Request failed' });
  });

  it.each([
    CRON_MISSING,
    'The requested action requires the `pfSense-pkg-Cron` package but it is not installed.',
    'The requested action requires the pfSense-pkg-Cron package but it is not installed.',
  ])('names the missing package in %s', (message) => {
    expect(describeMutationError(apiError(404, message))?.missingPackage).toBe('pfSense-pkg-Cron');
  });
});

describe('MutationErrorAlert', () => {
  it('renders nothing without an error', () => {
    const { container } = render(<MutationErrorAlert error={null} />);
    expect(container.innerHTML).toBe('');
  });

  it("shows the API's reason in an alert", () => {
    render(<MutationErrorAlert error={apiError(400, 'Field `interface` must be one of [wan, any]')} />);
    expect(screen.getByRole('alert').textContent).toContain('Field `interface` must be one of [wan, any]');
  });

  it('shows a package-not-installed notice for a missing package', () => {
    render(<MutationErrorAlert error={apiError(404, CRON_MISSING)} />);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Package not installed');
    expect(alert.textContent).toContain('pfSense-pkg-Cron');
  });
});

describe('useResetMutationsOnOpen', () => {
  it('resets the mutations each time the dialog opens, not when it closes', () => {
    const a = { reset: vi.fn() };
    const b = { reset: vi.fn() };
    const { rerender } = renderHook(({ open }) => useResetMutationsOnOpen(open, a, b), { initialProps: { open: false } });
    expect(a.reset).not.toHaveBeenCalled();
    rerender({ open: true });
    expect(a.reset).toHaveBeenCalledTimes(1);
    expect(b.reset).toHaveBeenCalledTimes(1);
    rerender({ open: true });
    rerender({ open: false });
    expect(a.reset).toHaveBeenCalledTimes(1);
    rerender({ open: true });
    expect(a.reset).toHaveBeenCalledTimes(2);
  });
});
