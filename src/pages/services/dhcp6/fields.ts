/** The fields of the stock DHCPv6 and Router Advertisement pages. */
import type { Dhcp6State, Dhcp6Values } from '@/api/modules/dhcp6';

export interface Field {
  key: string;
  label: string;
  type?: 'text' | 'bool' | 'select' | 'list' | 'multi' | 'multiline' | 'secret' | 'section';
  options?: [value: string, label: string][];
  help?: string;
  placeholder?: string;
  disabled?: boolean;
  show?: (values: Dhcp6Values) => boolean;
}

const section = (key: string, label: string): Field => ({ key: `section-${key}`, label, type: 'section' });

const POLICY: [string, string][] = [['default', 'Track server'], ['enable', 'Enable'], ['disable', 'Disable']];

/** The primary pool and server options of an interface (`pool` = false), or an additional pool. */
export function scopeFields(state: Dhcp6State, pool: boolean, keySet: boolean): Field[] {
  const kea = state.backend === 'kea';
  const isc = !kea;
  const fields: (Field | false)[] = [
    section('general', 'General Settings'),
    !pool && { key: 'enable', label: 'Enable DHCPv6 server on this interface', type: 'bool', disabled: state.relay_blocks_server, help: state.relay_blocks_server ? 'DHCPv6 Relay is enabled. Disable it first.' : undefined },
    {
      key: 'denyunknown', label: 'Deny Unknown Clients', type: 'select',
      options: [['', 'Allow all clients'], ['enabled', 'Allow known clients from any interface'], ['class', 'Allow known clients from only this interface']],
    },
    !pool && kea && { key: 'dnsregpolicy', label: 'DNS Registration', type: 'select', options: POLICY },
    !pool && kea && { key: 'earlydnsregpolicy', label: 'Early DNS Registration', type: 'select', options: POLICY },
    pool && { key: 'descr', label: 'Description' },
    section('pool', pool ? 'Additional Address Pool' : 'Primary Address Pool'),
    { key: 'range_from', label: 'Address Pool Range From' },
    { key: 'range_to', label: 'Address Pool Range To' },
    !pool && section('pd', 'Prefix Delegation Pool'),
    !pool && isc && { key: 'prefixrange_from', label: 'Prefix Delegation Range From' },
    !pool && isc && { key: 'prefixrange_to', label: 'Prefix Delegation Range To' },
    !pool && isc && {
      key: 'prefixrange_length', label: 'Prefix Delegation Size', type: 'select',
      options: ['', '48', '52', '56', '59', '60', '61', '62', '63', '64'].map((n) => [n, n || 'None']),
    },
    !pool && kea && { key: 'pdprefix', label: 'Delegated Prefix' },
    !pool && kea && { key: 'pdprefixlen', label: 'Delegated Prefix Length', help: '48 to 64' },
    !pool && kea && { key: 'pddellen', label: 'Delegated Length', help: 'Length of the prefixes given to clients, up to 128' },
    section('server', 'Server Options'),
    !pool && { key: 'dhcp6c_dns', label: 'Provide DNS servers to DHCPv6 clients', type: 'bool' },
    { key: 'dnsserver', label: 'DNS Servers', type: 'list', help: 'Up to 4 IPv6 addresses. Blank uses this firewall or the general DNS servers.' },
    section('other', 'Other DHCPv6 Options'),
    { key: 'domain', label: 'Domain Name', placeholder: state.domain },
    { key: 'domainsearchlist', label: 'Domain Search List', placeholder: 'example.com;sub.example.com', help: 'Separated with semicolons' },
    (isc || !pool) && { key: 'defaultleasetime', label: 'Default Lease Time', placeholder: '7200', help: 'Seconds' },
    (isc || !pool) && { key: 'maxleasetime', label: 'Maximum Lease Time', placeholder: '86400', help: 'Seconds' },
    !pool && isc && { key: 'dhcpv6leaseinlocaltime', label: 'Show lease times in local time instead of UTC', type: 'bool' },
    { key: 'ntpserver', label: 'NTP Servers', type: 'list', help: 'Up to 4 IPv6 addresses' },
    isc && { key: 'ldap', label: 'LDAP Server URI', placeholder: 'ldap://ldap.example.com/dc=example,dc=com' },
    isc && section('ddns', 'Dynamic DNS'),
    isc && { key: 'ddnsupdate', label: 'Register DHCP client names in DNS', type: 'bool' },
    isc && { key: 'ddnsforcehostname', label: 'Force the DDNS hostname of static mappings', type: 'bool' },
    isc && { key: 'ddnsdomain', label: 'DDNS Domain' },
    isc && { key: 'ddnsdomainprimary', label: 'Primary DDNS address' },
    isc && { key: 'ddnsdomainsecondary', label: 'Secondary DDNS address' },
    isc && { key: 'ddnsdomainkeyname', label: 'DDNS Domain Key name' },
    isc && {
      key: 'ddnsdomainkeyalgorithm', label: 'Key algorithm', type: 'select',
      options: [['', 'Default (HMAC-MD5)'], ...['md5', 'sha1', 'sha224', 'sha256', 'sha384', 'sha512'].map((a): [string, string] => [`hmac-${a}`, `HMAC-${a.toUpperCase()}`])],
    },
    isc && { key: 'ddnsdomainkey', label: 'DDNS Domain Key secret', type: 'secret', help: keySet ? 'A secret is stored. Leave blank to keep it.' : 'Base64 encoded' },
    isc && { key: 'ddnsclientupdates', label: 'DDNS Client Updates', type: 'select', options: [['', 'Default (Allow)'], ['allow', 'Allow'], ['deny', 'Deny'], ['ignore', 'Ignore']] },
    isc && { key: 'ddnsreverse', label: 'Add reverse dynamic DNS entries', type: 'bool' },
    section('netboot', 'Network Booting'),
    { key: 'netboot', label: 'Enable Network Booting', type: 'bool' },
    { key: 'bootfile_url', label: 'Bootfile URL' },
    { key: 'tftp', label: 'TFTP Server' },
    kea && section('custom', 'Custom Configuration'),
    kea && { key: 'custom_kea_config', label: 'JSON Configuration', type: 'multiline' },
  ];
  return fields.filter((f): f is Field => f !== false);
}

