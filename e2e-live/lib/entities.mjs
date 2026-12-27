/**
 * Everything the suite may create, in one table. The write guard, the cleanup, the config.xml
 * checks and the demo backend all read it, so they cannot disagree about what is a test object.
 *
 *   single / list   REST API v2 endpoints (writes / reads)
 *   xml             where the object lives in config.xml
 *   marks           fields that carry the `uitest_` prefix, by their name in the API: the UI may
 *                   send others too, which pfSense ignores
 *   unsafe(o, ctx)  why the object, as it would be after the write, is not allowed (or undefined)
 *   apply           endpoint that activates a change, if the UI or the cleanup has to call one
 *   alsoMadeBy      another endpoint whose POST makes one of these; it takes nothing else
 *   deleteInBody    the API answers 500 to `?id=` for this one; the id goes in the JSON body
 */

export const PREFIX = 'uitest_';

/** RFC 5737 documentation network: never routed, so a rule for it cannot affect anybody. */
const TEST_NET = /^192\.0\.2\.\d{1,3}(\/(2[4-9]|3[0-2]))?$/;

/** Same purpose, for what routing accepts: 192.0.2.0/24 and 198.51.100.0/24 are both documentation networks. */
const TEST_ROUTE = /^(192\.0\.2|198\.51\.100)\.\d{1,3}(\/(2[4-9]|3[0-2]))?$/;

const isOn = (value) => value === true || value === 'yes' || value === 'enabled';
const has = (list) => Array.isArray(list) && list.length > 0;
/** RFC 3849, the same for IPv6. */
const TEST_NET6 = /^2001:db8:[0-9a-f:]*$/i;
const mustBeDisabled = (o) => (isOn(o.disabled) ? undefined : 'it would be enabled');

/** Why these are not ids of interfaces a test may use: unknown ones are refused too, they could be WAN by another name. */
async function notFree(ids, { protectedInterfaces, fetchList }) {
  const assigned = await fetchList('/interfaces');
  const free = (id) => assigned.some((i) => i.id === id && !protectedInterfaces.has(i.id) && !protectedInterfaces.has(i.if));
  return !ids.every(free);
}

/** Devices whose traffic can be followed to interfaces the API lists. PPP links are not among them: their port is not told. */
const TRACEABLE = /^(lagg|bridge|gre|gif|ovpns|ovpnc|tun_wg|ipsec)\d+$/;

/**
 * Physical ports that carry nothing: no interface, no VLAN and no LAGG but a test one. Empty when that cannot be told.
 * A LAGG takes its ports over completely, so WAN's port in one cuts the box off.
 */
export async function sparePorts(fetchList) {
  const [devices, assigned, vlans, laggs] = await Promise.all(
    ['/interface/available_interfaces', '/interfaces', '/interface/vlans', '/interface/laggs'].map((path) => fetchList(path)),
  );
  const ports = devices.filter((d) => d.mac).map((d) => d.if);
  const isOn = (used, port) => used === port || String(used).startsWith(`${port}.`);
  const inUse = assigned.map((i) => i.if);
  if (inUse.length === 0 || !inUse.every((used) => TRACEABLE.test(used) || ports.some((port) => isOn(used, port)))) return [];
  const others = laggs.filter((lagg) => !isTestObject(ENTITIES.lagg, lagg));
  const used = [...inUse, ...vlans.map((v) => v.if), ...others.flatMap((l) => l.members ?? [])];
  const isFree = (port) => !used.some((one) => isOn(one, port));
  const listed = devices.filter((d) => d.mac && !d.in_use_by && isFree(d.if)).map((d) => d.if);
  // The API does not list a port that is in a LAGG, so the ones a test LAGG holds are added back.
  const held = laggs.filter((lagg) => isTestObject(ENTITIES.lagg, lagg)).flatMap((lagg) => lagg.members ?? []);
  return [...new Set([...listed, ...held.filter(isFree)])];
}

