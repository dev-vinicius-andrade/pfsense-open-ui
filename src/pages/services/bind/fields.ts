import { check, choice, lines, number, secret, text, type FieldGroup, type PackageField } from '../packages/fields';

export type Options = [string, string][];

const multi = (key: string, label: string, options: Options, extra: Partial<PackageField> = {}): PackageField =>
  ({ key, label, type: 'multi', options, ...extra });

const LOG_CATEGORIES = [
  'default', 'general', 'database', 'security', 'config', 'resolver', 'xfer-in', 'xfer-out', 'notify', 'client', 'unmatched',
  'queries', 'network', 'update', 'dispatch', 'dnssec', 'lame-servers',
];

export const settingsGroups = (interfaces: Options): FieldGroup[] => [
  {
    fields: [
      check('enable_bind', 'Enable BIND DNS Server'),
      choice('bind_ip_version', 'IP Version', [['', 'IPv4 and IPv6'], ['-4', 'IPv4 only'], ['-6', 'IPv6 only']]),
      multi('listenon', 'Listen On', interfaces),
      text('listenport', 'Listen Port', { keepWhenEmpty: true }),
      text('controlport', 'Control Port', { keepWhenEmpty: true }),
      check('bind_notify', 'Notify secondaries of zone changes'),
      check('bind_hide_version', 'Hide the BIND version'),
      text('bind_ram_limit', 'Memory Limit', { help: 'For example 256M', keepWhenEmpty: true }),
    ],
  },
  {
    title: 'Logging',
    fields: [
      check('bind_logging', 'Enable logging'),
      choice('log_severity', 'Severity', ['critical', 'error', 'warning', 'notice', 'info', 'debug 1', 'debug 3', 'debug 5', 'dynamic']),
      multi('log_options', 'Categories', LOG_CATEGORIES.map((c) => [c, c])),
    ],
  },
  {
    title: 'Response rate limiting',
    fields: [
      check('rate_enabled', 'Limit the response rate'),
      number('rate_limit', 'Responses per second', { show: (v) => v.rate_enabled === true, keepWhenEmpty: true }),
      check('log_only', 'Only log what would be limited'),
    ],
  },
  {
    title: 'Forwarding and DNSSEC',
    fields: [
      check('bind_forwarder', 'Forward queries to other servers'),
      lines('bind_forwarder_ips', 'Forwarders', { help: 'One IP address per line', required: true, show: (v) => v.bind_forwarder === true }),
      choice('bind_dnssec_validation', 'DNSSEC Validation', ['auto', 'on', 'off']),
    ],
  },
  {
    title: 'Custom configuration',
    fields: [
      text('bind_custom_options', 'Custom Options', { type: 'lines', help: 'Added to the options block' }),
      text('bind_global_settings', 'Global Settings', { type: 'lines', help: 'Added to named.conf' }),
    ],
  },
];

export const aclGroups: FieldGroup[] = [{
  fields: [
    text('name', 'Name', { required: true }),
    text('description', 'Description'),
    { key: 'entries', label: 'Networks', type: 'lines', kind: 'entries', required: true, help: 'One per line: network in CIDR form, then an optional description' },
  ],
}];

export const viewGroups = (acls: Options): FieldGroup[] => [{
  fields: [
    text('name', 'Name', { required: true }),
    text('descr', 'Description'),
    check('recursion', 'Allow recursion'),
    multi('match_clients', 'Match Clients', acls),
    multi('allow_recursion', 'Allow Recursion', acls),
    text('bind_custom_options', 'Custom Options', { type: 'lines' }),
  ],
}];

export const zoneGroups = (views: Options, acls: Options): FieldGroup[] => {
  const is = (...types: string[]) => (v: Record<string, unknown>) => types.includes(String(v.type));
  const primary = is('master');
  const soa = is('master', 'redirect');
  const served = is('master', 'slave');
  const timer = (key: string, label: string) => text(key, label, { kind: 'nullable', show: soa });
  return [
    {
      fields: [
        check('disabled', 'Disable this zone'),
        text('name', 'Zone Name', { required: true }),
        text('description', 'Description'),
        choice('type', 'Type', [['master', 'Primary (master)'], ['slave', 'Secondary (slave)'], ['forward', 'Forward'], ['redirect', 'Redirect']]),
        multi('view', 'Views', views),
        check('reversev4', 'Reverse IPv4 zone', { show: served }),
        check('reversev6', 'Reverse IPv6 zone', { show: served }),
        check('rpz', 'Response policy zone', { show: served }),
        check('dnssec', 'Sign with DNSSEC', { show: served }),
        check('backupkeys', 'Back up the DNSSEC keys in the configuration', { show: (v) => served(v) && v.dnssec === true }),
        text('slaveip', 'Primary Server', { show: is('slave') }),
        lines('forwarders', 'Forwarders', { help: 'One IP address per line', required: true, show: is('forward') }),
      ],
    },
    {
      title: 'Authority',
      fields: [
        text('nameserver', 'Name Server', { required: true, show: soa }),
        text('baseip', 'Base IP Address', { required: true, show: primary }),
        text('mail', 'Administrator Email', { required: true, show: soa, help: 'Written like a host name: admin.example.com' }),
        number('serial', 'Serial', { required: true, show: soa }),
        number('ttl', 'TTL', { show: primary }),
        timer('refresh', 'Refresh'),
        timer('retry', 'Retry'),
        timer('expire', 'Expire'),
        timer('minimum', 'Minimum'),
      ],
    },
    {
      title: 'Access',
      fields: [
        check('enable_updatepolicy', 'Use an update policy', { show: primary }),
        text('updatepolicy', 'Update Policy', { type: 'lines', show: (v) => primary(v) && v.enable_updatepolicy === true }),
        multi('allowupdate', 'Allow Update', acls, { show: (v) => primary(v) && v.enable_updatepolicy !== true }),
        multi('allowtransfer', 'Allow Transfer', acls, { show: primary }),
        multi('allowquery', 'Allow Query', acls),
        check('regdhcpstatic', 'Register DHCP static mappings'),
      ],
    },
    {
      title: 'Custom configuration',
      fields: [
        text('custom', 'Custom Options', { type: 'lines' }),
        text('customzonerecords', 'Custom Zone Records', { type: 'lines' }),
      ],
    },
  ];
};

export const recordGroups = (reverse: boolean): FieldGroup[] => [{
  fields: [
    text('name', 'Name', { required: true }),
    choice('type', 'Type', reverse ? ['PTR', 'NS'] : ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'LOC', 'PTR', 'SRV', 'TXT', 'SPF']),
    text('rdata', 'Data'),
    number('priority', 'Priority', { required: true, show: (v) => v.type === 'MX' || v.type === 'SRV' }),
  ],
}];

export const syncGroups: FieldGroup[] = [{
  fields: [
    choice('synconchanges', 'Synchronize', [['disabled', 'Disabled'], ['manual', 'To the hosts below'], ['auto', 'To the hosts of the high availability settings']]),
    choice('synctimeout', 'Timeout (seconds)', ['30', '60', '90', '120', '150', '250'], { kind: 'number' }),
    text('masterip', 'Primary Server IP', { required: true }),
  ],
}];

export const syncHostGroups: FieldGroup[] = [{
  fields: [
    check('syncdestinenable', 'Enable this host', { init: true }),
    choice('syncprotocol', 'Protocol', ['https', 'http']),
    text('ipaddress', 'Address', { required: true }),
    text('syncport', 'Port', { required: true, init: '443' }),
    text('username', 'Username', { required: true }),
    secret('password', 'Password', { required: true }),
  ],
}];
