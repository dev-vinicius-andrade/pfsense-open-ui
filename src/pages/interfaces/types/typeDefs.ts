import type { InterfaceTypePath, Option, TypeRow, TypeState } from '@/api/modules/interfaceTypes';

export type Values = Record<string, string | boolean | string[]>;

export interface Field {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'password' | 'select' | 'multiselect' | 'boolean';
  options?: Option[];
  help?: string;
  /** A heading above this field. */
  section?: string;
}

export interface Column {
  key: string;
  header: string;
  /** The panel setting that shows or hides it. */
  setting?: string;
  text: (row: TypeRow, state: TypeState) => string;
}

export interface TypeDef {
  path: InterfaceTypePath;
  /** "PPP link", used in buttons and dialog titles. */
  noun: string;
  empty: string;
  /** What can go wrong with a change, shown above the list and in the dialog. */
  warning: string;
  columns: Column[];
  /** Entries follow the assigned interfaces: none is added or deleted here. */
  editOnly?: boolean;
  values: (row: TypeRow | null, state: TypeState) => Values;
  fields: (values: Values, state: TypeState, row: TypeRow | null) => Field[];
  item: (values: Values) => Record<string, unknown>;
  problems: (values: Values, row: TypeRow | null) => Record<string, string>;
}

const str = (value: unknown) => (typeof value === 'string' ? value : '');
const opts = (value: unknown) => (Array.isArray(value) ? (value as Option[]) : []);
const choices = (...pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));
const labelOf = (list: Option[], value: string) => list.find((o) => o.value === value)?.label ?? value;

/** Keeps a stored value that the firewall no longer offers choosable, so that saving does not change it silently. */
const withCurrent = (list: Option[], value: string) =>
  value && !list.some((o) => o.value === value) ? [...list, { value, label: value }] : list;

const pick = (row: TypeRow | null, defaults: Values): Values =>
  Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => [key, (row?.[key] as Values[string] | undefined) ?? fallback]),
  );

const required = (values: Values, keys: string[], problems: Record<string, string> = {}) => {
  for (const key of keys) {
    const value = values[key];
    if (Array.isArray(value) ? value.length === 0 : !String(value ?? '').trim()) problems[key] = 'Required';
  }
  return problems;
};

const isIp = (value: string) =>
  /^(\d{1,3}\.){3}\d{1,3}$/.test(value)
    ? value.split('.').every((part) => Number(part) <= 255)
    : value.includes(':') && /^[0-9a-f:.]+$/i.test(value);

// ---------------------------------------------------------------- PPPs

const PPP_TYPES = choices(['pppoe', 'PPPoE'], ['ppp', 'PPP'], ['pptp', 'PPTP'], ['l2tp', 'L2TP']);

export const LINK_FIELDS = ['localip', 'subnet', 'gateway', 'bandwidth', 'mtu', 'mru', 'mrru'] as const;
type Link = { port: string } & Record<(typeof LINK_FIELDS)[number], string>;

export const linkKey = (port: string, field: string) => `link:${port}:${field}`;

const pppDefaults: Values = {
  type: 'pppoe', ports: [], descr: '', username: '', password: '', secret: '', clear_secret: false, phone: '',
  apn: '', apnum: '', simpin: '', clear_simpin: false, pin_wait: '', initstr: '', connect_timeout: '',
  service_name: '', null_service: false, reset_type: '', reset_hour: '', reset_minute: '', reset_date: '',
  reset_preset: 'daily', ondemand: false, idletimeout: '', uptime: false, vjcomp: false, tcpmssfix: false,
  shortseq: false, acfcomp: false, protocomp: false, multilink: false, mtu_override: false,
};

const isTunnel = (values: Values) => values.type === 'pptp' || values.type === 'l2tp';

