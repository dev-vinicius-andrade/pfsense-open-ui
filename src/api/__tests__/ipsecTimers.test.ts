import { describe, it, expect, vi, beforeEach } from 'vitest';

const patch = vi.hoisted(() => vi.fn().mockResolvedValue({ data: {} }));
const post = vi.hoisted(() => vi.fn().mockResolvedValue({ data: {} }));
vi.mock('@/api/client', async (original) => ({ ...(await original<typeof import('@/api/client')>()), patch, post }));

import { createIpsecPhase1, updateIpsecPhase1, type IpsecPhase1 } from '@/api/modules/vpn';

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
