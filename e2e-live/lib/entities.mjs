/**
 * Everything the suite may create, in one table. The write guard, the cleanup, the config.xml
 * checks and the demo backend all read it, so they cannot disagree about what is a test object.
 *
 *   single / list   REST API v2 endpoints (writes / reads)
 *   xml             where the object lives in config.xml
 *   marks           fields that carry the `uitest_` prefix
 *   unsafe(o, ctx)  why the object, as it would be after the write, is not allowed (or undefined)
 *   apply           endpoint that activates a change, if the UI or the cleanup has to call one
 *   deleteInBody    the API answers 500 to `?id=` for this one; the id goes in the JSON body
 */

export const PREFIX = 'uitest_';

/** RFC 5737 documentation network: never routed, so a rule for it cannot affect anybody. */
const TEST_NET = /^192\.0\.2\.\d{1,3}(\/(2[4-9]|3[0-2]))?$/;

const isOn = (value) => value === true || value === 'yes' || value === 'enabled';
const has = (list) => Array.isArray(list) && list.length > 0;
const mustBeDisabled = (o) => (isOn(o.disabled) ? undefined : 'it would be enabled');

export const ENTITIES = {
  rule: {
    single: '/firewall/rule',
    list: '/firewall/rules',
    xml: 'filter/rule',
    marks: ['descr', 'description'],
    apply: '/firewall/apply',
    unsafe: (o) => {
      if (isOn(o.disabled)) return undefined;
      return o.type === 'pass' && TEST_NET.test(o.source) && TEST_NET.test(o.destination)
        ? undefined
        : 'an enabled rule must pass traffic between 192.0.2.0/24 addresses only';
    },
  },
  portForward: {
    single: '/firewall/nat/port_forward',
    list: '/firewall/nat/port_forwards',
    xml: 'nat/rule',
    marks: ['descr'],
    apply: '/firewall/apply',
    unsafe: mustBeDisabled,
  },
  outboundNat: {
    single: '/firewall/nat/outbound/mapping',
    list: '/firewall/nat/outbound/mappings',
    xml: 'nat/outbound/rule',
    marks: ['descr'],
    apply: '/firewall/apply',
    unsafe: mustBeDisabled,
  },
  oneToOneNat: {
    single: '/firewall/nat/one_to_one/mapping',
    list: '/firewall/nat/one_to_one/mappings',
    xml: 'nat/onetoone',
    marks: ['descr'],
    apply: '/firewall/apply',
    unsafe: mustBeDisabled,
  },
  alias: {
    single: '/firewall/alias',
    list: '/firewall/aliases',
    xml: 'aliases/alias',
    marks: ['name'],
    apply: '/firewall/apply',
    deleteInBody: true,
  },
  schedule: {
    single: '/firewall/schedule',
    list: '/firewall/schedules',
    xml: 'schedules/schedule',
    marks: ['name'],
    apply: '/firewall/apply',
    deleteInBody: true,
  },
  virtualIp: {
    single: '/firewall/virtual_ip',
    list: '/firewall/virtual_ips',
    xml: 'virtualip/vip',
    marks: ['descr'],
    apply: '/firewall/virtual_ip/apply',
    // "Other" only reserves the address in the configuration; nothing is added to an interface.
    unsafe: (o) => (o.mode === 'other' ? undefined : 'only the type "Other" leaves the interfaces alone'),
  },
  bridge: {
    single: '/interface/bridge',
    list: '/interface/bridges',
    xml: 'bridges/bridged',
    marks: ['descr'],
    unsafe: (o, { protectedInterfaces }) =>
      has(o.members) && !o.members.some((m) => protectedInterfaces.has(m))
        ? undefined
        : 'a bridge must not include WAN, LAN or the interface this test comes in on',
  },
  vlan: {
    single: '/interface/vlan',
    list: '/interface/vlans',
    xml: 'vlans/vlan',
    marks: ['descr'],
    unsafe: (o) => (Number(o.tag) >= 4000 ? undefined : 'test VLANs use tags from 4000 up'),
  },
  wireguardPeer: {
    single: '/vpn/wireguard/peer',
    list: '/vpn/wireguard/peers',
    xml: 'installedpackages/wireguard/peers/item',
    marks: ['descr'],
    apply: '/vpn/wireguard/apply',
    unsafe: async (o, { fetchList }) => {
      const tunnel = (await fetchList('/vpn/wireguard/tunnels')).find((t) => t.name === o.tun);
      return isTestObject(ENTITIES.wireguardTunnel, tunnel) ? undefined : 'the peer would join a tunnel that is not a test tunnel';
    },
  },
  wireguardTunnel: {
    single: '/vpn/wireguard/tunnel',
    list: '/vpn/wireguard/tunnels',
    xml: 'installedpackages/wireguard/tunnels/item',
    marks: ['descr'],
    apply: '/vpn/wireguard/apply',
    unsafe: (o) => (isOn(o.enabled) ? 'the tunnel would be enabled' : undefined),
  },
  openvpnServer: {
    single: '/vpn/openvpn/server',
    list: '/vpn/openvpn/servers',
    xml: 'openvpn/openvpn-server',
    marks: ['description'],
    unsafe: (o) => (isOn(o.disable) ? undefined : 'the server would be enabled'),
  },
  ipsecPhase1: {
    single: '/vpn/ipsec/phase1',
    list: '/vpn/ipsec/phase1s',
    xml: 'ipsec/phase1',
    marks: ['descr'],
    apply: '/vpn/ipsec/apply',
    unsafe: mustBeDisabled,
  },
  staticMapping: {
    single: '/services/dhcp_server/static_mapping',
    list: '/services/dhcp_server/static_mappings',
    xml: 'dhcpd/*/staticmap',
    marks: ['descr', 'description'],
    apply: '/services/dhcp_server/apply',
    unsafe: (o) => (/^02:00:5e:00:53:/i.test(o.mac ?? o.mac_address) ? undefined : 'the MAC address could be a real device'),
  },
  hostOverride: {
    single: '/services/dns_resolver/host_override',
    list: '/services/dns_resolver/host_overrides',
    xml: 'unbound/hosts',
    marks: ['descr', 'description'],
    apply: '/services/dns_resolver/apply',
    unsafe: (o) => (String(o.domain).endsWith('.invalid') ? undefined : 'test names end in .invalid'),
  },
  forwarderOverride: {
    single: '/services/dns_forwarder/host_override',
    list: '/services/dns_forwarder/host_overrides',
    xml: 'dnsmasq/hosts',
    marks: ['descr', 'description'],
    apply: '/services/dns_forwarder/apply',
    unsafe: (o) => (String(o.domain).endsWith('.invalid') ? undefined : 'test names end in .invalid'),
  },
  cronJob: {
    single: '/services/cron/job',
    list: '/services/cron/jobs',
    xml: 'cron/item',
    // pfSense cron items have no description, so the prefix is an argument of a harmless command.
    marks: ['command'],
    markPattern: /^\/usr\/bin\/true uitest_\w+$/,
    unsafe: (o) => (/^\/usr\/bin\/true uitest_\w+$/.test(o.command) ? undefined : 'the command would do something'),
  },
  user: {
    single: '/user',
    list: '/users',
    xml: 'system/user',
    marks: ['name', 'username'],
    unsafe: (o) => (has(o.priv) || has(o.privileges) ? 'the test user would have privileges' : undefined),
  },
  group: {
    single: '/user/group',
    list: '/user/groups',
    xml: 'system/group',
    marks: ['name'],
    unsafe: (o) =>
      has(o.priv) || has(o.member) || has(o.members) ? 'the test group would have members or privileges' : undefined,
  },
  tunable: {
    single: '/system/tunable',
    list: '/system/tunables',
    xml: 'sysctl/item',
    marks: ['tunable', 'name'],
  },
  certificate: {
    single: '/system/certificate',
    list: '/system/certificates',
    xml: 'cert',
    marks: ['descr'],
  },
};

/** Removal order: users of an object go before the object (rules before aliases, peers before tunnels...). */
export const CLEANUP_ORDER = Object.keys(ENTITIES);

/** True when the object carries the prefix in one of its marking fields. */
export function isTestObject(entity, object) {
  const pattern = entity.markPattern ?? new RegExp(`^${PREFIX}`);
  return Boolean(object) && entity.marks.some((field) => typeof object[field] === 'string' && pattern.test(object[field]));
}

export function entityForPath(apiPath) {
  return Object.values(ENTITIES).find((entity) => entity.single === apiPath);
}