export const PPP_DEF: TypeDef = {
  path: 'interfaces/ppps',
  noun: 'PPP link',
  empty: 'No PPP links configured.',
  warning:
    'Saving reconnects a link that is assigned as an interface. If that is the WAN you manage the firewall through, you can lose access.',
  columns: [
    { key: 'iface', header: 'Interface', text: (r) => str(r.iface) },
    { key: 'type', header: 'Type', setting: 'showDetails', text: (r) => labelOf(PPP_TYPES, str(r.type)) },
    { key: 'ports', header: 'Link Interface(s)', setting: 'showDetails', text: (r) => ((r.ports as string[]) ?? []).join(', ') },
    { key: 'descr', header: 'Description', setting: 'showDescription', text: (r) => str(r.descr) },
  ],
  values: (row) => {
    const values = pick(row, pppDefaults);
    values.password = values.secret = values.simpin = '';
    values.clear_secret = values.clear_simpin = false;
    if (!values.reset_preset) values.reset_preset = 'daily';
    for (const link of (row?.links as Link[] | undefined) ?? []) {
      for (const field of LINK_FIELDS) values[linkKey(link.port, field)] = link[field];
    }
    return values;
  },
  fields: (values, state, row) => {
    const type = str(values.type);
    const ports = (values.ports as string[]) ?? [];
    const linkPorts = opts(type === 'ppp' ? state.serial_ports : state.net_ports);
    const stored = (name: string) => (row?.[name] ? 'Leave empty to keep the stored one' : undefined);
    const flag = (key: string, label: string, help?: string, section?: string): Field => ({
      key, label, help, section, type: 'boolean',
    });
    const fields: (Field | false)[] = [
      { key: 'type', label: 'Link Type', type: 'select', options: PPP_TYPES },
      {
        key: 'ports', label: 'Link Interface(s)', type: 'multiselect',
        options: ports.reduce(withCurrent, linkPorts),
        help: type === 'ppp' || state.if_pppoe ? 'One interface' : 'Two or more make a multilink (MLPPP) connection',
      },
      { key: 'descr', label: 'Description' },
      { key: 'username', label: 'Username' },
      { key: 'password', label: 'Password', type: 'password', help: stored('has_password') },
      type === 'l2tp' && { key: 'secret', label: 'Shared Secret', type: 'password', help: stored('has_secret') },
      type === 'l2tp' && !!row?.has_secret && flag('clear_secret', 'Remove the stored shared secret'),
      type === 'ppp' && { key: 'phone', label: 'Phone Number', help: 'Typically *99# for GSM and #777 for CDMA' },
      type === 'ppp' && { key: 'apn', label: 'Access Point Name (APN)' },
      type === 'ppp' && { key: 'apnum', label: 'APN Number', type: 'number' },
      type === 'ppp' && { key: 'simpin', label: 'SIM PIN', type: 'password', help: stored('has_simpin') },
      type === 'ppp' && !!row?.has_simpin && flag('clear_simpin', 'Remove the stored SIM PIN'),
      type === 'ppp' && { key: 'pin_wait', label: 'SIM PIN Wait (seconds)', type: 'number' },
      type === 'ppp' && { key: 'initstr', label: 'Init String', help: 'Without the leading "AT"' },
      type === 'ppp' && { key: 'connect_timeout', label: 'Connection Timeout (seconds)', type: 'number' },
      type === 'pppoe' && { key: 'service_name', label: 'Service Name', help: 'Usually left empty' },
      type === 'pppoe' && flag('null_service', 'Configure NULL service name'),
      type === 'pppoe' && {
        key: 'reset_type', label: 'Periodic Reset', type: 'select',
        options: choices(['', 'Disabled'], ['custom', 'Custom'], ['preset', 'Pre-set']),
      },
      type === 'pppoe' && values.reset_type === 'custom' && { key: 'reset_hour', label: 'Reset Hour', help: '0-23, empty for every hour' },
      type === 'pppoe' && values.reset_type === 'custom' && { key: 'reset_minute', label: 'Reset Minute', help: '0-59, empty for every minute' },
      type === 'pppoe' && values.reset_type === 'custom' && { key: 'reset_date', label: 'Reset Date', help: 'mm/dd/yyyy, empty for every day' },
      type === 'pppoe' && values.reset_type === 'preset' && {
        key: 'reset_preset', label: 'Reset Frequency', type: 'select',
        options: choices(['monthly', 'Monthly'], ['weekly', 'Weekly'], ['daily', 'Daily'], ['hourly', 'Hourly']),
      },
      ...ports.flatMap((port): Field[] => [
        ...(isTunnel(values)
          ? [
              { key: linkKey(port, 'localip'), label: `Local IP (${port})`, section: `Link ${port}` },
              { key: linkKey(port, 'subnet'), label: `Subnet Bits (${port})`, type: 'number' as const },
              { key: linkKey(port, 'gateway'), label: `Remote IP or Host Name (${port})` },
            ]
          : []),
        { key: linkKey(port, 'bandwidth'), label: `Bandwidth (${port})`, type: 'number', section: isTunnel(values) ? undefined : `Link ${port}`, help: 'Only for multilink' },
        { key: linkKey(port, 'mtu'), label: `MTU (${port})`, type: 'number', help: 'Default 1492' },
        { key: linkKey(port, 'mru'), label: `MRU (${port})`, type: 'number' },
        { key: linkKey(port, 'mrru'), label: `MRRU (${port})`, type: 'number', help: 'Only for multilink' },
      ]),
      flag('ondemand', 'Dial on demand', 'Connects only when there is outgoing traffic', 'Advanced'),
      { key: 'idletimeout', label: 'Idle Timeout (seconds)', type: 'number' },
      flag('uptime', 'Log connection uptime'),
      flag('vjcomp', 'Disable vjcomp (TCP header compression)'),
      flag('tcpmssfix', 'Disable tcpmssfix'),
      flag('shortseq', 'Disable shortseq'),
      flag('acfcomp', 'Disable address and control field compression'),
      flag('protocomp', 'Disable protocol compression'),
      flag('multilink', 'Multilink extensions over a single link'),
      flag('mtu_override', 'Force the MTU', 'Overrides LCP negotiation and can break connectivity'),
    ];
    return fields.filter((f): f is Field => Boolean(f));
  },
  item: (values) => {
    const item: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(values)) if (!key.startsWith('link:')) item[key] = value;
    item.links = (values.ports as string[]).map((port) => ({
      port,
      ...Object.fromEntries(LINK_FIELDS.map((field) => [field, str(values[linkKey(port, field)])])),
    }));
    return item;
  },
  problems: (values, row) => {
    const type = str(values.type);
    const ports = values.ports as string[];
    const problems = required(values, ['ports']);
    if (type === 'ppp') {
      required(values, ['phone'], problems);
      if (ports.length > 1) problems.ports = 'PPP takes one interface';
    } else {
      required(values, row?.has_password ? ['username'] : ['username', 'password'], problems);
    }
    if (values.ondemand && !Number(values.idletimeout)) problems.idletimeout = 'Dial on demand needs a timeout';
    if (isTunnel(values)) {
      for (const port of ports) required(values, ['localip', 'subnet', 'gateway'].map((f) => linkKey(port, f)), problems);
    }
    return problems;
  },
};

