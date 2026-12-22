/**
 * Where a dashboard service tile links to: the page most relevant to a pfSense service.
 *
 * Every path here must be a real route in `src/router/router.tsx` (or `vpnRoutes.tsx`).
 * The Services page (`/services`) is one canvas page with DHCP / DNS / NTP / SSH / cron
 * panels and no route-backed or `?tab=` tabs, so those services link to `/services` itself.
 * The same holds for `/monitoring` (gateways, live logs, traffic, states on one canvas).
 */

export interface ServiceTarget {
  path: string;
  /** Lower-case page name for "open <label>" link text. */
  label: string;
}

export const SERVICES_TARGET: ServiceTarget = { path: '/services', label: 'services' };

const WIREGUARD: ServiceTarget = { path: '/vpn/wireguard', label: 'WireGuard' };
const OPENVPN: ServiceTarget = { path: '/vpn/openvpn', label: 'OpenVPN' };
const IPSEC: ServiceTarget = { path: '/vpn/ipsec', label: 'IPsec' };
const MONITORING: ServiceTarget = { path: '/monitoring', label: 'monitoring' };
const FIREWALL_ALIASES: ServiceTarget = { path: '/firewall/aliases', label: 'firewall aliases' };

/**
 * Matches a service name or a name with an instance suffix
 * (`openvpn`, `openvpn_server1`, `openvpn.client2`, `openvpn-1`, `openvpn 2`).
 */
function base(...names: string[]): RegExp {
  return new RegExp(`^(?:${names.join('|')})(?:[._\\-\\s:].*|\\d.*)?$`);
}

/** First match wins. Names are compared trimmed and lower-cased. */
const SERVICE_ROUTE_TABLE: ReadonlyArray<readonly [RegExp, ServiceTarget]> = [
  [base('wireguard', 'wg', 'wg-quick'), WIREGUARD],
  [base('openvpn'), OPENVPN],
  [base('ipsec', 'strongswan', 'charon'), IPSEC],
  // DNS Resolver / Forwarder, DHCP, NTP, SSH and cron live on the Services page.
  [base('unbound', 'dnsmasq', 'dns ?resolver', 'dns ?forwarder'), SERVICES_TARGET],
  [base('dhcpd', 'dhcpd6', 'kea', 'kea-dhcp4', 'kea-dhcp6', 'dhcrelay', 'dhcrelay6', 'radvd'), SERVICES_TARGET],
  [base('ntpd', 'chronyd'), SERVICES_TARGET],
  [base('sshd'), SERVICES_TARGET],
  [base('cron'), SERVICES_TARGET],
  // Gateway monitoring and the system log are panels of the Monitoring page.
  [base('dpinger', 'apinger', 'syslogd'), MONITORING],
  // filterdns resolves host names used in firewall aliases.
  [base('filterdns'), FIREWALL_ALIASES],
];

export function serviceTarget(name: string): ServiceTarget {
  const key = name.trim().toLowerCase();
  if (!key) return SERVICES_TARGET;
  for (const [pattern, target] of SERVICE_ROUTE_TABLE) {
    if (pattern.test(key)) return target;
  }
  return SERVICES_TARGET;
}

/** In-app route for a service name; unknown services go to `/services`. */
export function serviceRoute(name: string): string {
  return serviceTarget(name).path;
}
