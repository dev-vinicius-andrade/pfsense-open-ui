/**
 * Sample data in the shapes the real pfSense REST API v2 returns, shared by the browser demo and
 * `docker/mock-api`. Like `restStore.ts`, both copies of this file must stay identical.
 */

type Row = Record<string, unknown>;

const rule = (over: Row): Row => ({
  type: 'pass', interface: ['lan'], ipprotocol: 'inet', protocol: 'tcp', icmptype: null, source: 'any', source_port: null,
  destination: 'any', destination_port: null, descr: '', disabled: false, log: false, sched: null, gateway: null,
  floating: false, quick: null, direction: null, associated_rule_id: null, statetype: 'keep state', tcp_flags_any: false,
  tcp_flags_out_of: null, tcp_flags_set: null, tag: '', dscp: null, dnpipe: null, pdnpipe: null, defaultqueue: null,
  ackqueue: null, ...over,
});

export const SEED_FIREWALL_RULES: Row[] = [
  // Floating rules come first in the config but keep their own tab; WAN and LAN rules are interleaved on purpose,
  // so a rule's position in its tab is not its API id.
  rule({ interface: ['wan', 'lan'], floating: true, quick: false, direction: 'any', protocol: null, descr: 'Allow established/related' }),
  rule({ type: 'block', interface: ['wan'], floating: true, quick: true, direction: 'in', protocol: null, source: 'BlockList', descr: 'Block known bad IPs globally' }),
  rule({ type: 'block', interface: ['wan'], protocol: null, descr: 'Default deny all' }),
  rule({ destination_port: '443', descr: 'Allow HTTPS outbound' }),
  rule({ interface: ['wan'], destination: '203.0.113.42', destination_port: '443', descr: 'Allow HTTPS inbound to WAN IP' }),
  rule({ destination_port: '80', descr: 'Allow HTTP outbound' }),
  rule({ protocol: 'udp', destination_port: '53', descr: 'Allow DNS outbound' }),
  rule({ type: 'block', protocol: null, source: '192.168.1.100', disabled: true, descr: 'Block guest device' }),
  rule({ interface: ['wan'], protocol: 'icmp', icmptype: ['any'], descr: 'Allow ICMP echo reply' }),
  rule({ destination: '192.168.1.10', destination_port: '22', descr: 'SSH to management server' }),
  rule({ interface: ['opt1'], destination: '10.10.10.10', destination_port: '80', descr: 'Allow HTTP to web server' }),
  rule({ interface: ['opt1'], destination: '10.10.10.10', destination_port: '443', descr: 'Allow HTTPS to web server' }),
  rule({ type: 'block', interface: ['opt1'], protocol: null, destination: '192.168.1.0/24', descr: 'Block DMZ to LAN access' }),
  rule({ interface: ['opt2'], protocol: 'udp', destination_port: '53', descr: 'Allow DNS for IoT devices' }),
  rule({ type: 'block', interface: ['opt2'], protocol: null, destination: '192.168.1.0/24', descr: 'Block IoT to LAN' }),
  rule({ interface: ['opt2'], destination_port: '8883', disabled: true, descr: 'MQTT TLS (disabled)' }),
].map((r, i) => ({ ...r, tracker: 1_700_000_000 + i }));

const portForward = (over: Row): Row => ({
  interface: 'wan', ipprotocol: 'inet', protocol: 'tcp', source: 'any', source_port: null, destination: 'wan:ip', destination_port: null,
  target: '', local_port: null, disabled: false, nordr: false, nosync: false, descr: '', natreflection: null, associated_rule_id: '', ...over,
});

export const SEED_PORT_FORWARDS: Row[] = [
  portForward({ destination_port: '443', target: '192.168.1.10', local_port: '443', descr: 'HTTPS to web server' }),
  portForward({ destination_port: '2222', target: '192.168.1.10', local_port: '22', descr: 'SSH to management (alt port)' }),
];

