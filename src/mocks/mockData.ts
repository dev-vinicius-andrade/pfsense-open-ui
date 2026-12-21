/**
 * Mock data for GitHub Pages demo deployment.
 * Activated when VITE_DEMO_MODE=true — all API calls return this data
 * instead of hitting a real pfSense instance.
 */

export const MOCK_SYSTEM_STATUS = {
  cpu_usage: 12,
  memory_usage: 34,
  disk_usage: 22,
  uptime: 1_232_000, // seconds (~14d 6h)
  load_average: [0.42, 0.38, 0.35],
  version: '2.9.0-RELEASE',
  platform: 'Netgate SG-3100',
};

export const MOCK_GATEWAYS = [
  { name: 'WAN_GW', address: '203.0.113.1', status: 'online', latency: 12.4, loss: 0 },
  { name: 'WAN_GWv6', address: '2001:db8::1', status: 'online', latency: 18.7, loss: 0 },
];

export const MOCK_INTERFACES = [
  { id: 'wan', name: 'WAN', descr: 'WAN', status: 'up', ipaddr: '203.0.113.42/24', media: '1000baseT <full-duplex>', in_bytes: 1_245_678_900, out_bytes: 876_543_210 },
  { id: 'lan', name: 'LAN', descr: 'LAN', status: 'up', ipaddr: '192.168.1.1/24', media: '1000baseT <full-duplex>', in_bytes: 987_654_321, out_bytes: 1_123_456_789 },
  { id: 'opt1', name: 'DMZ', descr: 'DMZ', status: 'up', ipaddr: '10.10.10.1/24', media: '1000baseT <full-duplex>', in_bytes: 45_678_900, out_bytes: 34_567_890 },
  { id: 'opt2', name: 'IOT', descr: 'IOT', status: 'down', ipaddr: '172.16.0.1/24', media: 'autoselect', in_bytes: 0, out_bytes: 0 },
];

export const MOCK_SERVICES = [
  { id: 'dhcpd', name: 'dhcpd', category: 'DHCP', description: 'DHCP Server', status: 'running' },
  { id: 'unbound', name: 'unbound', category: 'DNS', description: 'DNS Resolver', status: 'running' },
  { id: 'ntpd', name: 'ntpd', category: 'NTP', description: 'NTP Service', status: 'running' },
  { id: 'sshd', name: 'sshd', category: 'SSH', description: 'Secure Shell', status: 'running' },
  { id: 'openvpn', name: 'openvpn', category: 'VPN', description: 'OpenVPN Server', status: 'running' },
  { id: 'wireguard', name: 'wireguard', category: 'VPN', description: 'WireGuard', status: 'stopped' },
];