export const ENTITIES = {
  // First, so that the cleanup unassigns a port before it removes what the port belongs to.
  interface: {
    single: '/interface',
    list: '/interfaces',
    xml: 'interfaces/*',
    marks: ['descr'],
    apply: '/interface/apply',
    // Switched off and without an address it is only a name for a spare port.
    unsafe: (o) =>
      !isOn(o.enable) && (o.typev4 ?? 'none') === 'none' && (o.typev6 ?? 'none') === 'none'
        ? undefined
        : 'a test interface stays switched off and without an address',
  },
  rule: {
    single: '/firewall/rule',
    list: '/firewall/rules',
    xml: 'filter/rule',
    marks: ['descr'],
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
  staticRoute: {
    single: '/routing/static_route',
    list: '/routing/static_routes',
    xml: 'staticroutes/route',
    marks: ['descr'],
    apply: '/routing/apply',
    deleteInBody: true,
    unsafe: async (o, { fetchList }) => {
      if (!isOn(o.disabled)) return 'it would be enabled';
      if (!TEST_ROUTE.test(o.network)) return 'the network could be a real one';
      const gateway = (await fetchList('/routing/gateways')).find((g) => g.name === o.gateway);
      return isTestObject(ENTITIES.gateway, gateway) ? undefined : 'the route would use a gateway that is not a test gateway';
    },
  },
  gatewayGroup: {
    single: '/routing/gateway/group',
    list: '/routing/gateway/groups',
    xml: 'gateways/gateway_group',
    marks: ['name'],
    apply: '/routing/apply',
    deleteInBody: true,
    // A group cannot be disabled itself, so none of its members may carry traffic.
    unsafe: async (o, { fetchList }) => {
      if (!has(o.priorities)) return 'the group would have no known members';
      const gateways = await fetchList('/routing/gateways');
      const isTestGateway = ({ gateway: name }) => {
        const gateway = gateways.find((g) => g.name === name);
        return isTestObject(ENTITIES.gateway, gateway) && isOn(gateway.disabled);
      };
      if (!o.priorities.every(isTestGateway)) return 'a member is not a disabled test gateway';
      return o.priorities.every((m) => (m.virtual_ip ?? 'address') === 'address') ? undefined : 'a member would use a virtual IP';
    },
  },
  gateway: {
    single: '/routing/gateway',
    list: '/routing/gateways',
    xml: 'gateways/gateway_item',
    marks: ['name'],
    apply: '/routing/apply',
    deleteInBody: true,
    // A disabled gateway is never chosen as the default one, not even by "Automatic".
    unsafe: (o) => {
      if (!isOn(o.disabled)) return 'it would be enabled';
      if (!TEST_ROUTE.test(o.gateway)) return 'the address could be a real gateway';
      return o.monitor && !TEST_ROUTE.test(o.monitor) ? 'the monitor address could be a real one' : undefined;
    },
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
  lagg: {
    single: '/interface/lagg',
    list: '/interface/laggs',
    xml: 'laggs/lagg',
    marks: ['descr'],
    unsafe: async (o, { protectedInterfaces, fetchList }) => {
      if (o.proto !== 'none') return 'a test LAGG uses the protocol that passes no traffic';
      const spare = await sparePorts(fetchList);
      return has(o.members) && o.members.every((m) => spare.includes(m) && !protectedInterfaces.has(m))
        ? undefined
        : 'a LAGG may only take ports that carry nothing';
    },
  },
  greTunnel: {
    single: '/interface/gre',
    list: '/interface/gres',
    xml: 'gres/gre',
    marks: ['descr'],
    unsafe: async (o, context) => {
      if (await notFree([o.if], context)) return 'the tunnel would start at WAN, LAN or the interface this test comes in on';
      if (isOn(o.add_static_route)) return 'the tunnel would add a route';
      const isTest = (address, net) => !address || (net.test(address) && !String(address).includes('/'));
      const inTestNets =
        o.remote_addr && isTest(o.remote_addr, TEST_ROUTE) && isTest(o.tunnel_local_addr, TEST_ROUTE) && isTest(o.tunnel_remote_addr, TEST_ROUTE) &&
        isTest(o.tunnel_local_addr6, TEST_NET6) && isTest(o.tunnel_remote_addr6, TEST_NET6);
      return inTestNets ? undefined : 'the tunnel addresses could be real ones';
    },
  },
  interfaceGroup: {
    single: '/interface/group',
    list: '/interface/groups',
    xml: 'ifgroups/ifgroupentry',
    marks: ['ifname'],
    // Without members it is only a name in the configuration.
    unsafe: async (o, context) => {
      if (o.members !== undefined && !Array.isArray(o.members)) return 'the members are not a list';
      return (await notFree(o.members ?? [], context)) ? 'a group must not include WAN, LAN or the interface this test comes in on' : undefined;
    },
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
  ipsecPhase2: {
    single: '/vpn/ipsec/phase2',
    list: '/vpn/ipsec/phase2s',
    xml: 'ipsec/phase2',
    marks: ['descr'],
    apply: '/vpn/ipsec/apply',
    unsafe: async (o, { fetchList }) => {
      if (!isOn(o.disabled)) return 'it would be enabled';
      const parent = (await fetchList('/vpn/ipsec/phase1s')).find((p) => String(p.ikeid) === String(o.ikeid));
      return isTestObject(ENTITIES.ipsecPhase1, parent) && isOn(parent.disabled)
        ? undefined
        : 'the phase 2 would join a phase 1 that is not a disabled test phase 1';
    },
  },
  openvpnClient: {
    single: '/vpn/openvpn/client',
    list: '/vpn/openvpn/clients',
    xml: 'openvpn/openvpn-client',
    marks: ['description'],
    unsafe: (o) => {
      if (!isOn(o.disable)) return 'the client would be enabled';
      return TEST_NET.test(o.server_addr) ? undefined : 'a test client only names servers in 192.0.2.0/24';
    },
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
    marks: ['descr'],
    apply: '/services/dhcp_server/apply',
    unsafe: (o) => (/^02:00:5e:00:53:/i.test(o.mac) ? undefined : 'the MAC address could be a real device'),
  },
  hostOverride: {
    single: '/services/dns_resolver/host_override',
    list: '/services/dns_resolver/host_overrides',
    xml: 'unbound/hosts',
    marks: ['descr'],
    apply: '/services/dns_resolver/apply',
    unsafe: (o) => (String(o.domain).endsWith('.invalid') ? undefined : 'test names end in .invalid'),
  },
  forwarderOverride: {
    single: '/services/dns_forwarder/host_override',
    list: '/services/dns_forwarder/host_overrides',
    xml: 'dnsmasq/hosts',
    marks: ['descr'],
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
    marks: ['name'],
    unsafe: (o) => (has(o.priv) ? 'the test user would have privileges' : undefined),
  },
  group: {
    single: '/user/group',
    list: '/user/groups',
    xml: 'system/group',
    marks: ['name'],
    unsafe: (o) =>
      has(o.priv) || has(o.member) ? 'the test group would have members or privileges' : undefined,
  },
  tunable: {
    single: '/system/tunable',
    list: '/system/tunables',
    xml: 'sysctl/item',
    marks: ['tunable'],
  },
  certificate: {
    single: '/system/certificate',
    alsoMadeBy: '/system/certificate/signing_request',
    list: '/system/certificates',
    xml: 'cert',
    marks: ['descr'],
  },
  /** Not made in the UI, which has no page for it; the OpenVPN forms need one to choose. */
  certificateAuthority: {
    single: '/system/certificate_authority',
    list: '/system/certificate_authorities',
    xml: 'ca',
    marks: ['descr'],
    unsafe: (o) => (isOn(o.trust) ? 'the firewall itself would trust the test authority' : undefined),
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

export function entityMadeBy(apiPath) {
  return Object.values(ENTITIES).find((entity) => entity.single === apiPath || entity.alsoMadeBy === apiPath);
}