const outbound = (over: Row): Row => ({
  interface: 'wan', protocol: null, disabled: false, nonat: false, nosync: false, source: 'any', source_port: null, destination: 'any',
  destination_port: null, target: '', target_subnet: null, static_nat_port: false, nat_port: '', poolopts: null, source_hash_key: null, descr: '', ...over,
});

export const SEED_OUTBOUND_MAPPINGS: Row[] = [
  outbound({ source: '192.168.1.0/24', target: 'wan:ip', descr: 'LAN to WAN' }),
  outbound({ source: '10.10.10.0/24', target: 'wan:ip', static_nat_port: true, nat_port: null, descr: 'DMZ to WAN (static port)' }),
];

export const SEED_ONE_TO_ONE_MAPPINGS: Row[] = [
  { interface: 'wan', ipprotocol: 'inet', external: '198.51.100.20', source: '192.168.1.20', destination: 'any', disabled: false, nobinat: false, natreflection: null, descr: 'Mail server' },
];

export const SEED_VIRTUAL_IPS: Row[] = [
  { mode: 'carp', interface: 'wan', type: 'single', subnet: '198.51.100.10', subnet_bits: 32, descr: 'WAN CARP VIP', noexpand: false, vhid: 1, advbase: 1, advskew: 0, password: 'sample' },
  { mode: 'ipalias', interface: 'lan', type: 'single', subnet: '192.168.1.100', subnet_bits: 32, descr: 'LAN IP Alias', noexpand: false, vhid: null, advbase: null, advskew: null },
  { mode: 'proxyarp', interface: 'opt1', type: 'network', subnet: '10.10.10.0', subnet_bits: 24, descr: 'DMZ Proxy ARP Range', noexpand: true, vhid: null, advbase: null, advskew: null },
];

const iface = (over: Row): Row => ({
  enable: true, descr: '', spoofmac: '', mtu: null, mss: null, media: '', mediaopt: '', blockpriv: false, blockbogons: false,
  typev4: 'none', ipaddr: null, subnet: null, gateway: null, typev6: 'none', ipaddrv6: null, subnetv6: null, gatewayv6: null,
  track6_interface: null, track6_prefix_id_hex: null, prefix_6rd: null, gateway_6rd: null, prefix_6rd_v4plen: null,
  dhcphostname: null, alias_address: null, alias_subnet: null, dhcprejectfrom: null, adv_dhcp_config_advanced: null,
  adv_dhcp_pt_values: null, adv_dhcp_pt_timeout: null, adv_dhcp_pt_retry: null, adv_dhcp_pt_select_timeout: null, adv_dhcp_pt_reboot: null,
  adv_dhcp_pt_backoff_cutoff: null, adv_dhcp_pt_initial_interval: null, adv_dhcp_send_options: null, adv_dhcp_request_options: null,
  adv_dhcp_required_options: null, adv_dhcp_option_modifiers: null, adv_dhcp_config_file_override: null, adv_dhcp_config_file_override_path: null,
  ipv6usev4iface: null, slaacusev4iface: null, dhcp6prefixonly: null, dhcp6_ia_pd_len: null, ...over,
});

/** `/interfaces` has no link state: the UI takes it from `/status/interfaces`. */
export const SEED_INTERFACES: Row[] = [
  iface({ id: 'wan', if: 'em0', descr: 'WAN', typev4: 'dhcp', ipaddr: 'dhcp', dhcphostname: '', alias_address: '', alias_subnet: 32, dhcprejectfrom: [], blockbogons: true }),
  iface({ id: 'lan', if: 'em1', descr: 'LAN', typev4: 'static', ipaddr: '192.168.1.1', subnet: 24, typev6: 'staticv6', ipaddrv6: 'fd00:1::1', subnetv6: 64, blockpriv: true }),
  iface({ id: 'opt1', if: 'em2', descr: 'DMZ', typev4: 'static', ipaddr: '10.10.10.1', subnet: 24 }),
  iface({ id: 'opt2', if: 'em3', descr: 'IOT', typev4: 'static', ipaddr: '172.16.0.1', subnet: 24, blockpriv: true }),
];