export function mappingFields(state: Dhcp6State, netboot: boolean): Field[] {
  const kea = state.backend === 'kea';
  const fields: (Field | false)[] = [
    { key: 'duid', label: 'DHCP Unique Identifier (DUID)', placeholder: 'xx:xx:xx:xx:xx:xx:xx:xx:xx:xx:xx:xx:xx:xx' },
    { key: 'ipaddrv6', label: 'IPv6 Address', help: 'Outside the pool. Blank assigns one from the pool.' },
    kea && { key: 'pdprefix', label: 'Delegated Prefix', help: 'Address/length. Blank assigns one from the pool.' },
    { key: 'hostname', label: 'Hostname', help: 'Without the domain part' },
    { key: 'descr', label: 'Description' },
    { key: 'earlydnsregpolicy', label: 'Early DNS Registration', type: 'select', options: [['default', 'Track subnet'], ['enable', 'Enable'], ['disable', 'Disable']] },
    !kea && netboot && { key: 'filename', label: 'Netboot filename' },
    !kea && netboot && { key: 'rootpath', label: 'Root path' },
    kea && { key: 'custom_kea_config', label: 'JSON Configuration', type: 'multiline' },
  ];
  return fields.filter((f): f is Field => f !== false);
}

export const RA_MODES: [string, string][] = [
  ['disabled', 'Disabled'],
  ['router', 'Router Only - RA flags [none], prefix flags [router]'],
  ['unmanaged', 'Unmanaged - RA flags [none], prefix flags [onlink, auto, router]'],
  ['managed', 'Managed - RA flags [managed, other stateful], prefix flags [onlink, router]'],
  ['assist', 'Assisted - RA flags [managed, other stateful], prefix flags [onlink, auto, router]'],
  ['stateless_dhcp', 'Stateless DHCP - RA flags [other stateful], prefix flags [onlink, auto, router]'],
];

