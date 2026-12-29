import type { PortalState, PortalZone } from '@/api/modules/captivePortal';
import type { FormValues } from '@/api/modules/openui';
import type { Field } from '@/components/shared/SpecForm';

type Options = [string, string][];

const check = (key: string, label: string, show?: Field['show']): Field => ({ key, label, type: 'check', show });
const text = (key: string, label: string, help?: string, show?: Field['show']): Field => ({ key, label, help, show });
const pick = (key: string, label: string, options: Options, help?: string, show?: Field['show']): Field =>
  ({ key, label, type: 'select', options, help, show });

const enabled = (v: FormValues) => v.enable === true;
const backend = (v: FormValues) => v.auth_method === 'authserver' || v.auth_method === 'radmac';
const radmac = (v: FormValues) => v.auth_method === 'radmac';

export interface Group { title: string; fields: Field[] }

/** Services > Captive Portal > Configuration, grouped like the stock page. */
export function settingsGroups(state: PortalState, zone: PortalZone): Group[] {
  const servers: Options = state.auth_servers.map((s) => [s.value, `${s.label} (${s.type})`]);
  return [
    {
      title: 'Captive Portal Configuration',
      fields: [
        check('enable', 'Enable Captive Portal'),
        text('descr', 'Description'),
        { key: 'cinterface', label: 'Interfaces', type: 'multi', options: state.interfaces.map((i) => [i.value, i.label]) },
        text('maxprocperip', 'Maximum concurrent connections per client', 'To the portal web server, 0 to 100.'),
        text('idletimeout', 'Idle timeout (minutes)', 'Blank for none.'),
        text('timeout', 'Hard timeout (minutes)', 'Blank for none. Keep it below the DHCP lease time of these interfaces.'),
        text('trafficquota', 'Traffic quota (megabytes)', 'Download and upload together. Blank for none.'),
        text('freelogins_count', 'Pass-through credits per MAC address', 'Free logins without authentication.'),
        text('freelogins_resettimeout', 'Waiting period to restore pass-through credits (hours)'),
        check('freelogins_updatetimeouts', 'Reset the waiting period on attempted access'),
        check('logoutwin_enable', 'Logout popup window'),
        text('preauthurl', 'Pre-authentication redirect URL'),
        text('redirurl', 'After authentication redirect URL'),
        text('blockedmacsurl', 'Blocked MAC address redirect URL'),
        check('preservedb', 'Preserve connected users across reboot'),
        pick('noconcurrentlogins', 'Concurrent user logins', [['multiple', 'Multiple'], ['disabled', 'Disabled'], ['last', 'Last login'], ['first', 'First login']]),
        check('nomacfilter', 'Disable MAC filtering'),
        check('passthrumacadd', 'Add a pass-through MAC entry after each login'),
        check('peruserbw', 'Per-user bandwidth restriction'),
        text('bwdefaultdn', 'Default download (Kbit/s)', 'Blank for no limit.', (v) => v.peruserbw === true),
        text('bwdefaultup', 'Default upload (Kbit/s)', 'Blank for no limit.', (v) => v.peruserbw === true),
      ],
    },
    {
      title: 'Login page',
      fields: [
        check('customhtml', 'Use a custom login page (upload it below)'),
        check('customlogo', 'Display the uploaded logo', (v) => v.customhtml !== true),
        check('custombg', 'Display the uploaded background image', (v) => v.customhtml !== true),
        { key: 'termsconditions', label: 'Terms and conditions', type: 'lines', help: 'HTML tags are removed.', show: (v) => v.customhtml !== true },
      ],
    },
    {
      title: 'Authentication',
      fields: [
        pick('auth_method', 'Authentication method', [['authserver', 'Use an authentication backend'], ['none', "None, don't authenticate users"], ['radmac', 'RADIUS MAC authentication']], 'Required to enable the zone.'),
        { key: 'auth_server', label: 'Authentication server', type: 'multi', options: servers, show: backend },
        { key: 'auth_server2', label: 'Secondary authentication server', type: 'multi', options: servers, show: (v) => v.auth_method === 'authserver' },
        text('radiusnasid', 'NAS identifier', `Blank for CaptivePortal-${zone.name}.`),
        check('reauthenticate', 'Reauthenticate connected users every minute', backend),
        check('localauth_priv', 'Only users with the "Captive portal login" privilege', (v) => v.auth_method === 'authserver'),
        { key: 'radmac_secret', label: 'RADIUS MAC secret', type: 'password', help: zone.has_radmac_secret ? 'Set. Leave empty to keep it.' : 'Not set', show: radmac },
        check('clear_radmac_secret', 'Remove the stored RADIUS MAC secret', (v) => radmac(v) && zone.has_radmac_secret),
        check('radmac_fallback', 'Show the login page if RADIUS MAC authentication fails', radmac),
        check('radiussession_timeout', 'Use RADIUS Session-Timeout attributes', backend),
        check('radiustraffic_quota', 'Use the RADIUS pfSense-Max-Total-Octets attribute', backend),
        check('radiusperuserbw', 'Use RADIUS bandwidth attributes', backend),
        pick('radmac_format', 'MAC address format', [['', 'Default'], ['singledash', 'Single dash'], ['ietf', 'IETF'], ['cisco', 'Cisco'], ['unformatted', 'Unformatted']], undefined, backend),
      ],
    },
    {
      title: 'Accounting',
      fields: [
        check('radacct_enable', 'Send RADIUS accounting packets'),
        pick('radacct_server', 'Accounting server', state.accounting_servers.map((s) => [s, s]), 'Add RADIUS servers in the User Manager.', (v) => v.radacct_enable === true),
        pick('reauthenticateacct', 'Accounting updates', [['none', 'No updates'], ['stopstart', 'Stop/Start'], ['stopstartfreeradius', 'Stop/Start (FreeRADIUS)'], ['interimupdate', 'Interim']], undefined, (v) => v.radacct_enable === true),
        check('reverseacct', 'Invert Acct-Input-Octets and Acct-Output-Octets'),
        check('includeidletime', 'Include idle time when disconnecting after the idle timeout'),
      ],
    },
    {
      title: 'HTTPS options',
      fields: [
        check('httpslogin', 'Enable HTTPS login', enabled),
        text('httpsname', 'HTTPS server name', 'Must match the certificate and resolve for the clients.', (v) => v.httpslogin === true),
        pick('certref', 'Certificate', state.certificates.map((c) => [c.value, c.label]), undefined, (v) => v.httpslogin === true),
        check('nohttpsforwards', 'Disable HTTPS forwards'),
      ],
    },
  ];
}