const link = (name: string, descr: string, hwif: string, over: Row): Row => ({
  name, descr, hwif, status: 'up', macaddr: `52:54:00:12:34:0${hwif.slice(-1)}`, mtu: '1500', media: '1000baseT <full-duplex>',
  ipaddr: '', subnet: '', ipaddrv6: '', subnetv6: '', inbytes: 0, outbytes: 0, inpkts: 0, outpkts: 0, inerrs: 0, outerrs: 0, ...over,
});

/** `/status/interfaces`: live state, keyed by `name` (the interface id), with the leased address and hardware MAC. */
export const SEED_INTERFACE_STATUS: Row[] = [
  link('wan', 'WAN', 'em0', { ipaddr: '203.0.113.42', subnet: '255.255.255.0', inbytes: 1_245_678_900, outbytes: 876_543_210, inpkts: 1_034_221, outpkts: 812_004 }),
  link('lan', 'LAN', 'em1', { ipaddr: '192.168.1.1', subnet: '255.255.255.0', ipaddrv6: 'fd00:1::1', subnetv6: '64', inbytes: 987_654_321, outbytes: 1_123_456_789, inpkts: 802_113, outpkts: 990_451 }),
  link('opt1', 'DMZ', 'em2', { ipaddr: '10.10.10.1', subnet: '255.255.255.0', inbytes: 45_678_900, outbytes: 34_567_890, inpkts: 40_112, outpkts: 31_870 }),
  link('opt2', 'IOT', 'em3', { status: 'down', ipaddr: '172.16.0.1', subnet: '255.255.255.0', media: 'autoselect' }),
];

const port = (name: string): Row => ({
  id: name, if: name, mac: `52:54:00:12:34:0${name.slice(-1)}`, dmesg: 'Intel(R) PRO/1000 Network Connection', in_use_by: null,
});

/** Physical ports: em4 and em5 are free, em6 and em7 are in the LAGG. Who uses a port is worked out when it is asked for. */
export const SEED_PORTS: Row[] = ['em0', 'em1', 'em2', 'em3', 'em4', 'em5', 'em6', 'em7'].map(port);

export const SEED_LAGGS: Row[] = [
  { laggif: 'lagg0', descr: 'Core switch uplink', members: ['em6', 'em7'], proto: 'lacp', lacptimeout: 'fast', lagghash: 'l2,l3,l4', failovermaster: null },
];

const gre = (over: Row): Row => ({
  descr: '', add_static_route: false, tunnel_local_addr: null, tunnel_remote_addr: null, tunnel_remote_net: null,
  tunnel_local_addr6: null, tunnel_remote_addr6: null, tunnel_remote_net6: null, ...over,
});

/** The first one is what the stock GUI saves: `''` where the API has null. */
export const SEED_GRES: Row[] = [
  gre({
    if: 'wan', greif: 'gre0', descr: 'Site-to-Site GRE', remote_addr: '198.51.100.50', tunnel_local_addr: '10.255.0.1',
    tunnel_remote_addr: '10.255.0.2', tunnel_remote_net: 30, tunnel_local_addr6: '', tunnel_remote_addr6: '',
  }),
  gre({
    if: 'wan', greif: 'gre1', descr: 'Branch Office Tunnel', remote_addr: '198.51.100.60',
    tunnel_local_addr6: 'fd00:255::1', tunnel_remote_addr6: 'fd00:255::2', tunnel_remote_net6: 128,
  }),
];

export const SEED_INTERFACE_GROUPS: Row[] = [
  { ifname: 'Uplinks', members: ['wan'], descr: 'Interfaces with a way out' },
  { ifname: 'Trusted', members: ['lan', 'opt1'], descr: 'Internal networks' },
];

