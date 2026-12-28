import { check, choice, lines, number, secret, text, type FieldGroup, type PackageField } from '../packages/fields';

export type Options = [string, string][];

const addressFamily = choice('ip_version', 'IP Version', [['ipaddr', 'IPv4'], ['ipv6addr', 'IPv6']]);

export const clientGroups: FieldGroup[] = [{
  fields: [
    text('addr', 'IP Address', { required: true }),
    addressFamily,
    text('shortname', 'Short Name', { required: true }),
    secret('secret', 'Shared Secret', { required: true, help: 'At most 31 characters' }),
    choice('proto', 'Protocol', ['udp', 'tcp']),
    choice('nastype', 'NAS Type', ['other', 'cisco', 'cvx', 'computone', 'digitro', 'livingston', 'juniper', 'max40xx', 'mikrotik', 'mikrotik_snmp', 'dot1x', ['', 'None']]),
    check('msgauth', 'Require Message-Authenticator'),
    number('maxconn', 'Max Connections', { init: '16', keepWhenEmpty: true }),
    text('naslogin', 'NAS Login'),
    secret('naspassword', 'NAS Password'),
    text('description', 'Description'),
  ],
}];

export const interfaceGroups: FieldGroup[] = [{
  fields: [
    text('addr', 'IP Address', { required: true, init: '*', help: '* listens on every address' }),
    text('port', 'Port', { init: '1812', keepWhenEmpty: true }),
    addressFamily,
    choice('type', 'Type', [['auth', 'Authentication'], ['acct', 'Accounting'], ['proxy', 'Proxy'], ['detail', 'Detail'], ['status', 'Status'], ['coa', 'CoA']]),
    text('description', 'Description'),
  ],
}];

/** The RADIUS attributes users and MAC entries share. */
const attributeGroups: FieldGroup[] = [
  {
    title: 'Addressing',
    fields: [
      text('framed_ip_address', 'Framed IP Address'),
      text('framed_ip_netmask', 'Framed Netmask'),
      text('framed_route', 'IPv4 Gateway', { help: 'Subnet Gateway Metric' }),
      text('framed_ipv6_address', 'IPv6 Address'),
      text('framed_ipv6_route', 'IPv6 Gateway', { help: 'Prefix Gateway Metric' }),
      text('vlan_id', 'VLAN ID'),
      text('wispr_redirection_url', 'Redirection URL'),
    ],
  },
  {
    title: 'Time and traffic limits',
    fields: [
      number('simultaneous_connect', 'Simultaneous Connections'),
      text('expiration', 'Expiration Date'),
      number('session_timeout', 'Session Timeout'),
      text('login_time', 'Possible Login Times', { help: 'For example Wk0855-2305' }),
      number('amount_of_time', 'Amount of Time (minutes)'),
      choice('point_of_time', 'Time Period', ['Daily', 'Weekly', 'Monthly', 'Forever']),
      number('max_total_octets', 'Max Total Octets (MB)'),
      choice('max_total_octets_time_range', 'Traffic Period', ['daily', 'weekly', 'monthly', 'forever']),
      number('max_bandwidth_down', 'Max Bandwidth Down (Kbit/s)'),
      number('max_bandwidth_up', 'Max Bandwidth Up (Kbit/s)'),
      number('acct_interim_interval', 'Accounting Interim Interval (seconds)'),
    ],
  },
  {
    title: 'Additional RADIUS attributes',
    fields: [
      lines('top_additional_options', 'Top Options', { help: 'One per line' }),
      lines('check_items_additional_options', 'Check Items', { help: 'One per line' }),
      lines('reply_items_additional_options', 'Reply Items', { help: 'One per line' }),
    ],
  },
];

const plain = (v: Record<string, unknown>) => v.motp_enable !== true;
const otp = (v: Record<string, unknown>) => v.motp_enable === true;

export const userGroups: FieldGroup[] = [
  {
    fields: [
      text('username', 'Username', { required: true }),
      check('motp_enable', 'Use one-time passwords'),
      secret('password', 'Password', { required: true, show: plain }),
      choice('password_encryption', 'Password Encryption', ['Cleartext-Password', 'MD5-Password', 'MD5-Password-hashed', 'NT-Password-hashed'], { show: plain }),
      choice('motp_authmethod', 'Method', [['googleauth', 'Google Authenticator'], ['motp', 'Mobile-OTP']], { show: otp }),
      secret('motp_secret', 'One-time Password Secret', { required: true, show: otp }),
      secret('motp_pin', 'PIN', { required: true, show: otp, help: '4 to 8 characters' }),
      number('motp_offset', 'Time Offset', { show: otp, keepWhenEmpty: true }),
      text('description', 'Description'),
    ],
  },
  ...attributeGroups,
];

export const macGroups: FieldGroup[] = [
  { fields: [text('mac', 'MAC Address', { required: true }), text('description', 'Description')] },
  ...attributeGroups,
];

const EAP_INNER = ['md5', 'gtc', 'otp', 'tls', 'mschapv2'];

const certificate = (key: string, label: string, options: Options): PackageField =>
  ({ key, label, type: 'select', kind: 'nullable', options: [['', 'None'], ...options] });