// ---------------------------------------------------------------- QinQ

const TAG_TYPES = choices(['stag', 'S-Tag (0x88A8)'], ['ctag', 'C-Tag (0x8100)']);

export const QINQ_DEF: TypeDef = {
  path: 'interfaces/qinqs',
  noun: 'QinQ',
  empty: 'No QinQ interfaces configured.',
  warning:
    'QinQ changes take effect at once. Removing or changing tags on a port in use can cut off the network you manage the firewall through.',
  columns: [
    { key: 'if', header: 'Interface', text: (r) => str(r.if) },
    { key: 'tag', header: 'Tag', text: (r) => str(r.tag) },
    { key: 'members', header: 'QinQ Members', setting: 'showDetails', text: (r) => str(r.members) },
    { key: 'descr', header: 'Description', setting: 'showDescription', text: (r) => str(r.descr) },
  ],
  values: (row) => pick(row, { if: '', tag_type: 'stag', tag: '', members: '', descr: '', autogroup: false }),
  fields: (values, state, row) => [
    ...(row
      ? []
      : [
          { key: 'if', label: 'Parent Interface', type: 'select' as const, options: withCurrent(opts(state.parents), str(values.if)) },
          { key: 'tag', label: 'First Level Tag', type: 'number' as const, help: '1-4094. Cannot be changed later' },
        ]),
    { key: 'tag_type', label: 'VLAN Tag Type', type: 'select', options: TAG_TYPES },
    { key: 'members', label: 'Member Tags', help: 'Tags and ranges, such as 10 20 30-35' },
    { key: 'descr', label: 'Description' },
    { key: 'autogroup', label: 'Add the interfaces to the QinQ interface group', type: 'boolean' },
  ],
  item: (values) => ({ ...values }),
  problems: (values) => {
    const problems = required(values, ['if', 'tag', 'members']);
    const tag = Number(values.tag);
    if (values.tag && !(tag >= 1 && tag <= 4094)) problems.tag = 'Between 1 and 4094';
    const parts = str(values.members).split(/[\s,]+/).filter(Boolean);
    const valid = parts.every((part) => {
      const match = /^(\d+)(?:[-:](\d+))?$/.exec(part);
      if (!match) return false;
      const from = Number(match[1]);
      const to = Number(match[2] ?? match[1]);
      return from >= 1 && to <= 4094 && from <= to;
    });
    if (!valid) problems.members = 'Tags from 1 to 4094, or ranges such as 10-20';
    return problems;
  },
};