export const MOCK_FIREWALL_RULES = [
  // LAN rules
  { id: 0, position: 0, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'any', destination_port: '443', description: 'Allow HTTPS outbound' },
  { id: 1, position: 1, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'any', destination_port: '80', description: 'Allow HTTP outbound' },
  { id: 2, position: 2, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'udp', source_type: 'any', destination_type: 'any', destination_port: '53', description: 'Allow DNS outbound' },
  { id: 3, position: 3, enabled: false, action: 'block', interface: 'lan', address_family: 'inet', protocol: 'any', source_type: 'single', source_address: '192.168.1.100', destination_type: 'any', description: 'Block guest device' },
  { id: 4, position: 4, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '192.168.1.10', destination_port: '22', description: 'SSH to management server' },
  // WAN rules
  { id: 5, position: 0, enabled: true, action: 'block', interface: 'wan', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'any', description: 'Default deny all' },
  { id: 6, position: 1, enabled: true, action: 'pass', interface: 'wan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '203.0.113.42', destination_port: '443', description: 'Allow HTTPS inbound to WAN IP' },
  { id: 7, position: 2, enabled: true, action: 'pass', interface: 'wan', address_family: 'inet', protocol: 'icmp', source_type: 'any', destination_type: 'any', description: 'Allow ICMP echo reply' },
  // DMZ (opt1) rules
  { id: 8, position: 0, enabled: true, action: 'pass', interface: 'opt1', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '10.10.10.10', destination_port: '80', description: 'Allow HTTP to web server' },
  { id: 9, position: 1, enabled: true, action: 'pass', interface: 'opt1', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '10.10.10.10', destination_port: '443', description: 'Allow HTTPS to web server' },
  { id: 10, position: 2, enabled: true, action: 'block', interface: 'opt1', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'network', destination_address: '192.168.1.0/24', description: 'Block DMZ to LAN access' },
  // IOT (opt2) rules
  { id: 11, position: 0, enabled: true, action: 'pass', interface: 'opt2', address_family: 'inet', protocol: 'udp', source_type: 'any', destination_type: 'any', destination_port: '53', description: 'Allow DNS for IoT devices' },
  { id: 12, position: 1, enabled: true, action: 'block', interface: 'opt2', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'network', destination_address: '192.168.1.0/24', description: 'Block IoT to LAN' },
  { id: 13, position: 2, enabled: false, action: 'pass', interface: 'opt2', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'any', destination_port: '8883', description: 'MQTT TLS (disabled)' },
  // Floating rules
  { id: 14, position: 0, enabled: true, action: 'pass', interface: '', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'any', description: 'Allow established/related' },
  { id: 15, position: 1, enabled: true, action: 'block', interface: '', address_family: 'inet', protocol: 'any', source_type: 'alias', source_address: 'BlockList', destination_type: 'any', description: 'Block known bad IPs globally' },
];

// Field names follow PortForward / OutboundNatMapping / OneToOneNatMapping in src/api/modules/nat.ts
// (and docker/mock-api/src/routes/nat.ts).
export const MOCK_NAT_PORT_FORWARDS = [
  { id: 0, disabled: false, noreplyto: false, natreflection: 'default', interface: 'wan', ipprotocol: 'inet', protocol: 'tcp', source: 'any', destination: 'wan_address', destport: '443', target: '192.168.1.10', local_port: '443', descr: 'HTTPS to web server', nosync: false },
  { id: 1, disabled: false, noreplyto: false, natreflection: 'default', interface: 'wan', ipprotocol: 'inet', protocol: 'tcp', source: 'any', destination: 'wan_address', destport: '2222', target: '192.168.1.10', local_port: '22', descr: 'SSH to management (alt port)', nosync: false },
];

export const MOCK_NAT_OUTBOUND_MAPPINGS = [
  { id: 0, disabled: false, nonat: false, interface: 'wan', ipprotocol: 'inet', protocol: 'any', source: '192.168.1.0/24', destination: 'any', target: 'wan_address', staticnatport: false, nosync: false, descr: 'LAN to WAN' },
  { id: 1, disabled: false, nonat: false, interface: 'wan', ipprotocol: 'inet', protocol: 'any', source: '10.10.10.0/24', destination: 'any', target: 'wan_address', staticnatport: true, nosync: false, descr: 'DMZ to WAN (static port)' },
];

export const MOCK_NAT_ONE_TO_ONE_MAPPINGS = [
  { id: 0, disabled: false, interface: 'wan', ipprotocol: 'inet', external: '198.51.100.20', source: '192.168.1.20', destination: 'any', natreflection: 'default', nosync: false, descr: 'Mail server' },
];

export const MOCK_DHCP_LEASES = [
  { ip_address: '192.168.1.100', mac_address: 'aa:bb:cc:dd:ee:01', hostname: 'desktop-pc', starts: '2026-11-23T08:00:00Z', ends: '2026-11-24T08:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.101', mac_address: 'aa:bb:cc:dd:ee:02', hostname: 'laptop', starts: '2026-11-23T10:30:00Z', ends: '2026-11-24T10:30:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.102', mac_address: 'aa:bb:cc:dd:ee:03', hostname: 'phone', starts: '2026-11-23T12:00:00Z', ends: '2026-11-24T12:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.150', mac_address: 'aa:bb:cc:dd:ee:10', hostname: 'printer', starts: '2026-11-20T00:00:00Z', ends: '2027-11-20T00:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.103', mac_address: 'aa:bb:cc:dd:ee:04', hostname: 'tablet', starts: '2026-11-22T06:00:00Z', ends: '2026-11-23T06:00:00Z', status: 'expired', interface: 'lan' },
  { ip_address: '192.168.1.104', mac_address: 'aa:bb:cc:dd:ee:05', hostname: 'guest-phone', starts: '2026-11-23T14:00:00Z', ends: '2026-11-23T14:30:00Z', status: 'released', interface: 'opt1' },
  { ip_address: '10.10.10.50', mac_address: 'aa:bb:cc:dd:ee:06', hostname: 'dmz-server', starts: '2026-11-23T09:00:00Z', ends: '2026-11-24T09:00:00Z', status: 'active', interface: 'opt1' },
];

export const MOCK_ARP_ENTRIES = [
  { ip_address: '192.168.1.100', mac_address: 'aa:bb:cc:dd:ee:01', interface: 'lan', expires: '1200', type: 'dynamic' as const },
  { ip_address: '192.168.1.101', mac_address: 'aa:bb:cc:dd:ee:02', interface: 'lan', expires: '900', type: 'dynamic' as const },
  { ip_address: '192.168.1.102', mac_address: 'aa:bb:cc:dd:ee:03', interface: 'lan', expires: '600', type: 'dynamic' as const },
  { ip_address: '192.168.1.1', mac_address: '00:11:22:33:44:55', interface: 'wan', type: 'permanent' as const },
  { ip_address: '10.10.10.50', mac_address: 'aa:bb:cc:dd:ee:06', interface: 'opt1', expires: '1800', type: 'dynamic' as const },
  { ip_address: '192.168.1.150', mac_address: 'aa:bb:cc:dd:ee:10', interface: 'lan', type: 'static' as const },
];

export const MOCK_USERS = [
  { username: 'admin', scope: 'local', groups: ['admins'], privileges: ['page-all'], disabled: false },
  { username: 'readonly', scope: 'local', groups: ['viewers'], privileges: ['page-dashboard-all', 'page-status-all'], disabled: false },
];

export const MOCK_LOGS = Array.from({ length: 50 }, (_, i) => ({
  timestamp: new Date(Date.now() - i * 60_000).toISOString(),
  severity: i % 20 === 0 ? 'error' : i % 7 === 0 ? 'warning' : 'info',
  source: ['firewall', 'system', 'dhcpd', 'unbound'][i % 4],
  message: [
    'Blocked TCP 10.0.0.5:44321 → 203.0.113.42:22 (WAN)',
    'User admin logged in from 192.168.1.100',
    'DHCPDISCOVER from aa:bb:cc:dd:ee:04 via lan',
    'resolvconf: nameserver updated',
    'kernel: igb0: link state changed to UP',
    'unbound: query A example.com from 192.168.1.101',
  ][i % 6],
}));

export const MOCK_STATE_TABLE_SIZE = { count: 247, max: 131072, usage_percent: (247 / 131072) * 100 };

export const MOCK_ALIASES = [
  { id: 0, name: 'RFC1918', type: 'network', descr: 'Private RFC1918 networks', address: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'], detail: ['', '', ''] },
  { id: 1, name: 'WebServers', type: 'host', descr: 'Production web servers', address: ['192.168.1.10', '192.168.1.11'], detail: ['web1', 'web2'] },
  { id: 2, name: 'AllowedPorts', type: 'port', descr: 'Commonly allowed outbound ports', address: ['80', '443', '53', '22'], detail: ['', '', '', ''] },
];

export const MOCK_SCHEDULES = [
  { id: 0, name: 'BusinessHours', descr: 'Monday-Friday 8am-6pm', active: false, timerange: [{ id: 0, position: [1, 2, 3, 4, 5], month: null, day: null, hour: '08:00-18:00', rangedescr: '' }] },
  { id: 1, name: 'Weekend', descr: 'Saturday and Sunday all day', active: false, timerange: [{ id: 0, position: [6, 7], month: null, day: null, hour: '00:00-23:59', rangedescr: '' }] },
  { id: 2, name: 'Holidays', descr: 'Christmas and New Year', active: false, timerange: [{ id: 0, position: null, month: [12, 1], day: [25, 1], hour: '00:00-23:59', rangedescr: 'Fixed dates' }] },
];

export const MOCK_FIREWALL_ADVANCED_SETTINGS = {
  disable_filter: false,
  allow_private_networks: false,
  bogon_networks: true,
  rfc_1918: true,
  max_states: 131072,
  max_src_nodes: 1000,
  max_src_conn: 1000,
  max_src_conn_rate_count: 100,
  max_src_conn_rate_seconds: 10,
};