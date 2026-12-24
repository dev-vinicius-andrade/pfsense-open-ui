import { ENTITIES } from './entities.mjs';
import { parseXml } from './xml.mjs';

/**
 * Backend for trying the suite itself against a local demo build (`VITE_DEMO_MODE=true`). The demo
 * mocks the API inside the page and forgets most writes, so the mock is swapped for one that talks
 * to this in-memory pfSense, which also renders a config.xml for the checks to read.
 *
 * It accepts whatever field names the UI sends. A green demo run therefore says that the suite
 * works; only a run against the lab box says that the UI does.
 */

export const DEMO_CREDENTIALS = { username: 'admin', password: 'pfsense' };
const MOCK_MODULE = 'src/mocks/mockClient.ts';

/** True only for a dev server that really serves this project's demo build. */
export async function isDemoBuild(baseUrl) {
  try {
    const response = await fetch(new URL(MOCK_MODULE, baseUrl), { signal: AbortSignal.timeout(10_000) });
    const source = await response.text();
    return response.ok && source.includes('mockFetch') && /"VITE_DEMO_MODE":\s*"true"/.test(source);
  } catch {
    return false;
  }
}

/** Replaces the page's own mock with one that sends every call to /api/v2, where the suite answers. */
export async function installDemoBridge(context) {
  await context.route(
    (url) => url.pathname.endsWith(`/${MOCK_MODULE}`) && !url.searchParams.has('orig'),
    (route) => {
      const original = new URL(route.request().url());
      original.searchParams.set('orig', '');
      return route.fulfill({ contentType: 'text/javascript', body: bridgeModule(original.pathname + original.search) });
    },
  );
}

const bridgeModule = (original) => `
import { mockFetch as original } from ${JSON.stringify(original)};
export const IS_DEMO = true;
export async function mockFetch(method, url, body) {
  const response = await fetch(url.startsWith('/api/v2') ? url : '/api/v2' + url, {
    method,
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: method === 'GET' || body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => undefined);
  if (data?.useDemoData) return original(method, url, body);
  if (!response.ok) throw Object.assign(new Error('Request failed with status code ' + response.status), { response: { status: response.status, data } });
  return data;
}
`;

const SEED = {
  rule: [
    { type: 'pass', interface: ['wan'], ipprotocol: 'inet', protocol: 'tcp', source: 'any', destination: '198.51.100.7', destination_port: '443', descr: 'Allow HTTPS' },
    { type: 'pass', interface: ['lan'], ipprotocol: 'inet', protocol: null, source: 'lan', destination: 'any', descr: 'Default allow LAN to any rule' },
  ],
  alias: [{ name: 'web_servers', type: 'host', descr: 'Web servers', address: ['10.10.10.10'], detail: ['web-server'] }],
  vlan: [{ if: 'em1', tag: 10, pcp: 0, descr: 'Servers', vlanif: 'em1.10' }],
  user: [{ name: 'admin', descr: 'System Administrator', priv: ['page-all'], scope: 'system' }],
  group: [{ name: 'admins', description: 'System Administrators', member: ['admin'], priv: ['page-all'], scope: 'system' }],
  tunable: [{ tunable: 'net.inet.ip.random_id', value: '1', descr: 'Randomize the ID field in IP packets' }],
  certificate: [{ descr: 'webConfigurator default', refid: 'demo-web', crt: '', type: 'server' }],
};

/** Names only the UI knows. Like the real API, the fake one ignores them next to its own. */
const IGNORED = {
  rule: ['action', 'enabled', 'address_family', 'source_type', 'source_address', 'destination_type', 'destination_address', 'description', 'schedule'],
  hostOverride: ['ip_address', 'description'],
  forwarderOverride: ['ip_address', 'description'],
  user: ['username', 'full_name', 'privileges'],
  group: ['members', 'privileges'],
  tunable: ['name', 'description', 'type'],
};

const INTERFACES = [
  { id: 'wan', if: 'em0', descr: 'WAN', enable: true, typev4: 'dhcp' },
  { id: 'lan', if: 'em1', descr: 'LAN', enable: true, typev4: 'static', ipaddr: '192.168.1.1', subnet: 24 },
  { id: 'opt1', if: 'em2', descr: 'DMZ', enable: true, typev4: 'static', ipaddr: '10.10.10.1', subnet: 24 },
  { id: 'opt2', if: 'em3', descr: 'IOT', enable: true, typev4: 'static', ipaddr: '172.16.0.1', subnet: 24 },
];

