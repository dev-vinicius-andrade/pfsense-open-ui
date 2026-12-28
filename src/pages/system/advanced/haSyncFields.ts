import { always, inSection, pick, secret, sw, text, whenOn, type Field, type Option } from './fields';

const SYNCED: [name: string, label: string][] = [
  ['adminsync', 'Administration user'], ['synchronizeusers', 'Users and groups'], ['synchronizeauthservers', 'Authentication servers'],
  ['synchronizecerts', 'Certificates'], ['synchronizerules', 'Firewall rules'], ['synchronizeschedules', 'Schedules'],
  ['synchronizealiases', 'Aliases'], ['synchronizenat', 'NAT'], ['synchronizeipsec', 'IPsec'], ['synchronizeopenvpn', 'OpenVPN'],
  ['synchronizedhcpd', 'DHCP server'], ['synchronizedhcpdv6', 'DHCPv6 server'], ['synchronizekea6', 'Kea DHCPv6'],
  ['synchronizedhcrelay', 'DHCP relay'], ['synchronizedhcrelay6', 'DHCPv6 relay'], ['synchronizewol', 'Wake-on-LAN'],
  ['synchronizestaticroutes', 'Static routes'], ['synchronizevirtualip', 'Virtual IPs'],
  ['synchronizetrafficshaper', 'Traffic shaper'], ['synchronizetrafficshaperlimiter', 'Limiters'],
  ['synchronizednsforwarder', 'DNS forwarder and resolver'], ['synchronizecaptiveportal', 'Captive portal'],
];

const overwrites = whenOn(
  'These settings of the other firewall are overwritten with the ones of this one, so its users and rules may stop letting you in.',
);

export const haSyncFields = (interfaces: Option[]): Field[] => [
  ...inSection('State synchronization (pfsync)', [
    sw('pfsyncenabled', 'Synchronize states'),
    pick('pfsyncinterface', 'Synchronize interface', [['lo0', 'Loopback'], ...interfaces], {
      risk: always('pfsync sends the state table unencrypted: use an interface that only the two firewalls share.'),
    }),
    text('pfhostid', 'Filter host ID', { help: 'Up to 8 hexadecimal characters; blank to generate one.' }),
    text('pfsyncpeerip', 'pfsync peer IP', { help: 'Blank to use multicast.' }),
  ]),
  ...inSection('Configuration synchronization (XMLRPC)', [
    text('synchronizetoip', 'Synchronize the configuration to IP', { help: 'Set this on the primary only.' }),
    text('username', 'Remote user name'),
    secret('password', 'Remote password', { help: 'Leave blank to keep the stored one.' }),
  ]),
  ...inSection('What to synchronize', SYNCED.map(([name, label]) => sw(name, label, { risk: overwrites }))),
];