const dhcpServer = (id: string, range_from: string, range_to: string): Row => ({
  id, interface: id, enable: true, range_from, range_to, domain: '', dnsserver: [], gateway: '', defaultleasetime: 7200,
  maxleasetime: 86400, denyunknown: null,
});

export const SEED_DHCP_SERVERS: Row[] = [
  dhcpServer('lan', '192.168.1.100', '192.168.1.200'),
  dhcpServer('opt1', '10.10.10.100', '10.10.10.200'),
  dhcpServer('opt2', '172.16.0.100', '172.16.0.200'),
];

const staticMap = (parent_id: string, mac: string, ipaddr: string, hostname: string, descr: string): Row => ({
  parent_id, mac, ipaddr, hostname, descr, cid: null, domain: '', domainsearchlist: [], defaultleasetime: 7200,
  maxleasetime: 86400, gateway: '', dnsserver: [], winsserver: [], ntpserver: [], arp_table_static_entry: false,
});

/** Numbered per DHCP server: `lan` 0 and `opt1` 0 are different mappings. */
export const SEED_STATIC_MAPPINGS: Row[] = [
  staticMap('lan', '00:1A:2B:3C:4D:5E', '192.168.1.10', 'gateway-printer', 'Office printer'),
  staticMap('lan', 'AA:BB:CC:DD:EE:01', '192.168.1.20', 'nas-server', 'NAS storage'),
  staticMap('lan', 'AA:BB:CC:DD:EE:02', '192.168.1.30', 'dev-workstation', 'Developer workstation'),
  staticMap('opt1', '11:22:33:44:55:66', '10.10.10.10', 'web-server', 'Public web server'),
  staticMap('opt1', '11:22:33:44:55:77', '10.10.10.20', 'mail-server', 'Mail relay'),
  staticMap('opt2', 'DE:AD:BE:EF:00:01', '172.16.0.10', 'smart-thermostat', 'IoT thermostat'),
  staticMap('opt2', 'DE:AD:BE:EF:00:02', '172.16.0.20', 'security-camera', 'Front door camera'),
  staticMap('opt2', 'DE:AD:BE:EF:00:03', '172.16.0.30', 'smart-lock', 'Main entrance lock'),
];

const lease = (ip: string, mac: string, hostname: string | null, iface: string, starts: string | null, ends: string | null, active_status = 'active'): Row => ({
  ip, mac, hostname, if: iface, starts, ends, active_status, online_status: active_status === 'active' ? 'active/online' : 'idle/offline', descr: null,
});

/** Times are written like the appliance writes them (no zone); a static lease has none. */
export const SEED_DHCP_LEASES: Row[] = [
  lease('192.168.1.100', 'aa:bb:cc:dd:ee:01', 'desktop-pc', 'lan', '2026/11/23 08:00:00', '2026/11/24 08:00:00'),
  lease('192.168.1.101', 'aa:bb:cc:dd:ee:02', 'laptop', 'lan', '2026/11/23 10:30:00', '2026/11/24 10:30:00'),
  lease('192.168.1.102', 'aa:bb:cc:dd:ee:03', 'phone', 'lan', '2026/11/23 12:00:00', '2026/11/24 12:00:00'),
  lease('192.168.1.150', 'aa:bb:cc:dd:ee:10', 'printer', 'lan', null, null, 'static'),
  lease('192.168.1.103', 'aa:bb:cc:dd:ee:04', 'tablet', 'lan', '2026/11/22 06:00:00', '2026/11/23 06:00:00', 'expired'),
  lease('192.168.1.104', 'aa:bb:cc:dd:ee:05', null, 'opt1', '2026/11/23 14:00:00', '2026/11/23 14:30:00', 'expired'),
  lease('10.10.10.50', 'aa:bb:cc:dd:ee:06', 'dmz-server', 'opt1', '2026/11/23 09:00:00', '2026/11/24 09:00:00'),
];

