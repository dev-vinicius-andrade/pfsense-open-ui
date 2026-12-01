/**
 * Data Source Registry for the Component Designer.
 * Populated from mockClient.ts endpoints to provide available data sources
 * for variable binding in custom templates.
 */

import type { DataSourceDescriptor } from './types';

const DATA_SOURCES: DataSourceDescriptor[] = [
  // Status endpoints
  {
    id: 'GET /api/v2/status/system',
    label: 'System Status',
    category: 'Status',
    description: 'CPU, memory, disk usage, uptime, load averages',
    endpoint: '/api/v2/status/system',
    method: 'GET',
    sampleResponse: {
      cpu_usage: 45,
      memory_usage: 68,
      disk_usage: 52,
      uptime: 864000,
      load_average: [1.2, 0.8, 0.5],
      version: '2.7.2-RELEASE',
      platform: 'pfSense',
    },
  },
  {
    id: 'GET /api/v2/status/gateways',
    label: 'Gateways',
    category: 'Status',
    description: 'Gateway monitoring status and latency',
    endpoint: '/api/v2/status/gateways',
    method: 'GET',
    sampleResponse: {
      items: [
        { name: 'WAN_GW', address: '203.0.113.1', status: 'online', delay: '2.5ms', loss: '0.0%' },
        { name: 'WAN2_GW', address: '198.51.100.1', status: 'online', delay: '12.1ms', loss: '0.0%' },
      ],
    },
  },
  {
    id: 'GET /api/v2/status/interfaces',
    label: 'Interfaces',
    category: 'Status',
    description: 'Interface status, IP addresses, and traffic stats',
    endpoint: '/api/v2/status/interfaces',
    method: 'GET',
    sampleResponse: {
      items: [
        { if: 'em0', descr: 'WAN', status: 'up', ipaddr: '203.0.113.10', subnet: 24, media: '1000baseT' },
        { if: 'em1', descr: 'LAN', status: 'up', ipaddr: '192.168.1.1', subnet: 24, media: '1000baseT' },
      ],
    },
  },
  {
    id: 'GET /api/v2/status/services',
    label: 'Services',
    category: 'Status',
    description: 'Running services and their status',
    endpoint: '/api/v2/status/services',
    method: 'GET',
    sampleResponse: {
      items: [
        { name: 'dhcpd', description: 'DHCP Server', status: 'running' },
        { name: 'unbound', description: 'DNS Resolver', status: 'running' },
        { name: 'sshd', description: 'Secure Shell', status: 'running' },
      ],
    },
  },
  {
    id: 'GET /api/v2/firewall/states/size',
    label: 'State Table Size',
    category: 'Firewall',
    description: 'Current firewall state table entries count',
    endpoint: '/api/v2/firewall/states/size',
    method: 'GET',
    sampleResponse: {
      current: 1250,
      max: 10000,
      usage_percent: 12.5,
    },
  },
  {
    id: 'GET /api/v2/firewall/rules',
    label: 'Firewall Rules',
    category: 'Firewall',
    description: 'Configured firewall rules list',
    endpoint: '/api/v2/firewall/rules',
    method: 'GET',
    sampleResponse: {
      items: [
        { id: 1, interface: 'wan', protocol: 'tcp', source: 'any', destination: 'any', port: '443', action: 'pass', enabled: true },
        { id: 2, interface: 'lan', protocol: 'any', source: 'any', destination: 'any', port: '', action: 'pass', enabled: true },
      ],
    },
  },
  {
    id: 'GET /api/v2/firewall/aliases',
    label: 'Aliases',
    category: 'Firewall',
    description: 'Network and host aliases',
    endpoint: '/api/v2/firewall/aliases',
    method: 'GET',
    sampleResponse: {
      items: [
        { name: 'RFC1918', type: 'network', address: '10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16' },
        { name: 'BogonNets', type: 'network', address: '0.0.0.0/8, 100.64.0.0/10' },
      ],
    },
  },
  {
    id: 'GET /api/v2/diagnostics/arp_table',
    label: 'ARP Table',
    category: 'Diagnostics',
    description: 'ARP table entries mapping IPs to MACs',
    endpoint: '/api/v2/diagnostics/arp_table',
    method: 'GET',
    sampleResponse: {
      items: [
        { ip: '192.168.1.10', mac: '00:1A:2B:3C:4D:5E', interface: 'em1', expires: '1180' },
        { ip: '192.168.1.20', mac: 'AA:BB:CC:DD:EE:01', interface: 'em1', expires: '1050' },
      ],
    },
  },
  {
    id: 'GET /api/v2/status/dhcp_server/leases',
    label: 'DHCP Leases',
    category: 'Services',
    description: 'Active DHCP leases with client info',
    endpoint: '/api/v2/status/dhcp_server/leases',
    method: 'GET',
    sampleResponse: {
      items: [
        { ip: '192.168.1.100', mac: 'DE:AD:BE:EF:00:01', hostname: 'workstation-1', starts: '2024-01-15 08:00:00', ends: '2024-01-15 20:00:00', online: true },
        { ip: '192.168.1.101', mac: 'DE:AD:BE:EF:00:02', hostname: 'phone-1', starts: '2024-01-15 09:30:00', ends: '2024-01-15 21:30:00', online: false },
      ],
    },
  },
  {
    id: 'GET /api/v2/users',
    label: 'Users',
    category: 'System',
    description: 'System user accounts',
    endpoint: '/api/v2/users',
    method: 'GET',
    sampleResponse: {
      items: [
        { name: 'admin', scope: 'system', groupname: ['admins'], priv: ['page-all'] },
        { name: 'viewer', scope: 'user', groupname: ['viewers'], priv: ['page-dashboard'] },
      ],
    },
  },
  {
    id: 'GET /api/v2/system/version',
    label: 'System Version',
    category: 'System',
    description: 'pfSense version and build information',
    endpoint: '/api/v2/system/version',
    method: 'GET',
    sampleResponse: {
      version: '2.7.2-RELEASE',
      platform: 'pfSense',
      build_date: '2024-11-01',
      branch: 'RELENG_2_9_0',
    },
  },
  {
    id: 'GET /api/v2/system/hostname',
    label: 'Hostname',
    category: 'System',
    description: 'System hostname and domain',
    endpoint: '/api/v2/system/hostname',
    method: 'GET',
    sampleResponse: {
      hostname: 'pfsense-demo',
      domain: 'localdomain',
    },
  },
];

