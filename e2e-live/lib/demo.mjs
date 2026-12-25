import { fileURLToPath } from 'node:url';
import { ENTITIES } from './entities.mjs';
import { parseXml } from './xml.mjs';

/**
 * Backend for trying the suite itself against a local demo build (`VITE_DEMO_MODE=true`). The demo
 * mocks the API inside the page and forgets most writes, so the mock is swapped for one that talks
 * to this in-memory pfSense, which also renders a config.xml for the checks to read.
 *
 * It knows the field names, types and required fields of the REST API and ignores or refuses the
 * rest like the API does, but it is no pfSense: only a run against the lab box proves the UI.
 */

export const DEMO_CREDENTIALS = { username: 'admin', password: 'pfsense' };
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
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

export const bridgeModule = (original) => `
import { mockFetch as original } from ${JSON.stringify(original)};
export const IS_DEMO = true;
export async function mockFetch(method, url, body) {
  const path = url.startsWith('/api/v2') ? url : '/api/v2' + url;
  // The app hands the parameters of a GET over as the body; like axios, send them in the address.
  const given = method === 'GET' ? Object.entries(body ?? {}).filter(([, value]) => value !== undefined && value !== null) : [];
  const response = await fetch(given.length > 0 ? path + '?' + new URLSearchParams(given) : path, {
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

const NEEDED = { required: true };
const text = (extra) => ({ type: 'string', ...extra });
const number = (extra) => ({ type: 'number', ...extra });
const boolean = (extra) => ({ type: 'boolean', ...extra });
const list = (extra) => ({ type: 'array', ...extra });

/** What the app's own store does not cover: writable fields of the REST API 2.11 models (its OpenAPI file). */
const MODELS = {
  alias: { name: text(NEEDED), type: text(NEEDED), descr: text(), address: list(), detail: list() },
  schedule: { name: text(NEEDED), descr: text(), timerange: list(NEEDED) },
  vlan: { if: text(NEEDED), tag: number(NEEDED), pcp: number({ nullable: true }), descr: text() },
  bridge: { members: list(NEEDED), descr: text() },
  wireguardTunnel: { enabled: boolean(), descr: text(), listenport: text(), privatekey: text(NEEDED), mtu: number(), addresses: list() },
  wireguardPeer: {
    enabled: boolean(), tun: text(), endpoint: text({ nullable: true }), port: text({ nullable: true }), descr: text(),
    persistentkeepalive: number({ nullable: true }), publickey: text(NEEDED), presharedkey: text({ nullable: true }), allowedips: list(),
  },
  user: { name: text(NEEDED), password: text(NEEDED), priv: list(), disabled: boolean(), descr: text(), expires: text() },
  group: { name: text(NEEDED), scope: text(), description: text(), member: list(), priv: list() },
  tunable: { tunable: text(NEEDED), value: text(NEEDED), descr: text() },
  cronJob: {
    minute: text(NEEDED), hour: text(NEEDED), mday: text(NEEDED), month: text(NEEDED), wday: text(NEEDED), who: text(NEEDED), command: text(NEEDED),
  },
};
/** Stored, but never sent back. */
const HIDDEN = ['password', 'privatekey', 'presharedkey'];

const SEED = {
  vlan: [{ if: 'em1', tag: 10, pcp: 0, descr: 'Servers' }],
  user: [{ name: 'admin', descr: 'System Administrator', priv: ['page-all'], scope: 'system' }],
  group: [{ name: 'admins', description: 'System Administrators', member: [0], priv: ['page-all'], scope: 'system' }],
  tunable: [{ tunable: 'net.inet.ip.random_id', value: '1', descr: 'Randomize the ID field in IP packets' }],
};

export class DemoBackend {
  #store;
  #items = Object.fromEntries(Object.keys(MODELS).map((name) => [name, structuredClone(SEED[name] ?? [])]));
  #status;
  #tokens = new Set();
  #sequence = 0;
  #requests = 0;

  /** The store and the sample data are the ones of the app's demo, compiled by Vite. */
  static async create() {
    const { runnerImport } = await import('vite');
    const load = async (file) => (await runnerImport(`/src/mocks/${file}`, { root: ROOT, configFile: false, logLevel: 'error' })).module;
    return new DemoBackend(await load('restStore.ts'), await load('restSeed.ts'));
  }

  constructor({ createRestStore }, seed) {
    this.#store = createRestStore({ aliasNames: () => this.#items.alias.map((alias) => alias.name) });
    for (const [path, rows] of Object.entries(seed.REST_SEED)) this.#store.seed(path, rows);
    this.#items.alias = seed.SEED_ALIASES.map(({ id: _id, ...alias }) => structuredClone(alias));
    this.#status = {
      '/status/interfaces': seed.SEED_INTERFACE_STATUS,
      '/status/gateways': seed.SEED_GATEWAY_STATUS,
      '/status/dhcp_server/leases': seed.SEED_DHCP_LEASES,
    };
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
    const stored = this.#store.handle(method, apiPath, input);
    if (stored) return json(stored.status, stored.body);
    if (method === 'GET' && this.#status[apiPath]) return ok(this.#status[apiPath]);
    if (apiPath === '/diagnostics/ping' && method === 'POST') {
      return ok({ output: '3 packets transmitted, 3 packets received, 0.0% packet loss' });
    }
    for (const name of Object.keys(MODELS)) {
      if (apiPath === ENTITIES[name].list && method === 'GET') return ok(this.#rows(name));
      if (apiPath === ENTITIES[name].single) return this.#write(name, method, input);
    }
    if (method === 'GET') return json(200, { useDemoData: true });
    return method === 'POST' && apiPath.endsWith('/apply') ? ok(null) : json(404, { message: 'Not found' });
  }

  /** Like the API: the id is the position in the list, and secrets are left out. */
  #rows(name) {
    if (!MODELS[name]) return this.#store.handle('GET', ENTITIES[name].list).body.data;
    return this.#items[name].map((item, id) => ({ id, ...Object.fromEntries(Object.entries(item).filter(([key]) => !HIDDEN.includes(key))) }));
  }

  #write(name, method, input) {
    const items = this.#items[name];
    if (method !== 'POST' && input.id === undefined) return json(400, { message: 'Field `id` is required.' });
    const current = method === 'POST' ? {} : items[Number(input.id)];
    if (!current) return json(404, { message: `Object with ID \`${input.id}\` does not exist.` });
    if (method === 'DELETE') return ok(items.splice(Number(input.id), 1)[0]);

    // Fields the API does not know are dropped without a word, as it does.
    const known = Object.fromEntries(Object.keys(MODELS[name]).filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
    const next = { ...current, ...known };
    const problem = Object.entries(MODELS[name]).map(([key, field]) => problemWith(key, next[key], field)).find(Boolean);
    if (problem) return json(400, { message: problem });
    if (method === 'POST') {
      if (name === 'wireguardTunnel') next.name = `tun_wg${items.length}`;
      items.push(next);
    } else Object.assign(current, next);
    return ok(this.#rows(name)[method === 'POST' ? items.length - 1 : Number(input.id)]);
  }

  /** Same interface as LabBox. */
  async config() {
    return parseXml(this.renderConfig());
  }

  renderConfig() {
    const all = (name, render) => this.#rows(name).map(render);
    const net = (kind, value, port) => ({ [value === 'any' ? 'any' : kind]: value === 'any' ? '' : value, port });
    const flag = (value) => (value ? '' : undefined);
    const tree = {
      interfaces: Object.fromEntries(all('interface', (i) => [i.id, { if: i.if, descr: i.descr, enable: flag(i.enable) }]).filter(Boolean)),
      system: {
        user: all('user', (u) => ({ name: u.name, descr: u.descr, scope: u.scope ?? 'user', 'bcrypt-hash': 'x' })),
        group: all('group', (g) => ({ name: g.name, description: g.description })),
      },
      sysctl: { item: all('tunable', (t) => ({ tunable: t.tunable, value: t.value, descr: t.descr })) },
      filter: {
        rule: all('rule', (r) => ({
          type: r.type, interface: r.interface?.join(','), ipprotocol: r.ipprotocol, protocol: r.protocol, descr: r.descr, floating: r.floating ? 'yes' : undefined,
          disabled: flag(r.disabled), sched: r.sched,
          source: net('address', r.source, r.source_port), destination: net('address', r.destination, r.destination_port),
        })),
      },
      nat: {
        rule: all('portForward', (r) => ({
          interface: r.interface, protocol: r.protocol, target: r.target, 'local-port': r.local_port, descr: r.descr, disabled: flag(r.disabled),
          source: net('address', r.source, r.source_port), destination: net('address', r.destination, r.destination_port),
        })),
        outbound: {
          mode: this.#store.handle('GET', '/firewall/nat/outbound/mode').body.data.mode,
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
      gateways: {
        gateway_item: all('gateway', (g) => ({
          interface: g.interface, gateway: g.gateway, name: g.name, weight: g.weight, ipprotocol: g.ipprotocol, descr: g.descr,
          monitor: g.monitor, disabled: flag(g.disabled),
        })),
        gateway_group: all('gatewayGroup', (g) => ({
          name: g.name, item: g.priorities?.map((m) => `${m.gateway}|${m.tier}|${m.virtual_ip}`), trigger: g.trigger, descr: g.descr,
        })),
      },
      staticroutes: { route: all('staticRoute', (r) => ({ network: r.network, gateway: r.gateway, descr: r.descr, disabled: flag(r.disabled) })) },
      vlans: { vlan: all('vlan', (v) => ({ if: v.if, tag: v.tag, pcp: v.pcp, descr: v.descr })) },
      laggs: { lagg: all('lagg', (l) => ({ laggif: l.laggif, descr: l.descr, members: l.members?.join(','), proto: l.proto })) },
      gres: {
        gre: all('greTunnel', (g) => ({
          if: g.if, greif: g.greif, descr: g.descr, link1: flag(g.add_static_route), 'remote-addr': g.remote_addr,
          'tunnel-local-addr': g.tunnel_local_addr, 'tunnel-remote-addr': g.tunnel_remote_addr, 'tunnel-remote-net': g.tunnel_remote_net,
          'tunnel-local-addr6': g.tunnel_local_addr6, 'tunnel-remote-addr6': g.tunnel_remote_addr6, 'tunnel-remote-net6': g.tunnel_remote_net6,
        })),
      },
      ifgroups: { ifgroupentry: all('interfaceGroup', (g) => ({ ifname: g.ifname, members: g.members?.join(' '), descr: g.descr })) },
      bridges: { bridged: all('bridge', (b) => ({ members: b.members?.join(','), descr: b.descr })) },
      dhcpd: Object.fromEntries(
        [...new Set(all('staticMapping', (m) => m.parent_id))].map((server) => [
          server,
          { staticmap: all('staticMapping', (m) => (m.parent_id === server ? { mac: m.mac, ipaddr: m.ipaddr, hostname: m.hostname, descr: m.descr } : undefined)) },
        ]),
      ),
      unbound: { hosts: all('hostOverride', (h) => ({ host: h.host, domain: h.domain, ip: h.ip?.join(','), descr: h.descr })) },
      dnsmasq: { hosts: all('forwarderOverride', (h) => ({ host: h.host, domain: h.domain, ip: h.ip, descr: h.descr })) },
      cron: {
        item: all('cronJob', (c) => ({ minute: c.minute, hour: c.hour, mday: c.mday, month: c.month, wday: c.wday, who: c.who, command: c.command })),
      },
      openvpn: {
        'openvpn-server': all('openvpnServer', (s) => ({ mode: s.mode, protocol: s.protocol, local_port: s.local_port, description: s.description, disable: flag(s.disable), maxclients: s.maxclients, interface: s.interface })),
        'openvpn-client': all('openvpnClient', (c) => ({
          mode: c.mode, protocol: c.protocol, interface: c.interface, server_addr: c.server_addr, server_port: c.server_port, description: c.description,
          disable: flag(c.disable), auth_user: c.auth_user, tls: Buffer.from(c.tls ?? '').toString('base64'), tls_type: c.tls_type, caref: c.caref, certref: c.certref,
        })),
      },
      ipsec: {
        phase1: all('ipsecPhase1', (p) => ({ iketype: p.iketype, interface: p.interface, 'remote-gateway': p.remote_gateway, lifetime: p.lifetime, descr: p.descr, disabled: flag(p.disabled) })),
        phase2: all('ipsecPhase2', (p) => ({
          ikeid: p.ikeid, mode: p.mode, protocol: p.protocol, descr: p.descr, disabled: flag(p.disabled),
          localid: { type: p.localid_type, address: p.localid_address, netbits: p.localid_netbits },
          remoteid: { type: p.remoteid_type, address: p.remoteid_address, netbits: p.remoteid_netbits },
          'encryption-algorithm-option': p.encryption_algorithm_option?.map((e) => ({ name: e.name, keylen: e.keylen })),
          'hash-algorithm-option': p.hash_algorithm_option, pfsgroup: p.pfsgroup, lifetime: p.lifetime, rekey_time: p.rekey_time, rand_time: p.rand_time,
        })),
      },
      cert: all('certificate', (c) => ({
        refid: c.refid, descr: c.descr, crt: c.crt ? Buffer.from(c.crt).toString('base64') : undefined, csr: c.csr ? Buffer.from(c.csr).toString('base64') : undefined,
      })),
      ca: all('certificateAuthority', (c) => ({ refid: c.refid, descr: c.descr, crt: Buffer.from(c.crt ?? '').toString('base64') })),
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

function problemWith(name, value, { type, required, nullable }) {
  if (value === undefined) return required ? `Field \`${name}\` is required.` : undefined;
  if (value === null) return nullable ? undefined : `Field \`${name}\` cannot be null.`;
  if ((Array.isArray(value) ? 'array' : typeof value) !== type) return `Field \`${name}\` must be of type \`${type}\`.`;
  return required && value.length === 0 ? `Field \`${name}\` cannot be empty.` : undefined;
}

const escapeXml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function render(node) {
  return Object.entries(node)
    .flatMap(([tag, value]) => (Array.isArray(value) ? value : [value]).map((one) => [tag, one]))
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([tag, value]) => `<${tag}>${typeof value === 'object' ? render(value) : escapeXml(value)}</${tag}>`)
    .join('');
}

function json(status, value) {
  return { status, contentType: 'application/json', body: Buffer.from(JSON.stringify({ code: status, ...value })) };
}

const ok = (data) => json(200, { status: 'ok', data });