const bandwidth: Field[] = [
  text('bw_up', 'Upload limit (Kbit/s)', 'Blank for no limit.'),
  text('bw_down', 'Download limit (Kbit/s)', 'Blank for no limit.'),
];
const direction = pick('dir', 'Direction', [['both', 'Both'], ['from', 'From'], ['to', 'To']]);
const description = text('descr', 'Description');

export const MAC_FIELDS: Field[] = [
  pick('mac_action', 'Action', [['pass', 'Pass'], ['block', 'Block']]),
  { key: 'mac', label: 'MAC address', required: true, help: 'Optionally with a mask, e.g. 00:11:22:00:00:00/24.' },
  text('username', 'User name'),
  description,
  ...bandwidth,
];

export const IP_FIELDS: Field[] = [
  direction,
  { key: 'ip', label: 'IP address', required: true },
  pick('sn', 'Subnet mask', Array.from({ length: 32 }, (_, i): [string, string] => [String(32 - i), `/${32 - i}`])),
  description,
  ...bandwidth,
];

export const HOSTNAME_FIELDS: Field[] = [direction, { key: 'hostname', label: 'Host name', required: true }, description, ...bandwidth];

export const ROLL_FIELDS: Field[] = [
  { key: 'number', label: 'Roll #', required: true },
  { key: 'minutes', label: 'Minutes per ticket', required: true },
  { key: 'count', label: 'Count', required: true, help: 'Changing the count marks every voucher of the roll unused.' },
  description,
];

export function voucherFields(zone: PortalZone): Field[] {
  const on = (v: FormValues) => v.enable === true;
  return [
    check('enable', 'Enable vouchers'),
    { key: 'publickey', label: 'Voucher public key', type: 'lines', help: 'RSA, 64 bits or smaller, PEM. Generated when left empty.', show: on },
    { key: 'privatekey', label: 'Voucher private key', type: 'lines', help: zone.vouchers.has_privatekey ? 'Set. Leave empty to keep it.' : 'Not set', show: on },
    check('generate_keys', 'Generate new keys (vouchers printed with the old keys stop working)', on),
    check('clear_privatekey', 'Remove the stored private key', (v) => on(v) && zone.vouchers.has_privatekey),
    text('charset', 'Character set', 'Avoid characters that are easy to confuse.', on),
    text('rollbits', '# of roll bits', '1 to 31. Roll, ticket and checksum bits together must be one bit less than the key.', on),
    text('ticketbits', '# of ticket bits', '1 to 16.', on),
    text('checksumbits', '# of checksum bits', '0 to 31.', on),
    text('magic', 'Magic number', 'Generated when left empty.', on),
    text('msgnoaccess', 'Invalid voucher message', undefined, on),
    text('msgexpired', 'Expired voucher message', undefined, on),
  ];
}

export function haFields(zone: PortalZone): Field[] {
  const on = (v: FormValues) => v.enablebackwardsync === true;
  return [
    check('enablebackwardsync', 'Copy users, vouchers and MACs back from the primary node'),
    text('backwardsyncip', 'Primary node IP', undefined, on),
    text('backwardsyncuser', 'Primary node user name', undefined, on),
    { key: 'backwardsyncpassword', label: 'Primary node password', type: 'password', help: zone.ha.has_password ? 'Set. Leave empty to keep it.' : 'Not set', show: on },
  ];
}