export function raFields(nat64Override: boolean, raInterfaces: [string, string][]): Field[] {
  const fields: (Field | false)[] = [
    { key: 'ramode', label: 'Router Mode', type: 'select', options: RA_MODES },
    { key: 'rapriority', label: 'Router Priority', type: 'select', options: [['low', 'Low'], ['medium', 'Normal'], ['high', 'High']] },
    raInterfaces.length > 0 && { key: 'rainterface', label: 'RA Interface', type: 'select', options: [['interface', 'Interface address'], ...raInterfaces] },
    { key: 'ravalidlifetime', label: 'Valid Lifetime', placeholder: '86400', help: 'Seconds' },
    { key: 'rapreferredlifetime', label: 'Preferred Lifetime', placeholder: '14400', help: 'Seconds' },
    { key: 'raminrtradvinterval', label: 'Minimum RA Interval', placeholder: '200', help: 'Seconds' },
    { key: 'ramaxrtradvinterval', label: 'Maximum RA Interval', placeholder: '600', help: 'Seconds' },
    { key: 'raadvdefaultlifetime', label: 'Router Lifetime', help: 'Seconds. Default: 3 x maximum RA interval.' },
    { key: 'pref64_enable', label: 'Advertise a NAT64 prefix (PREF64)', type: 'bool' },
    { key: 'pref64_lifetime', label: 'NAT64 Prefix Lifetime', help: 'Seconds, 1 to 65528' },
    nat64Override && { key: 'pref64_prefix', label: 'NAT64 Prefix', placeholder: '64:ff9b::/96' },
    { key: 'subnets', label: 'RA Subnets', type: 'list', help: 'Additional subnets or aliases, such as 2001:db8::/64' },
    section('dns', 'DNS Configuration'),
    { key: 'radvd_dns', label: 'Provide DNS configuration with RA', type: 'bool' },
    { key: 'rasamednsasdhcp6', label: 'Use the same settings as the DHCPv6 server', type: 'bool' },
    { key: 'radnsserver', label: 'DNS Servers', type: 'list', help: 'Up to 4 IPv6 addresses', show: (v) => v.rasamednsasdhcp6 !== true },
    { key: 'radomainsearchlist', label: 'Domain Search List', help: 'Separated with semicolons', show: (v) => v.rasamednsasdhcp6 !== true },
  ];
  return fields.filter((f): f is Field => f !== false);
}

const LOG_LEVELS: [string, string][] = [['default', 'Default'], ['DEBUG', 'Debug'], ['INFO', 'Info'], ['WARN', 'Warn'], ['ERROR', 'Error'], ['FATAL', 'Fatal']];

/** The Settings tab of the Kea backend. */
export function keaFields(state: Dhcp6State): Field[] {
  const certs = (list: Dhcp6State['server_certs']): [string, string][] => [['', 'None'], ...list.map((c): [string, string] => [c.id, c.label])];
  const ha = (v: Dhcp6Values) => v.ha_enable === true;
  const tls = (v: Dhcp6Values) => ha(v) && v.ha_tls === true;
  return [
    { key: 'loglevel', label: 'Log Level (service)', type: 'select', options: LOG_LEVELS },
    { key: 'loglevel_leases', label: 'Log Level (leases)', type: 'select', options: LOG_LEVELS },
    { key: 'dnsreg', label: 'Enable DNS registration', type: 'bool' },
    { key: 'earlydnsreg', label: 'Enable early DNS registration', type: 'bool' },
    section('ha', 'High Availability'),
    { key: 'ha_enable', label: 'Enable high availability', type: 'bool' },
    { key: 'ha_role', label: 'Node Role', type: 'select', options: [['primary', 'Primary'], ['standby', 'Standby']], show: ha },
    { key: 'ha_localname', label: 'Local Name', show: ha },
    { key: 'ha_localip', label: 'Local Address', show: ha },
    { key: 'ha_localport', label: 'Local Port', placeholder: '8766', show: ha },
    { key: 'ha_remotename', label: 'Remote Name', show: ha },
    { key: 'ha_remoteip', label: 'Remote Address', show: ha },
    { key: 'ha_remoteport', label: 'Remote Port', placeholder: '8766', show: ha },
    { key: 'ha_heartbeatdelay', label: 'Heartbeat Delay', placeholder: '10000', show: ha },
    { key: 'ha_maxresponsedelay', label: 'Max Response Delay', placeholder: '60000', show: ha },
    { key: 'ha_maxackdelay', label: 'Max Ack Delay', placeholder: '60000', show: ha },
    { key: 'ha_maxunackedclients', label: 'Max Unacked Clients', placeholder: '0', show: ha },
    { key: 'ha_maxrejectedleaseupdates', label: 'Max Rejected Updates', placeholder: '10', show: ha },
    { key: 'ha_tls', label: 'Enable TLS transport', type: 'bool', show: ha },
    { key: 'ha_scertref', label: 'Server Certificate', type: 'select', options: certs(state.server_certs), show: tls },
    { key: 'ha_mutualtls', label: 'Enable mutual TLS', type: 'bool', show: tls },
    { key: 'ha_ccertref', label: 'Client Certificate', type: 'select', options: certs(state.client_certs), show: (v) => tls(v) && v.ha_mutualtls === true },
    section('custom', 'Custom Configuration'),
    { key: 'custom_kea_config', label: 'JSON Configuration', type: 'multiline' },
  ];
}
