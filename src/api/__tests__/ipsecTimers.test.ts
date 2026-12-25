import { describe, it, expect, vi, beforeEach } from 'vitest';

const patch = vi.hoisted(() => vi.fn().mockResolvedValue({ data: {} }));
const post = vi.hoisted(() => vi.fn().mockResolvedValue({ data: {} }));
const get = vi.hoisted(() => vi.fn().mockResolvedValue({ data: {} }));
vi.mock('@/api/client', async (original) => ({ ...(await original<typeof import('@/api/client')>()), get, patch, post }));

import {
  createIpsecPhase1, createIpsecPhase2, normalizeIpsecPhase2, updateIpsecPhase1, updateIpsecPhase2, type IpsecPhase1,
} from '@/api/modules/vpn';

const phase1 = { id: 0, lifetime: 28800, rekey_time: 25920, reauth_time: 0 } as IpsecPhase1;

describe('IPsec lifetime', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pulls the rekey time down with a shorter lifetime, which pfSense would otherwise refuse', async () => {
    await updateIpsecPhase1(phase1, { lifetime: 3600 });
    expect(patch.mock.calls[0][1]).toMatchObject({ lifetime: 3600, rekey_time: 3240, rand_time: 360 });
  });

  it('leaves the rekey time alone when the lifetime stays above it', async () => {
    await updateIpsecPhase1(phase1, { lifetime: 30000 });
    expect(patch.mock.calls[0][1]).not.toHaveProperty('rekey_time');
  });

  it('does the same when creating', async () => {
    await createIpsecPhase1({ lifetime: 3600 } as Parameters<typeof createIpsecPhase1>[0]);
    expect(post.mock.calls[0][1]).toMatchObject({ rekey_time: 3240 });
  });
});

describe('IPsec phase 2 lifetime', () => {
  beforeEach(() => vi.clearAllMocks());
  const phase2 = (over: Record<string, unknown> = {}) =>
    normalizeIpsecPhase2({ id: 4, ikeid: 1, mode: 'transport', hash_algorithm_option: ['hmac_sha256'], lifetime: 3600, rekey_time: 3240, ...over });
  type Create = Parameters<typeof createIpsecPhase2>[0];

  it('lowers the rekey time when a new entry has a lifetime below its default of 3240', async () => {
    await createIpsecPhase2({ lifetime: 1800 } as Create);
    expect(post.mock.calls[0]).toEqual(['/vpn/ipsec/phase2', { lifetime: 1800, rekey_time: 1620, rand_time: 180 }]);
    await createIpsecPhase2({ lifetime: 3600 } as Create);
    expect(post.mock.calls[1][1]).toEqual({ lifetime: 3600 });
  });

  it('lowers the stored rekey time with the lifetime, and only then', async () => {
    await updateIpsecPhase2(phase2(), { lifetime: 3240 });
    expect(patch.mock.calls[0]).toEqual(['/vpn/ipsec/phase2', { id: 4, lifetime: 3240, rekey_time: 2916, rand_time: 324 }]);
    await updateIpsecPhase2(phase2(), { lifetime: 3241 });
    expect(patch.mock.calls[1][1]).toEqual({ id: 4, lifetime: 3241 });
  });

  it('fits a short entry the stock GUI saved without a rekey time, whatever is edited', async () => {
    await updateIpsecPhase2(phase2({ lifetime: 1200, rekey_time: null }), { description: 'x' });
    expect(patch.mock.calls[0][1]).toEqual({ id: 4, descr: 'x', rekey_time: 1080, rand_time: 120 });
  });
});
