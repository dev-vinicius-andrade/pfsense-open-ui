import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toRecordBody } from '@/components/shared/recordBody';
import { limiterFields, queueFields, NEW_LIMITER } from '../shaperFields';
import { parseAliasImport, rangeToSubnets } from '../aliasImport';
import { queueRates } from '../queueRates';

/** The API modules against the demo store, which answers like the REST API and `companion/`. */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return {
    shaper: await import('@/api/modules/shaper'),
    npt: await import('@/api/modules/npt'),
    certificates: await import('@/api/modules/certificates'),
  };
}

beforeEach(() => vi.unstubAllEnvs());

describe('traffic shaper in the demo', () => {
  it('adds, changes and deletes queues of a shaper and of a limiter', async () => {
    const { shaper } = await load();
    const [wan] = await shaper.fetchShapers();
    const body = toRecordBody(queueFields(wan.scheduler), {
      name: 'qGames', enabled: true, bandwidth: '5', bandwidthtype: '%', qlimit: '50', realtime: true, realtime_m2: '2Mb',
    });
    expect(body).not.toHaveProperty('priority');
    expect(body).toMatchObject({ realtime_m2: '2Mb', realtime_m1: null, bandwidth: 5 });
    await shaper.saveShaperQueue(wan.id, body);
    let queues = (await shaper.fetchShapers())[0].queue!;
    expect(queues.map((q) => q.name)).toContain('qGames');
    await expect(shaper.saveShaperQueue(wan.id, body)).rejects.toMatchObject({ response: { status: 400 } });
    await shaper.deleteShaperQueue(wan.id, queues.length - 1);
    queues = (await shaper.fetchShapers())[0].queue!;
    expect(queues.map((q) => q.name)).not.toContain('qGames');

    await shaper.saveLimiter(toRecordBody(limiterFields(false), { ...NEW_LIMITER, name: 'Upload' }));
    const upload = (await shaper.fetchLimiters()).find((l) => l.name === 'Upload')!;
    expect(upload.bandwidth).toEqual([{ bw: 10, bwscale: 'Mb', bwsched: 'none' }]);
    await shaper.saveLimiterQueue(upload.id, toRecordBody(limiterFields(true), { name: 'bulk', aqm: 'codel', mask: 'none', weight: '10' }));
    expect((await shaper.fetchLimiters()).find((l) => l.name === 'Upload')!.queue![0]).toMatchObject({ name: 'bulk', weight: 10 });
    await shaper.deleteLimiter(upload.id);
    expect((await shaper.fetchLimiters()).map((l) => l.name)).not.toContain('Upload');
  });

  it('reads queue counters and works out rates', async () => {
    const { shaper } = await load();
    const rows = await shaper.fetchQueueStatus();
    expect(rows.map((r) => r.name)).toContain('qVoIP');
    const first = queueRates([{ ...rows[0], bytes: 1000, packets: 10 }], 1000);
    expect(first.rows[0].bps).toBeNull();
    expect(queueRates([{ ...rows[0], bytes: 2000, packets: 30 }], 3000, first).rows[0]).toMatchObject({ bps: 4000, pps: 10 });
    expect(queueRates([{ ...rows[0], bytes: 5, packets: 1 }], 3000, first).rows[0].bps).toBeNull();
  });

  it('keeps NPt prefixes the same size', async () => {
    const { npt } = await load();
    const [rule] = await npt.fetchNptRules();
    const { id: _id, ...input } = rule;
    await expect(npt.saveNptRule({ ...input, dstmask: 48 })).rejects.toMatchObject({ response: { status: 400 } });
    await npt.saveNptRule({ ...input, descr: 'second' });
    expect(await npt.fetchNptRules()).toHaveLength(2);
    await npt.deleteNptRule(0);
    expect((await npt.fetchNptRules()).map((r) => r.descr)).toEqual(['second']);
  });

  it('completes a signing request once', async () => {
    const { certificates } = await load();
    const { createCertificateSigningRequest, fetchCertificates } = await import('@/api/modules/system');
    await createCertificateSigningRequest({
      descr: 'web', keytype: 'RSA', keylen: 2048, digest_alg: 'sha256', dn_commonname: 'web.example.com', type: 'server',
    } as never);
    const pending = (await fetchCertificates()).data.find((c) => c.descr === 'web')!;
    const pem = '-----BEGIN CERTIFICATE-----\nAA==\n-----END CERTIFICATE-----\n';
    await certificates.completeSigningRequest(pending.refid, pem);
    expect((await fetchCertificates()).data.find((c) => c.refid === pending.refid)!.csr).toBeFalsy();
    await expect(certificates.completeSigningRequest(pending.refid, pem)).rejects.toMatchObject({ response: { status: 409 } });
  });

  it('says plainly when the firewall lacks the endpoint', async () => {
    const { companion, MISSING_COMPANION } = await import('@/api/companion');
    await expect(companion(Promise.reject({ response: { status: 404, data: {} } }))).rejects.toThrow(MISSING_COMPANION);
    const own = { response: { status: 404, data: { response_id: 'PFOPENUI_CSR_NOT_FOUND' } } };
    await expect(companion(Promise.reject(own))).rejects.toBe(own);
  });
});

describe('alias bulk import', () => {
  it('turns ranges into the fewest subnets', () => {
    expect(rangeToSubnets(0x0a000064, 0x0a00006b)).toEqual(['10.0.0.100/30', '10.0.0.104/30']);
    expect(rangeToSubnets(0, 0xffffffff)).toEqual(['0.0.0.0/0']);
  });

  it('makes a network alias when a line is a subnet, and gives lone addresses a full mask', () => {
    const { input } = parseAliasImport('ip', 'nets', '', '10.0.0.0/24 Office net\n\n192.168.1.254 Router\nexample.com', []);
    expect(input).toMatchObject({
      type: 'network', content: ['10.0.0.0/24', '192.168.1.254/32', 'example.com'], details: ['Office net', 'Router', ''],
    });
    expect(parseAliasImport('ip', 'hosts', '', '10.0.0.1', []).input).toMatchObject({ type: 'host', content: ['10.0.0.1'] });
  });

  it('refuses what pfSense refuses', () => {
    expect(parseAliasImport('ip', 'a b', '', '10.0.0.1', []).errors).toHaveLength(1);
    expect(parseAliasImport('ip', 'x', '', '10.0.0.1', ['x']).errors).toHaveLength(1);
    expect(parseAliasImport('ip', 'x', '', '999.1.1.1\nfe80::1-fe80::2\n10.0.0.1 a||b', []).errors).toHaveLength(3);
    expect(parseAliasImport('port', 'p', '', '22\n4000:4099 range\n70000', []).errors).toHaveLength(1);
  });
});

describe('shaper panel', () => {
  it('lists the shaped interfaces and opens the queue dialog for their scheduler', { timeout: 30_000 }, async () => {
    await load();
    const { ShaperQueuesPanel } = await import('../shaperPanels/ShaperQueuesPanel');
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ShaperQueuesPanel panelId="shaper-queues" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('qVoIP', {}, { timeout: 15_000 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /add queue to/i }));
    expect(screen.getByLabelText(/link share$/i)).toBeTruthy();
    expect(screen.queryByLabelText(/priority/i)).toBeNull();
  });
});