/** `status` is only ever `online` or `down`; trouble below that level is in `substatus`. */
export const SEED_GATEWAY_STATUS: Row[] = [
  { name: 'WAN_GW', srcip: '203.0.113.42', monitorip: '203.0.113.1', delay: 12.4, stddev: 0.8, loss: 0, status: 'online', substatus: 'none' },
  { name: 'WAN_GWv6', srcip: '2001:db8::42', monitorip: '2001:db8::1', delay: 18.7, stddev: 1.1, loss: 0, status: 'online', substatus: 'none' },
];

const gateway = (over: Row): Row => ({
  descr: '', disabled: false, ipprotocol: 'inet', monitor_disable: false, monitor: null, action_disable: false, force_down: false,
  dpinger_dont_add_static_route: false, gw_down_kill_states: '', nonlocalgateway: false, weight: 1, data_payload: 1,
  latencylow: 200, latencyhigh: 500, losslow: 10, losshigh: 20, interval: 500, loss_interval: 2000, time_period: 60000,
  alert_interval: 1000, ...over,
});

/** `/routing/gateways` only has the gateways of the configuration; WAN_GWv6 is dynamic and only shows in the status. */
export const SEED_GATEWAYS: Row[] = [
  gateway({ name: 'WAN_GW', interface: 'wan', gateway: '203.0.113.1', descr: 'Internet uplink' }),
  gateway({ name: 'DMZ_CORE', interface: 'opt1', gateway: '10.10.10.254', descr: 'Core switch in the DMZ', monitor_disable: true }),
];

export const SEED_STATIC_ROUTES: Row[] = [
  { network: '10.20.0.0/16', gateway: 'DMZ_CORE', descr: 'Lab networks', disabled: false },
];

