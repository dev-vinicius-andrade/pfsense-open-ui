import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/api/client', () => ({ get: vi.fn(), del: vi.fn() }));

import { get } from '@/api/client';
import { fetchFirewallStates } from '../modules/monitoring';

/** Answers each path only when the test says so, to see what is asked before any answer. */
function deferredGet() {
  const waiting = new Map<string, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();
  vi.mocked(get).mockImplementation(
    (url: string) =>
      new Promise((resolve, reject) => {
        waiting.set(url, { resolve, reject });
      }) as never,
  );
  return waiting;
}

const row = { id: 0, protocol: 'tcp', source: '10.0.0.1:1234', destination: '1.1.1.1:443', state: 'ESTABLISHED' };

describe('fetchFirewallStates', () => {
  beforeEach(() => {
    vi.mocked(get).mockReset();
  });

  it('asks for the page and the table size together, not one after the other', async () => {
    const waiting = deferredGet();
    const result = fetchFirewallStates({ page: 2, perPage: 25 });
    await Promise.resolve();
    expect([...waiting.keys()].sort()).toEqual(['/firewall/states', '/firewall/states/size']);
    expect(vi.mocked(get).mock.calls.find(([url]) => url === '/firewall/states')?.[1]).toEqual({
      params: { page: 2, perPage: 25, limit: 25, offset: 25 },
    });

    waiting.get('/firewall/states/size')!.resolve({ data: { currentstates: 58 } });
    waiting.get('/firewall/states')!.resolve({ data: [row] });
    const page = await result;
    expect(page.total).toBe(58);
    expect(page.data[0]).toMatchObject({ source: '10.0.0.1', 'source-port': '1234' });
  });

  it('falls back to the page length when the size cannot be read', async () => {
    const waiting = deferredGet();
    const result = fetchFirewallStates();
    await Promise.resolve();
    waiting.get('/firewall/states/size')!.reject(new Error('404'));
    waiting.get('/firewall/states')!.resolve({ data: [row, { ...row, id: 1 }] });
    expect((await result).total).toBe(2);
  });

  it('keeps a total sent with the page', async () => {
    const waiting = deferredGet();
    const result = fetchFirewallStates();
    await Promise.resolve();
    waiting.get('/firewall/states/size')!.resolve({ data: { currentstates: 999 } });
    waiting.get('/firewall/states')!.resolve({ data: [row], total: 7 });
    expect((await result).total).toBe(7);
  });

  it('still fails when the page cannot be read', async () => {
    const waiting = deferredGet();
    const result = fetchFirewallStates();
    await Promise.resolve();
    waiting.get('/firewall/states/size')!.resolve({ data: { currentstates: 1 } });
    waiting.get('/firewall/states')!.reject(new Error('boom'));
    await expect(result).rejects.toThrow('boom');
  });
});