export const eapGroups = (authorities: Options, lists: Options, certificates: Options): FieldGroup[] => [
  {
    fields: [
      choice('default_eap_type', 'Default EAP Type', ['md5', 'gtc', 'leap', 'tls', 'ttls', 'peap', 'mschapv2']),
      check('disable_weak_eap_types', 'Disable weak EAP types'),
      check('ignore_unknown_eap_types', 'Ignore unknown EAP types'),
      check('cisco_accounting_username_bug', 'Work around the Cisco accounting username bug'),
      number('timer_expire', 'Timer Expire (seconds)', { keepWhenEmpty: true }),
      number('max_sessions', 'Max Sessions', { keepWhenEmpty: true }),
      choice('tls_min_version', 'Minimum TLS Version', ['1.0', '1.1', '1.2']),
    ],
  },
  {
    title: 'Certificates and EAP-TLS',
    fields: [
      certificate('ssl_ca_cert', 'Certificate Authority', authorities),
      certificate('ssl_ca_crl', 'Revocation List', lists),
      certificate('ssl_server_cert', 'Server Certificate', certificates),
      check('tls_include_length', 'Include length'),
      number('tls_fragment_size', 'Fragment Size', { keepWhenEmpty: true }),
      check('tls_check_cert_issuer', 'Check the certificate issuer'),
      text('tls_ca_subject', 'CA Subject'),
      check('tls_check_cert_cn', 'Check the certificate common name'),
    ],
  },
  {
    title: 'Session cache and OCSP',
    fields: [
      check('cache_enable', 'Cache TLS sessions'),
      number('cache_lifetime', 'Cache Lifetime (hours)', { keepWhenEmpty: true }),
      number('cache_max_entries', 'Cache Entries', { keepWhenEmpty: true }),
      check('ocsp_enable', 'Check certificates with OCSP'),
      check('ocsp_override_cert_url', 'Override the responder in the certificate'),
      text('ocsp_url', 'OCSP Responder URL'),
    ],
  },
  {
    title: 'EAP-TTLS',
    fields: [
      choice('ttls_default_eap_type', 'TTLS Inner EAP Type', EAP_INNER),
      check('ttls_copy_request_to_tunnel', 'TTLS: copy the request to the tunnel'),
      check('ttls_use_tunneled_reply', 'TTLS: use the tunneled reply'),
      check('ttls_include_length', 'TTLS: include length'),
    ],
  },
  {
    title: 'PEAP',
    fields: [
      choice('peap_default_eap_type', 'PEAP Inner EAP Type', ['mschapv2', 'md5', 'gtc', 'otp', 'tls']),
      check('peap_copy_request_to_tunnel', 'PEAP: copy the request to the tunnel'),
      check('peap_use_tunneled_reply', 'PEAP: use the tunneled reply'),
      choice('peap_soh_enable', 'PEAP Statement of Health', ['Disable', 'Enable']),
    ],
  },
];

function ldapServer(n: 1 | 2, authorities: Options, certificates: Options): FieldGroup[] {
  const p = `server${n}_`;
  const yesNo = (key: string, label: string) => choice(p + key, label, ['Yes', 'No']);
  const count = (key: string, label: string) => number(p + key, label, { keepWhenEmpty: true });
  const on = (key: string) => (v: Record<string, unknown>) => v[p + key] === true;
  return [
    {
      title: `LDAP server ${n}`,
      fields: [
        check(`${p}enable_authorize`, `Server ${n}: use for authorization`),
        check(`${p}enable_authenticate`, `Server ${n}: use for authentication`),
        text(`${p}server`, 'Server'),
        text(`${p}server_port`, 'Port', { keepWhenEmpty: true }),
        text(`${p}identity`, 'Bind DN'),
        secret(`${p}password`, 'Bind Password'),
        text(`${p}base_dn`, 'Base DN'),
        text(`${p}filter`, 'User Filter'),
        text(`${p}base_filter`, 'Base Filter'),
        choice(`${p}msad_compatibility_enable`, 'Microsoft AD compatibility', ['Disable', 'Enable']),
        count('ldap_connections_number', 'Connections'),
        count('timeout', 'Timeout (seconds)'),
        count('time_limit', 'Search Time Limit (seconds)'),
        count('net_timeout', 'Network Timeout (seconds)'),
        count('keepalive_idle', 'Keepalive Idle (seconds)'),
        count('keepalive_probes', 'Keepalive Probes'),
        count('keepalive_interval', 'Keepalive Interval (seconds)'),
        check(`${p}misc_enable`, 'Use profiles and access attributes'),
        text(`${p}default_profile`, 'Default Profile', { show: on('misc_enable') }),
        text(`${p}profile_attribute`, 'Profile Attribute', { show: on('misc_enable') }),
        text(`${p}access_attribute`, 'Access Attribute', { show: on('misc_enable') }),
        check(`${p}group_enable`, 'Use groups'),
        text(`${p}groupname_attribute`, 'Group Name Attribute', { show: on('group_enable') }),
        text(`${p}group_membership_filter`, 'Group Membership Filter', { show: on('group_enable') }),
        text(`${p}group_membership_attribute`, 'Group Membership Attribute', { show: on('group_enable') }),
        yesNo('compare_check_items', 'Compare check items'),
        yesNo('do_xlat', 'Expand variables'),
        yesNo('access_attr_used_for_allow', 'The access attribute allows access'),
        check(`${p}enable_tls_support`, 'Use TLS'),
        check(`${p}enable_starttls`, 'Use StartTLS'),
        certificate(`${p}ssl_ca_cert`, 'Certificate Authority', authorities),
        certificate(`${p}ssl_server_cert`, 'Client Certificate', certificates),
        choice(`${p}require_cert`, 'Server certificate check', ['never', 'allow', 'try', 'demand', 'hard']),
      ],
    },
  ];
}

export const ldapGroups = (authorities: Options, certificates: Options): FieldGroup[] => [
  { fields: [choice('failover_mode', 'With two servers', [['redundant', 'Failover'], ['load-balance', 'Load balance']])] },
  ...ldapServer(1, authorities, certificates),
  ...ldapServer(2, authorities, certificates),
];
