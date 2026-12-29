/**
 * Demo and mock answers for `/services/acme/*` and `/services/haproxy/*` of the REST API package. The same file is
 * copied to `docker/mock-api/src/`.
 */

type Row = Record<string, unknown>;
type Fail = (status: number, message: string) => Error;

/** Never returned, like the fields the API marks sensitive or write-only. */
const SECRET = /(password|secret|token|_key|apikey|keypaste|accountkey)$/i;

interface Kind {
  list: string;
  /** The nested list inside each object of `list`. */
  child?: string;
  required: string[];
  unique?: boolean;
  init?: Row;
}

const acl = (list: string, child: string): Kind => ({ list, child, required: ['name', 'expression'] });
const rule = (list: string, child: string): Kind => ({ list, child, required: ['action', 'acl'] });
const errorFile = (list: string, child: string): Kind => ({ list, child, required: ['errorcode', 'errorfile'] });

const KINDS: Record<string, Kind> = {
  'acme/account_key': { list: 'account_keys', required: ['name', 'acmeserver'], unique: true },
  'acme/certificate': {
    list: 'certificates', required: ['name', 'acmeaccount', 'a_domainlist'], unique: true,
    init: { status: 'active', a_actionlist: [] },
  },
  'acme/certificate/domain': { list: 'certificates', child: 'a_domainlist', required: ['name', 'method'], unique: true },
  'acme/certificate/action': { list: 'certificates', child: 'a_actionlist', required: ['command', 'method'] },
  'haproxy/frontend': {
    list: 'frontends', required: ['name', 'type'], unique: true,
    init: { status: 'active', a_extaddr: [], ha_acls: [], a_actionitems: [], ha_certificates: [], a_errorfiles: [] },
  },
  'haproxy/frontend/address': { list: 'frontends', child: 'a_extaddr', required: ['extaddr'] },
  'haproxy/frontend/acl': acl('frontends', 'ha_acls'),
  'haproxy/frontend/action': rule('frontends', 'a_actionitems'),
  'haproxy/frontend/certificate': { list: 'frontends', child: 'ha_certificates', required: [] },
  'haproxy/frontend/error_file': errorFile('frontends', 'a_errorfiles'),
  'haproxy/backend': {
    list: 'backends', required: ['name'], unique: true,
    init: { balance: '', check_type: 'none', servers: [], acls: [], actions: [], errorfiles: [] },
  },
  'haproxy/backend/server': { list: 'backends', child: 'servers', required: ['name', 'address', 'port'], unique: true },
  'haproxy/backend/acl': acl('backends', 'acls'),
  'haproxy/backend/action': rule('backends', 'actions'),
  'haproxy/backend/error_file': errorFile('backends', 'errorfiles'),
  'haproxy/file': { list: 'files', required: ['name', 'content'], unique: true },
  'haproxy/settings/dns_resolver': { list: '', child: 'dns_resolvers', required: ['name', 'server'], unique: true },
  'haproxy/settings/email_mailer': { list: '', child: 'email_mailers', required: ['name', 'mailserver'], unique: true },
};

const seed = () => ({
  lists: {
    account_keys: [{ name: 'demo-staging', descr: 'Demo account', email: 'admin@example.com', acmeserver: 'letsencrypt-staging-2', accountkey: 'stored' }],
    certificates: [{
      name: 'fw.example.com', descr: 'Web interface', status: 'active', acmeaccount: 'demo-staging', keylength: '2048',
      renewafter: 60, oscpstaple: false,
      a_domainlist: [{ name: 'fw.example.com', status: 'enable', method: 'dns_cf', cf_token: 'stored' }],
      a_actionlist: [{ command: '/etc/rc.restart_webgui', method: 'shellcommand', status: 'active' }],
    }],
    frontends: [{
      name: 'web-https', descr: 'Public web', status: 'active', type: 'http', backend_serverpool: 'web', forwardfor: true,
      a_extaddr: [{ extaddr: 'wan_ipv4', extaddr_port: '443', extaddr_ssl: true }],
      ha_acls: [{ name: 'is_api', expression: 'path_starts_with', value: '/api', casesensitive: false, not: false }],
      a_actionitems: [], ha_certificates: [], a_errorfiles: [],
    }],
    backends: [{
      name: 'web', balance: 'roundrobin', check_type: 'HTTP', acls: [], actions: [], errorfiles: [],
      servers: [
        { name: 'web1', status: 'active', address: '192.168.1.10', port: '80', weight: 1, ssl: false },
        { name: 'web2', status: 'backup', address: '192.168.1.11', port: '80', weight: 1, ssl: false },
      ],
    }],
    files: [],
  } as Record<string, Row[]>,
  settings: {
    acme: { enable: true, writecerts: false } as Row,
    haproxy: { enable: true, maxconn: 1000, nbthread: 1, loglevel: 'warning', dns_resolvers: [], email_mailers: [] } as Row,
  },
});