// ---------------------------------------------------------------- GIF

export const GIF_DEF: TypeDef = {
  path: 'interfaces/gifs',
  noun: 'GIF tunnel',
  empty: 'No GIF tunnels configured.',
  warning:
    'GIF changes take effect at once. If you reach the firewall through this tunnel, a wrong value cuts you off.',
  columns: [
    { key: 'key', header: 'Interface', text: (r) => str(r.key) },
    { key: 'if', header: 'Parent Interface', setting: 'showDetails', text: (r, s) => labelOf(opts(s.parents), str(r.if)) },
    { key: 'remote_addr', header: 'Remote Address', setting: 'showDetails', text: (r) => str(r.remote_addr) },
    {
      key: 'tunnel', header: 'Tunnel Addresses', setting: 'showDetails',
      text: (r) => `${str(r.tunnel_local_addr)} → ${str(r.tunnel_remote_addr)}/${str(r.tunnel_remote_net)}`,
    },
    { key: 'descr', header: 'Description', setting: 'showDescription', text: (r) => str(r.descr) },
  ],
  values: (row) =>
    pick(row, {
      if: '', remote_addr: '', tunnel_local_addr: '', tunnel_remote_addr: '', tunnel_remote_net: '', link1: false,
      link2: false, descr: '',
    }),
  fields: (values, state) => [
    { key: 'if', label: 'Parent Interface', type: 'select', options: withCurrent(opts(state.parents), str(values.if)), help: 'The local address of the tunnel' },
    { key: 'remote_addr', label: 'GIF Remote Address', help: 'Where the encapsulated packets are sent' },
    { key: 'tunnel_local_addr', label: 'Tunnel Local Address' },
    { key: 'tunnel_remote_addr', label: 'Tunnel Remote Address' },
    { key: 'tunnel_remote_net', label: 'Tunnel Subnet Bits', type: 'number' },
    { key: 'link1', label: 'ECN friendly behavior', type: 'boolean' },
    { key: 'link2', label: 'Outer source filtering (ingress check)', type: 'boolean' },
    { key: 'descr', label: 'Description' },
  ],
  item: (values) => ({ ...values }),
  problems: (values) => {
    const addresses = ['remote_addr', 'tunnel_local_addr', 'tunnel_remote_addr'];
    const problems = required(values, ['if', ...addresses, 'tunnel_remote_net']);
    for (const key of addresses) {
      if (values[key] && !isIp(str(values[key]))) problems[key] = 'An IP address without a prefix';
    }
    const v6 = str(values.tunnel_local_addr).includes(':');
    const bits = Number(values.tunnel_remote_net);
    if (values.tunnel_remote_net && !(bits >= 1 && bits <= (v6 ? 128 : 32))) {
      problems.tunnel_remote_net = `Between 1 and ${v6 ? 128 : 32}`;
    }
    return problems;
  },
};

// ---------------------------------------------------------------- Wireless clones

const WLAN_MODES = choices(['bss', 'Infrastructure (BSS)'], ['adhoc', 'Ad-hoc (IBSS)'], ['hostap', 'Access Point']);

export const CLONE_DEF: TypeDef = {
  path: 'interfaces/wireless_clones',
  noun: 'wireless interface',
  empty: 'No cloned wireless interfaces. A wireless card is needed to create one.',
  warning:
    'Cloning can restart the wireless card. If you manage the firewall over this wireless network, you can lose access.',
  columns: [
    { key: 'key', header: 'Interface', text: (r) => str(r.key) },
    { key: 'if', header: 'Parent Interface', setting: 'showDetails', text: (r) => str(r.if) },
    { key: 'mode', header: 'Mode', setting: 'showDetails', text: (r) => labelOf(WLAN_MODES, str(r.mode)) },
    { key: 'descr', header: 'Description', setting: 'showDescription', text: (r) => str(r.descr) },
  ],
  values: (row) => pick(row, { if: '', mode: 'bss', descr: '' }),
  fields: (values, state) => [
    { key: 'if', label: 'Parent Interface', type: 'select', options: withCurrent(opts(state.parents), str(values.if)) },
    { key: 'mode', label: 'Mode', type: 'select', options: WLAN_MODES },
    { key: 'descr', label: 'Description' },
  ],
  item: (values) => ({ ...values }),
  problems: (values) => required(values, ['if']),
};

