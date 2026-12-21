import { describe, it, expect } from 'vitest';
import { normalizeFirewallRule, toWireFirewallRule } from '../modules/firewall';
import { normalizeInterfaceConfig, toWireInterface } from '../modules/interfaces';
import { normalizeUserGroup } from '../modules/system';
import { normalizeSystemVersion, normalizeStateTableSize } from '../modules/status';

describe('real pfSense REST API v2 shapes', () => {
  it('maps a firewall rule and keeps the mock shape untouched', () => {
    const rule = normalizeFirewallRule({
      id: 2, type: 'block', interface: ['wan'], ipprotocol: 'inet', protocol: 'tcp',
      source: '10.0.0.0/8', destination: 'any', destination_port: '8080', descr: 'x', disabled: true, floating: false,
    });
    expect(rule).toMatchObject({
      id: 2, action: 'block', interface: 'wan', protocol: 'tcp', enabled: false,
      source_type: 'network', source_address: '10.0.0.0/8', destination_type: 'any', destination_port: '8080', description: 'x',
    });
    expect(normalizeFirewallRule({ source: 'any', protocol: null, interface: [] , floating: true }).interface).toBe('floating');
    const mock = { id: 1, action: 'pass', source_type: 'any', interface: 'lan' };
    expect(normalizeFirewallRule(mock)).toBe(mock);
  });

  it('writes a firewall rule in the real shape', () => {
    const wire = toWireFirewallRule({
      action: 'pass', interface: 'lan', protocol: 'any', source_type: 'alias', source_address: 'Hosts',
      destination_type: 'any', description: 'd', enabled: false,
    });
    expect(wire).toMatchObject({
      type: 'pass', interface: ['lan'], floating: false, protocol: null, source: 'Hosts', destination: 'any', descr: 'd', disabled: true,
    });
  });

  it('maps an interface and merges live status', () => {
    const iface = normalizeInterfaceConfig(
      { id: 'wan', if: 'vtnet0', descr: 'WAN', enable: true, typev4: 'dhcp', ipaddr: 'dhcp', typev6: 'dhcp6', ipaddrv6: 'dhcp6', mtu: null, blockpriv: false, blockbogons: false },
      { status: 'up', ipaddr: '10.50.250.11', subnet: '255.255.0.0', macaddr: 'bc:24:11:8e:45:e8' },
    );
    expect(iface).toMatchObject({
      ipv4_type: 'dhcp', ipv4_address: '10.50.250.11', ipv4_subnet: 16, ipv6_type: 'dhcp6', status: 'up', macaddr: 'bc:24:11:8e:45:e8',
    });
    expect(iface.mtu).toBeUndefined();
  });

  it('writes a static interface in the real shape', () => {
    const wire = toWireInterface('lan', {
      descr: 'LAN', enable: true, ipv4_type: 'static', ipv4_address: '192.168.1.1', ipv4_subnet: 24,
      ipv6_type: 'none', blockpriv: false, blockbogons: false,
    });
    expect(wire).toMatchObject({ id: 'lan', typev4: 'static', ipaddr: '192.168.1.1', subnet: 24, typev6: 'none' });
  });

  it('maps groups, version and state table size', () => {
    expect(normalizeUserGroup({ name: 'all', description: 'All Users', member: null, priv: null, scope: 'system' })).toMatchObject({
      members: [], privileges: [], description: 'All Users',
    });
    expect(normalizeSystemVersion({ version: '2.9.2-RELEASE', base: '2.9.2', buildtime: '20261207-1828' })).toMatchObject({
      build_date: '20261207-1828', branch: '2.9.2',
    });
    expect(normalizeStateTableSize({ currentstates: 21, maximumstates: 403000 })).toMatchObject({ count: 21, max: 403000 });
  });
});
