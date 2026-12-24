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