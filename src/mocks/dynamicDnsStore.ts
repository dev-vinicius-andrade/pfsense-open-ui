/**
 * Demo and mock answers for `/openui/services/dynamic_dns` (see `companion/`). The same file is copied to
 * `docker/mock-api/src/`.
 */

export const DYNAMIC_DNS_PATH = '/openui/services/dynamic_dns';

type Row = Record<string, unknown>;
type Kind = 'client' | 'rfc2136' | 'checkip';

const ADDRESS = '203.0.113.10';
const SPLIT_DOMAIN = /^(cloudflare|cloudns|digitalocean|gandi-livedns|godaddy|gratisdns|linode|luadns|mythicbeasts|namecheap|name\.com|onecom|porkbun|yandex)/;
const NO_USERNAME = /^(cloudflare|desec|digitalocean|dnsmadeeasy|freedns|gandi-livedns|linode|namecheap|yandex|dnsexit)/;

const PROVIDERS = [
  ['cloudflare', 'Cloudflare'], ['cloudflare-v6', 'Cloudflare (v6)'], ['custom', 'Custom'], ['custom-v6', 'Custom (v6)'],
  ['desec', 'deSEC'], ['digitalocean', 'DigitalOcean'], ['dnsomatic', 'DNS-O-Matic'], ['dyndns', 'DynDNS (dynamic)'],
  ['freedns', 'freeDNS'], ['godaddy', 'GoDaddy'], ['namecheap', 'Namecheap'], ['noip', 'No-IP'],
  ['route53', 'Route 53'], ['azure', 'Azure DNS'],
].map(([value, label]) => ({ value, label }));

const INTERFACES = [
  { value: 'wan', label: 'WAN' }, { value: 'lan', label: 'LAN' }, { value: 'opt1', label: 'DMZ' },
];
const SOURCES = [
  { value: '', label: 'Default (use Interface above)' }, { value: 'none', label: 'Do not specify' },
  { value: 'wan', label: 'WAN' }, { value: 'lan', label: 'LAN' },
];

const text = (value: unknown) => String(value ?? '').trim();

const seed = (): Record<Kind, Row[]> => ({
  client: [{
    enabled: true, type: 'cloudflare', interface: 'wan', requestif: 'wan', check_ip_mode: 'default', host: 'home',
    domainname: 'example.com', username: '', password: 'stored', zoneid: '', ttl: '300', maxcacheage: '', updateurl: '',
    resultmatch: '', mx: '', wildcard: false, proxied: true, verboselog: false, curl_ipresolve_v4: false,
    curl_ssl_verifypeer: true, curl_proxy: false, descr: 'Home address', cached_ip: ADDRESS,
  }],
  rfc2136: [{
    enabled: true, interface: 'wan', host: 'gw.example.org', zone: 'example.org', ttl: '60', keyname: 'gw-key',
    keyalgorithm: 'hmac-sha256', keydata: 'stored', server: 'ns1.example.org', usetcp: false, usepublicip: true,
    updatesource: '', updatesourcefamily: '', recordtype: 'A', descr: 'Office zone', cached_ipv4: ADDRESS,
  }],
  checkip: [],
});