export class DemoBackend {
  #items = Object.fromEntries(Object.keys(ENTITIES).map((name) => [name, []]));
  #tokens = new Set();
  #sequence = 0;
  #requests = 0;

  constructor() {
    for (const [name, items] of Object.entries(SEED)) for (const item of items) this.#insert(name, item);
  }

  close() {}

  async request({ method, path, headers = {}, body }) {
    const url = new URL(path, 'http://demo');
    const apiPath = url.pathname.replace(/^\/api\/v2/, '');
    if (method === 'POST' && apiPath === '/auth/jwt') return this.#signIn(headers.authorization);
    this.#requests += 1;
    // One forced expiry per run, so that signing in again is exercised too.
    if (this.#requests === 40) this.#tokens.clear();
    if (!this.#tokens.has(headers.authorization?.replace('Bearer ', ''))) return json(401, { message: 'Authentication failed.' });
    const input = { ...Object.fromEntries(url.searchParams), ...(body?.length ? JSON.parse(body.toString()) : {}) };
    return this.#answer(method, apiPath, input);
  }

  #signIn(authorization) {
    const expected = Buffer.from(`${DEMO_CREDENTIALS.username}:${DEMO_CREDENTIALS.password}`).toString('base64');
    if (authorization !== `Basic ${expected}`) return json(401, { message: 'Authentication failed.' });
    const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const token = `${part({ alg: 'HS256' })}.${part({ exp: Math.floor(Date.now() / 1000) + 3600, n: (this.#sequence += 1) })}.demosignature`;
    this.#tokens.add(token);
    return ok({ token });
  }

  #answer(method, apiPath, input) {
    if (apiPath === '/interfaces' && method === 'GET') return ok(INTERFACES);
    if (apiPath === '/services/dhcp_servers' && method === 'GET') {
      return ok([{ id: 'lan', interface: 'lan', enable: true, range_from: '192.168.1.100', range_to: '192.168.1.199' }]);
    }
    if (apiPath === '/diagnostics/ping' && method === 'POST') {
      return ok({ output: '3 packets transmitted, 3 packets received, 0.0% packet loss' });
    }
    for (const [name, entity] of Object.entries(ENTITIES)) {
      if (apiPath === entity.list && method === 'GET') return ok(this.#items[name].map((item, id) => ({ id, ...item })));
      if (apiPath === entity.single) return this.#write(name, method, input);
    }
    if (method === 'GET') return json(200, { useDemoData: true });
    return method === 'POST' && apiPath.endsWith('/apply') ? ok(null) : json(404, { message: 'Not found' });
  }

  #write(name, method, { id, ...input }) {
    const items = this.#items[name];
    for (const key of IGNORED[name] ?? []) delete input[key];
    if (method === 'POST') return ok({ id: items.length, ...this.#insert(name, input) });
    const at = id === undefined ? items.findIndex((item) => item.refid !== undefined && item.refid === input.refid) : Number(id);
    if (!items[at]) return json(404, { message: 'Object does not exist' });
    if (method === 'PATCH') return ok(Object.assign(items[at], input));
    return ok(items.splice(at, 1)[0]);
  }

  #insert(name, input) {
    const item = { ...input };
    if (name === 'wireguardTunnel') item.name ??= `tun_wg${this.#items[name].length}`;
    if (name === 'certificate') item.refid ??= `demo${this.#items[name].length}`;
    if (name === 'staticMapping') item.parent_id ??= item.interface;
    this.#items[name].push(item);
    return item;
  }

  /** Same interface as LabBox. */
  async config() {
    return parseXml(this.renderConfig());
  }

  renderConfig() {
    const all = (name, render) => this.#items[name].map(render);
    const net = (kind, value, port) => ({ [value === 'any' ? 'any' : kind]: value === 'any' ? '' : value, port: port ?? undefined });
    const flag = (value) => (value ? '' : undefined);
    const tree = {
      system: {
        user: all('user', (u) => ({ name: u.name, descr: u.descr, scope: u.scope ?? 'user', 'bcrypt-hash': 'x', email: u.email })),
        group: all('group', (g) => ({ name: g.name, description: g.description })),
      },
      sysctl: { item: all('tunable', (t) => ({ tunable: t.tunable, value: t.value, descr: t.descr })) },
      filter: {
        rule: all('rule', (r) => ({
          type: r.type, interface: r.interface?.join(','), ipprotocol: r.ipprotocol, protocol: r.protocol ?? undefined, descr: r.descr,
          disabled: flag(r.disabled), sched: r.sched ?? undefined,
          source: net('address', r.source, r.source_port), destination: net('address', r.destination, r.destination_port),
        })),
      },
      nat: {
        rule: all('portForward', (r) => ({
          interface: r.interface, protocol: r.protocol, target: r.target, 'local-port': r.local_port, descr: r.descr, disabled: flag(r.disabled),
          source: net('address', r.source ?? 'any'), destination: net('address', r.destination, r.destination_port),
        })),
        outbound: {
          mode: 'automatic',
          rule: all('outboundNat', (r) => ({
            interface: r.interface, target: r.target, descr: r.descr, disabled: flag(r.disabled),
            source: { network: r.source }, destination: net('network', r.destination),
          })),
        },
        onetoone: all('oneToOneNat', (r) => ({
          interface: r.interface, external: r.external, descr: r.descr, disabled: flag(r.disabled),
          source: net('address', r.source), destination: net('address', r.destination),
        })),
      },
      aliases: {
        alias: all('alias', (a) => ({ name: a.name, type: a.type, address: a.address?.join(' '), descr: a.descr, detail: a.detail?.join('||') })),
      },
      schedules: {
        schedule: all('schedule', (s) => ({
          name: s.name, descr: s.descr,
          timerange: s.timerange?.map((t) => ({ position: t.position?.join(','), month: t.month?.join(','), day: t.day?.join(','), hour: t.hour, rangedescr: t.rangedescr })),
        })),
      },
      virtualip: { vip: all('virtualIp', (v) => ({ mode: v.mode, interface: v.interface, subnet: v.subnet, subnet_bits: v.subnet_bits, descr: v.descr })) },
      vlans: { vlan: all('vlan', (v) => ({ if: v.if, tag: v.tag, pcp: v.pcp ?? undefined, descr: v.descr })) },
      bridges: { bridged: all('bridge', (b) => ({ members: b.members?.join(','), descr: b.descr })) },
      dhcpd: {
        lan: {
          staticmap: all('staticMapping', (m) => ({ mac: m.mac ?? m.mac_address, ipaddr: m.ipaddr ?? m.ip_address, hostname: m.hostname, descr: m.descr ?? m.description })),
        },
      },
      unbound: { hosts: all('hostOverride', (h) => ({ host: h.host, domain: h.domain, ip: h.ip?.join(','), descr: h.descr })) },
      dnsmasq: { hosts: all('forwarderOverride', (h) => ({ host: h.host, domain: h.domain, ip: h.ip?.join(','), descr: h.descr })) },
      cron: {
        item: all('cronJob', (c) => ({
          minute: c.minute, hour: c.hour, mday: c.mday ?? c.day_of_month, month: c.month, wday: c.wday ?? c.day_of_week, who: c.who ?? c.user, command: c.command,
        })),
      },
      openvpn: {
        'openvpn-server': all('openvpnServer', (s) => ({ mode: s.mode, protocol: s.protocol, local_port: s.local_port, description: s.description, disable: flag(s.disable), maxclients: s.maxclients, interface: s.interface })),
      },
      ipsec: { phase1: all('ipsecPhase1', (p) => ({ iketype: p.iketype, interface: p.interface, 'remote-gateway': p.remote_gateway, lifetime: p.lifetime, descr: p.descr, disabled: flag(p.disabled) })) },
      cert: all('certificate', (c) => ({ refid: c.refid, descr: c.descr, crt: Buffer.from(c.crt ?? '').toString('base64') })),
      installedpackages: {
        wireguard: {
          tunnels: { item: all('wireguardTunnel', (t) => ({ name: t.name, descr: t.descr, enabled: t.enabled ? 'yes' : 'no', listenport: t.listenport, mtu: t.mtu })) },
          peers: { item: all('wireguardPeer', (p) => ({ tun: p.tun, descr: p.descr, enabled: p.enabled ? 'yes' : 'no', publickey: p.publickey, persistentkeepalive: p.persistentkeepalive })) },
        },
      },
    };
    return `<?xml version="1.0"?>\n<pfsense>${render(tree)}</pfsense>`;
  }

  async backup() {
    return undefined;
  }
}

const escapeXml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function render(node) {
  return Object.entries(node)
    .flatMap(([tag, value]) => (Array.isArray(value) ? value : [value]).map((one) => [tag, one]))
    .filter(([, value]) => value !== undefined)
    .map(([tag, value]) => `<${tag}>${typeof value === 'object' ? render(value) : escapeXml(value)}</${tag}>`)
    .join('');
}

function json(status, value) {
  return { status, contentType: 'application/json', body: Buffer.from(JSON.stringify({ code: status, ...value })) };
}

const ok = (data) => json(200, { status: 'ok', data });
