import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, patch: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));

/** A fresh module each time. */
const load = async () => {
  vi.resetModules();
  return import('../modules/services');
};

const httpError = (status: number) => ({ response: { status } });

// A block body: a hook that returns a function (mockReset returns the mock) has it run as teardown.
beforeEach(() => {
  get.mockReset();
});

describe('retryUnlessClientError', () => {
  it('does not retry a 4xx answer', async () => {
    const { retryUnlessClientError } = await load();
    for (const status of [400, 403, 404, 424]) expect(retryUnlessClientError(0, httpError(status))).toBe(false);
  });

  it('retries a server or network error once', async () => {
    const { retryUnlessClientError } = await load();
    for (const error of [httpError(500), httpError(502), new Error('Network Error'), undefined]) {
      expect(retryUnlessClientError(0, error)).toBe(true);
      expect(retryUnlessClientError(1, error)).toBe(false);
    }
  });
});