export function createDynamicDns(fail: (message: string) => Error) {
  const lists = seed();
  let defaultEnabled = true;

  const hostname = (row: Row) =>
    SPLIT_DOMAIN.test(String(row.type)) ? `${text(row.host)}.${text(row.domainname)}` : text(row.host);

  const state = () => ({
    clients: lists.client.map(({ password, ...row }, index) => ({
      ...row,
      index,
      hostname: hostname(row),
      has_password: !!password,
      cached_ip: row.cached_ip ?? null,
      up_to_date: row.cached_ip ? row.cached_ip === ADDRESS : null,
    })),
    rfc2136: lists.rfc2136.map(({ keydata, ...row }, index) => ({
      ...row,
      index,
      has_key: !!keydata,
      cached_ipv4: row.cached_ipv4 ?? null,
      cached_ipv6: null,
      ipv4_current: row.cached_ipv4 ? row.cached_ipv4 === ADDRESS : null,
      ipv6_current: null,
    })),
    checkip: [
      ...lists.checkip.map(({ password, ...row }, index) => ({ ...row, index, has_password: !!password, is_default: false })),
      {
        index: lists.checkip.length, enabled: defaultEnabled, name: 'Default', url: 'http://checkip.dyndns.org',
        username: '', has_password: false, verifysslpeer: false, curl_proxy: false,
        descr: 'Default Check IP Service', is_default: true,
      },
    ],
    providers: PROVIDERS,
    interfaces: INTERFACES,
    sources: SOURCES,
    has_proxy: false,
  });

  const need = (value: unknown, label: string) => {
    if (!text(value)) throw fail(`The field ${label} is required.`);
  };

  /** The row to store, checked like the endpoint checks it. */
  const validate = (kind: Kind, entry: Row, stored: Row | undefined): Row => {
    const { copy_of: copyOf, force: _force, ...row } = entry;
    const source = stored ?? (typeof copyOf === 'number' ? lists[kind][copyOf] : undefined);
    if (kind === 'client') {
      const custom = String(row.type).startsWith('custom');
      row.password = text(row.password) || source?.password || '';
      if (custom) need(row.updateurl, 'Update URL');
      else {
        if (row.type !== 'dnsomatic') need(row.host, 'Hostname');
        need(row.password, 'Password');
        if (!NO_USERNAME.test(String(row.type))) need(row.username, 'Username');
        if (SPLIT_DOMAIN.test(String(row.type))) need(row.domainname, 'Domain name');
      }
      row.cached_ip = stored?.cached_ip ?? null;
    } else if (kind === 'rfc2136') {
      row.keydata = text(row.keydata) || source?.keydata || '';
      need(row.host, 'Hostname');
      need(row.ttl, 'TTL');
      need(row.keyname, 'Key name');
      need(row.keydata, 'Key');
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(String(row.keydata))) throw fail('The key must be a base64 TSIG secret.');
      row.cached_ipv4 = stored?.cached_ipv4 ?? null;
    } else {
      need(row.name, 'Name');
      need(row.url, 'URL');
      if (!/^[a-zA-Z0-9_]+$/.test(text(row.name))) throw fail('The Check IP Service name contains invalid characters.');
      if (!/^https?:\/\/\S+$/.test(text(row.url))) throw fail('The Check IP Service URL is not valid.');
      row.password = text(row.username) ? text(row.password) || source?.password || '' : text(row.password);
    }
    return row;
  };

  const update = (kind: Kind, row: Row) => {
    if (kind === 'checkip') throw fail('A check IP service has nothing to update.');
    if (!row.enabled) throw fail('Enable the client before updating it.');
    row[kind === 'client' ? 'cached_ip' : 'cached_ipv4'] = ADDRESS;
  };

  return (method: string, input: Row): unknown => {
    if (method === 'GET') return { state: state() };
    const kind = input.kind as Kind;
    const rows = lists[kind];
    if (method !== 'POST' || !rows) throw fail('Unknown kind of client.');
    const action = String(input.action);
    const index = Number(input.index ?? -1);
    const current = rows[index];

    if (kind === 'checkip' && action === 'toggle' && index === rows.length) {
      defaultEnabled = !defaultEnabled;
    } else {
      const name = kind === 'checkip' ? current?.name : current?.host;
      const adding = action === 'save' && index === -1;
      if (!adding && (!current || String(name ?? '') !== String(input.expect ?? ''))) {
        throw fail('The list changed on the firewall. Reload it and try again.');
      }
      if (action === 'save') {
        const entry = (input.entry ?? {}) as Row;
        const row = validate(kind, entry, adding ? undefined : current);
        if (adding) rows.push(row);
        else rows[index] = row;
        if (entry.force && row.enabled) update(kind, row);
      } else if (action === 'delete') rows.splice(index, 1);
      else if (action === 'toggle') current.enabled = !current.enabled;
      else if (action === 'force') update(kind, current);
      else throw fail('Unknown action.');
    }
    return { state: state() };
  };
}