/** Returns all available data sources for the designer */
export function getAvailableDataSources(): DataSourceDescriptor[] {
  return DATA_SOURCES;
}

/** Returns data sources grouped by category */
export function getDataSourcesByCategory(): Map<string, DataSourceDescriptor[]> {
  const map = new Map<string, DataSourceDescriptor[]>();
  for (const ds of DATA_SOURCES) {
    const existing = map.get(ds.category) ?? [];
    existing.push(ds);
    map.set(ds.category, existing);
  }
  return map;
}

/** Find a data source by its ID */
export function getDataSourceById(id: string): DataSourceDescriptor | undefined {
  return DATA_SOURCES.find((ds) => ds.id === id);
}

/** Extract field paths from a sample response object recursively */
export function extractFieldPaths(obj: unknown, prefix = ''): string[] {
  if (obj === null || obj === undefined) return [];
  if (typeof obj !== 'object') return prefix ? [prefix] : [];

  const paths: string[] = [];
  if (Array.isArray(obj)) {
    if (obj.length > 0) {
      const childPaths = extractFieldPaths(obj[0], `${prefix}[]`);
      paths.push(...childPaths);
    }
    return paths;
  }

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'object' && value !== null) {
      paths.push(fullPath);
      paths.push(...extractFieldPaths(value, fullPath));
    } else {
      paths.push(fullPath);
    }
  }
  return paths;
}