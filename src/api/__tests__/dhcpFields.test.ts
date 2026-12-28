import { describe, expect, it } from 'vitest';
import { normalizeDhcpServer, normalizeStaticMapping, toWireDhcpServer, toWireStaticMapping } from '../modules/services';

describe('DHCP server fields', () => {
  it('reads the API names and writes them back', () => {
    const wire = {
      enable: true,
      range_from: '10.0.0.10',
      domain: 'home.arpa',
      dnsserver: ['10.0.0.1'],
      ignorebootp: true,
      denyunknown: 'class',
      netboot: true,
      filename64: 'boot.efi',
    };
    const config = normalizeDhcpServer({ id: 'lan', ...wire });
    expect(config).toMatchObject({ interface: 'lan', domain_name: 'home.arpa', dns_servers: ['10.0.0.1'], deny_unknown: 'class' });
    expect(toWireDhcpServer(config)).toMatchObject(wire);
  });

  it('clears a list and serves any client again', () => {
    expect(toWireDhcpServer({ dns_servers: [], deny_unknown: '' })).toEqual({ dnsserver: [], denyunknown: null });
  });
});

describe('DHCP pools, options and device settings', () => {
  it('keeps device options on a static mapping under the API names', () => {
    const mapping = normalizeStaticMapping({ id: 0, parent_id: 'lan', mac: 'aa:bb:cc:00:00:01', dnsserver: ['1.1.1.1'], cid: 'printer' });
    expect(mapping).toMatchObject({ dns_servers: ['1.1.1.1'], cid: 'printer' });
    expect(toWireStaticMapping(mapping)).toMatchObject({ dnsserver: ['1.1.1.1'], cid: 'printer' });
  });
});