export const SEED_ALIASES: Row[] = [
  { id: 0, name: 'RFC1918', type: 'network', descr: 'Private RFC1918 networks', address: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'], detail: ['', '', ''] },
  { id: 1, name: 'WebServers', type: 'host', descr: 'Production web servers', address: ['192.168.1.10', '192.168.1.11'], detail: ['web1', 'web2'] },
  { id: 2, name: 'AllowedPorts', type: 'port', descr: 'Commonly allowed outbound ports', address: ['80', '443', '53', '22'], detail: ['', '', '', ''] },
  { id: 3, name: 'BlockList', type: 'network', descr: 'Known bad networks', address: ['192.0.2.0/24'], detail: [''] },
];

const state = (id: number, protocol: string, source: string, destination: string, st: string): Row => ({
  id, interface: 'LAN', protocol, direction: 'out', source, destination, state: st, age: '00:01:12', expires_in: '23:59:48',
  packets_total: 42, bytes_total: 18211,
});

/** Two states between the same two hosts, and one IPv6 state the way pf writes it. */
export const SEED_STATES: Row[] = [
  state(0, 'tcp', '192.168.1.100:51514', '198.51.100.20:443', 'ESTABLISHED:ESTABLISHED'),
  state(1, 'udp', '192.168.1.100:51820', '198.51.100.20:443', 'MULTIPLE:MULTIPLE'),
  state(2, 'udp', '192.168.1.101:40022', '1.1.1.1:53', 'SINGLE:NO_TRAFFIC'),
  state(3, 'tcp', '192.168.1.10:443', '198.51.100.77:60311', 'ESTABLISHED:ESTABLISHED'),
  state(4, 'tcp', 'fd00:1::10[50222]', '2001:db8::1[443]', 'ESTABLISHED:ESTABLISHED'),
];

export const SEED_CERTIFICATE_AUTHORITIES: Row[] = [
  { id: 0, refid: '66f1a2b3c4d5e', descr: 'Demo CA', caref: null, trust: false, randomserial: true, serial: 3, crt: '-----BEGIN CERTIFICATE-----\nZGVtbyBDQQ==\n-----END CERTIFICATE-----\n' },
];

export const SEED_CERTIFICATES: Row[] = [
  { id: 0, refid: '66f1a2b3c4d5f', descr: 'webConfigurator default', type: 'server', caref: null, crt: '' },
  { id: 1, refid: '66f1a2b3c4d60', descr: 'OpenVPN server', type: 'server', caref: '66f1a2b3c4d5e', crt: '' },
];

const available = (shortname: string, version: string, descr: string, deps: string[] = []): Row => ({
  name: `pfSense-pkg-${shortname}`, shortname, version, descr, deps,
});
export const SEED_AVAILABLE_PACKAGES: Row[] = [
  available('acme', '1.0', 'Automated Certificate Management Environment, for automated use of LetsEncrypt certificates.', ['acme.sh-3.1.1', 'socat-1.8.0.3']),
  available('haproxy', '0.63_11', 'The Reliable, High Performance TCP/HTTP(S) Load Balancer.', ['haproxy-3.0.5']),
  available('Cron', '0.3.8_6', 'The cron utility is used to manage commands on a schedule.'),
  available('nmap', '1.4.4_9', 'NMap is a utility for network exploration or security auditing.', ['nmap-7.95']),
  available('sudo', '0.3_8', 'sudo allows delegation of privileges to users in the shell.', ['sudo-1.9.16p2_1']),
  available('WireGuard', '0.2.9_4', 'WireGuard is a new VPN Protocol that utilizes state-of-the-art cryptography.', ['wireguard-tools-lite-1.0.20210914_3']),
];
// The REST API package is not in Netgate's repository, so it has no latest version.
export const SEED_PACKAGES: Row[] = [
  { name: 'pfSense-pkg-acme', shortname: 'acme', descr: 'Automated Certificate Management Environment.', installed_version: '1.0', latest_version: '1.0', update_available: false },
  { name: 'pfSense-pkg-haproxy', shortname: 'haproxy', descr: 'TCP/HTTP(S) load balancer.', installed_version: '0.63_11', latest_version: '0.63_11', update_available: false },
  { name: 'pfSense-pkg-Cron', shortname: 'Cron', descr: 'The cron utility is used to manage commands on a schedule.', installed_version: '0.3.8_6', latest_version: '0.3.8_6', update_available: false },
  { name: 'pfSense-pkg-RESTAPI', shortname: 'RESTAPI', descr: 'pfSense REST API package', installed_version: '2.11.1', latest_version: null, update_available: false },
];

export const SEED_USERS: Row[] = [
  { name: 'admin', descr: 'System Administrator', scope: 'system', password: 'kept on the firewall', priv: [], disabled: false, expires: '' },
  { name: 'readonly', descr: 'Read-only operator', scope: 'user', password: 'kept on the firewall', priv: [], disabled: false, expires: '' },
];
export const SEED_USER_GROUPS: Row[] = [
  { name: 'admins', description: 'System Administrators', member: ['admin'], priv: ['page-all'], scope: 'system' },
  { name: 'all', description: 'All Users', member: ['admin', 'readonly'], priv: [], scope: 'system' },
  { name: 'viewers', description: 'Read-only', member: ['readonly'], priv: ['page-dashboard-all'], scope: 'local' },
];
const queue = (id: number, name: string, extra: Row = {}): Row => ({
  id, name, enabled: true, priority: null, qlimit: 50, description: '', default: false, bandwidth: 20, bandwidthtype: '%', ...extra,
});
export const SEED_SHAPERS: Row[] = [
  {
    interface: 'wan', enabled: true, scheduler: 'HFSC', bandwidth: 100, bandwidthtype: 'Mb', qlimit: 50, tbrconfig: null,
    queue: [queue(0, 'qDefault', { default: true }), queue(1, 'qVoIP', { description: 'Phones', bandwidth: 10 })],
  },
];
export const SEED_LIMITERS: Row[] = [
  {
    name: 'GuestDownload', enabled: true, description: 'Per guest host', mask: 'dstaddress', maskbits: 32, maskbitsv6: 128,
    aqm: 'droptail', sched: 'wf2q+', bandwidth: [{ bw: 20, bwscale: 'Mb', bwsched: 'none' }], queue: [], qlimit: null, ecn: false,
    delay: null, plr: null, buckets: null,
  },
];
export const SEED_NPT_RULES: Row[] = [
  {
    interface: 'wan', disabled: false, descr: 'LAN prefix', src: 'fd00:10::', srcmask: 64, srcnot: false,
    dsttype: 'network', dst: '2001:db8:10::', dstmask: 64, dstnot: false,
  },
];

export const SEED_ARP_ENTRIES: Row[] = [
  { ip_address: '192.168.1.100', mac_address: 'aa:bb:cc:dd:ee:01', interface: 'lan', expires: '1200', type: 'dynamic' },
  { ip_address: '192.168.1.101', mac_address: 'aa:bb:cc:dd:ee:02', interface: 'lan', expires: '900', type: 'dynamic' },
  { ip_address: '192.168.1.102', mac_address: 'aa:bb:cc:dd:ee:03', interface: 'lan', expires: '600', type: 'dynamic' },
  { ip_address: '192.168.1.1', mac_address: '00:11:22:33:44:55', interface: 'wan', type: 'permanent' },
  { ip_address: '10.10.10.50', mac_address: 'aa:bb:cc:dd:ee:06', interface: 'opt1', expires: '1800', type: 'dynamic' },
  { ip_address: '192.168.1.150', mac_address: 'aa:bb:cc:dd:ee:10', interface: 'lan', type: 'static' },
];

export const SEED_PF_TABLES: Row[] = [
  { id: 'bogons', name: 'bogons', entries: ['0.0.0.0/8', '127.0.0.0/8', '192.0.2.0/24'] },
  { id: 'sshguard', name: 'sshguard', entries: ['203.0.113.77'] },
  { id: 'virusprot', name: 'virusprot', entries: [] },
];

export const REST_SEED: Record<string, Row[]> = {
  '/users': SEED_USERS,
  '/user/groups': SEED_USER_GROUPS,
  '/firewall/traffic_shapers': SEED_SHAPERS,
  '/firewall/traffic_shaper/limiters': SEED_LIMITERS,
  '/openui/firewall/nat/npt/rules': SEED_NPT_RULES,
  '/diagnostics/arp_table': SEED_ARP_ENTRIES,
  '/diagnostics/tables': SEED_PF_TABLES,
  '/services/service_watchdogs': [{ name: 'unbound', description: 'DNS Resolver', notify: true, enabled: true }],
  '/services/dns_resolver/access_lists': [
    { name: 'Guests', action: 'allow', description: '', networks: [{ network: '10.10.20.0', mask: 24, description: '' }] },
  ],
  '/firewall/rules': SEED_FIREWALL_RULES,
  '/firewall/nat/port_forwards': SEED_PORT_FORWARDS,
  '/firewall/nat/outbound/mappings': SEED_OUTBOUND_MAPPINGS,
  '/firewall/nat/one_to_one/mappings': SEED_ONE_TO_ONE_MAPPINGS,
  '/firewall/virtual_ips': SEED_VIRTUAL_IPS,
  '/firewall/states': SEED_STATES,
  '/system/certificates': SEED_CERTIFICATES,
  '/system/certificate_authorities': SEED_CERTIFICATE_AUTHORITIES,
  '/system/package/available': SEED_AVAILABLE_PACKAGES,
  '/system/packages': SEED_PACKAGES,
  '/interfaces': SEED_INTERFACES,
  '/interface/available_interfaces': SEED_PORTS,
  '/interface/laggs': SEED_LAGGS,
  '/interface/gres': SEED_GRES,
  '/interface/groups': SEED_INTERFACE_GROUPS,
  '/routing/gateways': SEED_GATEWAYS,
  '/routing/static_routes': SEED_STATIC_ROUTES,
  '/services/dhcp_servers': SEED_DHCP_SERVERS,
  '/services/dhcp_server/static_mappings': SEED_STATIC_MAPPINGS,
};