// ---------------------------------------------------------------- Wireless settings

const WIRELESS_DEFAULTS: Values = {
  persistcommonwireless: false, standard: '', protmode: 'off', channel: '0', channel_width: '0', diversity: '',
  txantenna: '', rxantenna: '', distance: '', regdomain: '', regcountry: '', reglocation: '', mode: 'bss', ssid: '',
  authmode: '', puremode: 'any', apbridge: false, wme: false, hidessid: false, wpa_enable: false, wpa_mode: '2',
  wpa_pairwise: 'CCMP', wpa_key_mgmt: 'WPA-PSK', passphrase: '', wpa_eap_client_mode: 'PEAP', wpa_eap_ca: '',
  wpa_eap_inner_auth: 'MSCHAPV2', wpa_eap_inner_id: '', inner_password: '', wpa_eap_cert: '', wpa_group_rekey: '60',
  wpa_gmk_rekey: '3600', wpa_strict_rekey: false, ieee8021x: false, auth_server_addr: '', auth_server_port: '',
  auth_secret: '', auth_server_addr2: '', auth_server_port2: '', auth_secret2: '', rsn_preauth: false,
};

const ANTENNAS = choices(['', 'Default'], ['0', 'Auto'], ['1', '#1'], ['2', '#2']);

export const WIRELESS_DEF: TypeDef = {
  path: 'interfaces/wireless',
  noun: 'wireless settings',
  empty: 'No assigned interface is wireless. Assign a wireless device as an interface first.',
  warning:
    'Changing these settings reconnects wireless clients when applied. If you manage the firewall over this wireless network, a wrong value locks you out.',
  editOnly: true,
  columns: [
    { key: 'label', header: 'Interface', text: (r) => `${str(r.label)} (${str(r.iface)})` },
    { key: 'mode', header: 'Mode', setting: 'showDetails', text: (r) => labelOf(WLAN_MODES, str(r.mode)) },
    { key: 'ssid', header: 'SSID', setting: 'showDetails', text: (r) => str(r.ssid) },
    { key: 'security', header: 'Security', setting: 'showDetails', text: (r) => (r.wpa_enable ? str(r.wpa_key_mgmt) : 'Open') },
  ],
  values: (row) => {
    const values = pick(row, WIRELESS_DEFAULTS);
    for (const [key, fallback] of Object.entries(WIRELESS_DEFAULTS)) if (values[key] === '') values[key] = fallback;
    values.passphrase = values.inner_password = values.auth_secret = values.auth_secret2 = '';
    return values;
  },
  fields: (values, state, row) => {
    const standards = ((row?.standards as string[]) ?? []).map((value) => ({ value, label: `802.${value}` }));
    const stored = (name: string) => (row?.[name] ? 'Leave empty to keep the stored one' : undefined);
    const select = (key: string, label: string, options: Option[], section?: string, help?: string): Field => ({
      key, label, section, help, type: 'select', options: withCurrent(options, str(values[key])),
    });
    const flag = (key: string, label: string, section?: string): Field => ({ key, label, section, type: 'boolean' });
    const eap = str(values.wpa_key_mgmt).includes('WPA-EAP');
    const fields: (Field | false)[] = [
      { ...flag('persistcommonwireless', `Keep the common settings of ${str(row?.base)} when the interface is removed`, 'Common settings of the card') },
      standards.length ? select('standard', 'Standard', standards) : { key: 'standard', label: 'Standard', help: 'Such as 11ng' },
      select('protmode', 'OFDM Protection Mode', choices(['off', 'Off'], ['cts', 'CTS to self'], ['rtscts', 'RTS and CTS'])),
      select('channel', 'Channel', [{ value: '0', label: 'Auto' }, ...opts(row?.channels)]),
      select('channel_width', 'Channel Width', [{ value: '0', label: 'Auto' }, ...opts(row?.widths).filter((o) => o.value !== '0')]),
      select('diversity', 'Antenna Diversity', choices(['', 'Default'], ['0', 'Off'], ['1', 'On'])),
      select('txantenna', 'Transmit Antenna', ANTENNAS),
      select('rxantenna', 'Receive Antenna', ANTENNAS),
      { key: 'distance', label: 'Distance (meters)', type: 'number' },
      select('regdomain', 'Regulatory Domain', [{ value: '', label: 'Default' }, ...opts(state.regdomains)], 'Regulatory settings'),
      select('regcountry', 'Country', [{ value: '', label: 'Default' }, ...opts(state.countries)], undefined, 'A country overrides the regulatory domain'),
      select('reglocation', 'Location', choices(['', 'Default'], ['indoor', 'Indoor'], ['outdoor', 'Outdoor'], ['anywhere', 'Anywhere'])),
      select('mode', 'Mode', WLAN_MODES, 'Network'),
      { key: 'ssid', label: 'SSID' },
      select('puremode', 'Minimum Wireless Standard', choices(['any', 'Any'], ['11g', '802.11g'], ['11n', '802.11n'])),
      flag('apbridge', 'Allow intra-BSS communication'),
      flag('wme', 'Enable WME (required for 802.11n)'),
      flag('hidessid', 'Hide SSID'),
      flag('wpa_enable', 'Enable WPA', 'WPA'),
      select('wpa_mode', 'WPA Mode', choices(['1', 'WPA'], ['2', 'WPA2'], ['3', 'Both'])),
      select('wpa_pairwise', 'WPA Pairwise', choices(['CCMP TKIP', 'Both'], ['CCMP', 'AES (recommended)'], ['TKIP', 'TKIP'])),
      select('wpa_key_mgmt', 'Key Management', choices(['WPA-PSK', 'Pre-Shared Key'], ['WPA-EAP', 'EAP'], ['WPA-PSK WPA-EAP', 'Both'])),
      { key: 'passphrase', label: 'WPA Pre-Shared Key', type: 'password', help: stored('has_passphrase') ?? '8 to 63 characters' },
      eap && select('wpa_eap_client_mode', 'EAP Client Mode', choices(['PEAP', 'PEAP'], ['TLS', 'TLS'], ['TTLS', 'TTLS'])),
      eap && select('wpa_eap_ca', 'Certificate Authority', [{ value: '', label: 'None' }, ...opts(state.cas)]),
      eap && select('wpa_eap_inner_auth', 'Inner Authentication', choices(['MSCHAPV2', 'MSCHAPv2'], ['MD5', 'MD5'], ['PAP', 'PAP'])),
      eap && { key: 'wpa_eap_inner_id', label: 'Inner Identity' },
      eap && { key: 'inner_password', label: 'Inner Passphrase', type: 'password', help: stored('has_inner_password') },
      eap && select('wpa_eap_cert', 'Client Certificate', [{ value: '', label: 'None' }, ...opts(state.certs)]),
      { key: 'wpa_group_rekey', label: 'Group Key Rotation (seconds)', type: 'number' },
      { key: 'wpa_gmk_rekey', label: 'Master Key Regeneration (seconds)', type: 'number' },
      flag('wpa_strict_rekey', 'Rekey whenever a client disassociates'),
      flag('ieee8021x', 'Enable 802.1X authentication', '802.1X RADIUS'),
      { key: 'auth_server_addr', label: 'Primary Server' },
      { key: 'auth_server_port', label: 'Primary Port', type: 'number', help: 'Default 1812' },
      { key: 'auth_secret', label: 'Primary Shared Secret', type: 'password', help: stored('has_auth_secret') },
      { key: 'auth_server_addr2', label: 'Secondary Server' },
      { key: 'auth_server_port2', label: 'Secondary Port', type: 'number' },
      { key: 'auth_secret2', label: 'Secondary Shared Secret', type: 'password', help: stored('has_auth_secret2') },
      flag('rsn_preauth', 'Authentication roaming preauthentication'),
    ];
    return fields.filter((f): f is Field => Boolean(f));
  },
  item: (values) => ({ ...values }),
  problems: (values, row) => {
    const problems: Record<string, string> = {};
    const passphrase = str(values.passphrase);
    if (values.mode === 'hostap') {
      required(values, ['ssid'], problems);
      if (values.channel === '0') problems.channel = 'An access point needs a specific channel';
    }
    if (str(values.standard).includes('11n') && !values.wme) problems.wme = '802.11n needs WME';
    if (passphrase && (passphrase.length < 8 || passphrase.length > 63)) problems.passphrase = '8 to 63 characters';
    if (values.wpa_enable && str(values.wpa_key_mgmt).includes('WPA-PSK') && !passphrase && !row?.has_passphrase) {
      problems.passphrase = 'Required with a pre-shared key';
    }
    if (Number(values.wpa_group_rekey) > Number(values.wpa_gmk_rekey)) {
      problems.wpa_gmk_rekey = 'Must be longer than the group key rotation';
    }
    return problems;
  },
};