export function createAcmeHaproxy(fail: Fail, installed: () => string[]) {
  const state = seed();
  const issued: Record<string, Row> = {};
  const renewed: Record<string, Row> = {};
  const registered: Record<string, string> = {};
  let pending = false;

  const visible = (value: unknown, index?: number, parent?: number): unknown => {
    if (Array.isArray(value)) return value.map((v, i) => visible(v, i, parent));
    if (!value || typeof value !== 'object') return value;
    const entries = Object.entries(value as Row)
      .filter(([name]) => !SECRET.test(name))
      .map(([name, v]) => [name, Array.isArray(v) ? visible(v, undefined, index) : v]);
    return { ...(parent === undefined ? {} : { parent_id: parent }), ...(index === undefined ? {} : { id: index }), ...Object.fromEntries(entries) };
  };

  const at = (rows: Row[], id: unknown): number => {
    const index = Number(id);
    if (id === undefined || id === '' || !rows[index]) throw fail(404, `Object with ID \`${String(id)}\` does not exist.`);
    return index;
  };

  const write = (kind: Kind, method: string, params: Row): Row => {
    const { id, parent_id: parentId, ...values } = params;
    let rows: Row[];
    if (!kind.child) rows = state.lists[kind.list];
    else {
      const owner = kind.list ? state.lists[kind.list][at(state.lists[kind.list], parentId)] : state.settings.haproxy;
      rows = (owner[kind.child] ??= []) as Row[];
    }
    const index = method === 'POST' ? rows.length : at(rows, id);
    if (method === 'GET') return visible(rows[index], index) as Row;
    if (method === 'DELETE') {
      if (kind.child === 'a_domainlist' && rows.length === 1) throw fail(400, 'A certificate needs at least one domain.');
      return visible(rows.splice(index, 1)[0], index) as Row;
    }
    const next: Row = { ...(method === 'POST' ? structuredClone(kind.init ?? {}) : rows[index]), ...values };
    for (const name of kind.required) {
      const value = next[name];
      if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) {
        throw fail(400, `Field \`${name}\` is required.`);
      }
    }
    if (kind.unique && rows.some((r, i) => i !== index && r.name === next.name)) throw fail(400, 'Field `name` must be unique.');
    rows[index] = next;
    return visible(next, index) as Row;
  };

  const run = (method: string, path: string, params: Row): unknown => {
    const [, area, rest] = /^\/services\/(acme|haproxy)\/(.+)$/.exec(path)!;
    const name = `pfSense-pkg-${area}`;
    if (!installed().includes(name)) throw fail(404, `The requested action requires the '${name}' package but it is not installed.`);
    const key = `${area}/${rest}`;

    if (rest === 'apply') {
      if (method === 'POST') pending = false;
      return { applied: !pending };
    }
    if (rest === 'settings') {
      const settings = state.settings[area as 'acme' | 'haproxy'];
      if (method === 'PATCH') {
        Object.assign(settings, params);
        if (area === 'haproxy') pending = true;
      }
      return visible(settings);
    }
    const certificates = state.lists.certificates;
    if (rest === 'account_key/register' || rest === 'certificate/issue' || rest === 'certificate/renew') {
      const target = String(params.name ?? params.certificate);
      const known = rest === 'account_key/register' ? state.lists.account_keys : certificates;
      if (!known.some((r) => r.name === target)) throw fail(400, `Could not locate \`${target}\`.`);
      if (rest === 'account_key/register') registered[target] = 'registered';
      else {
        (rest === 'certificate/issue' ? issued : renewed)[target] = {
          status: 'completed', last_updated: Math.floor(Date.now() / 1000), result_log: `Demo mode: nothing was requested for ${target}.`,
        };
      }
      return { ...params, status: 'pending' };
    }
    if (rest === 'account_key/registrations') {
      return state.lists.account_keys.map((k, id) => ({ id, name: k.name, status: registered[String(k.name)] ?? 'unknown' }));
    }
    if (rest === 'certificate/issuances' || rest === 'certificate/renewals') {
      const runs = rest === 'certificate/issuances' ? issued : renewed;
      return certificates.map((c, id) => ({
        id, certificate: c.name, ...(runs[String(c.name)] ?? { status: null, last_updated: null, result_log: null }),
      }));
    }
    const list = state.lists[rest];
    if (list) return visible(list);
    const kind = KINDS[key];
    if (!kind) return undefined;
    const written = write(kind, method, params);
    if (area === 'haproxy' && method !== 'GET') pending = true;
    return written;
  };

  /** The answer's data, or undefined when the path is not one of these packages'. */
  return (method: string, path: string, params: Row): unknown =>
    (/^\/services\/(acme|haproxy)\//.test(path) ? run(method, path, params) : undefined);
}
