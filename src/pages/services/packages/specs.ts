/** The fields of the ACME and HAProxy objects, as the REST API package (2.11.1) models them. */
import type { Field } from '@/components/shared/SpecForm';
import type { FormValues } from '@/api/modules/openui';
import { DNS_COMMON_FIELDS, METHOD_FIELDS, type MethodField } from './acmeMethods';

export interface PackageField extends Field {
  /** Sent as a number, or null when empty. */
  number?: boolean;
  /** Start value of a new object; also what a stored null reads as. */
  init?: string | number | boolean;
  /** Never returned by the API: left empty, the stored value stays. */
  secret?: boolean;
  /** Left empty, null is sent instead of an empty text. */
  nullable?: boolean;
  /** Edited as one entry per line or comma, sent as a list. */
  list?: boolean;
}

type Options = [value: string, label: string][];
const opts = (...values: string[]): Options => values.map((v) => [v, v || 'Default']);
const text = (key: string, label: string, more: Partial<PackageField> = {}): PackageField => ({ key, label, ...more });
const num = (key: string, label: string, more: Partial<PackageField> = {}) => text(key, label, { number: true, ...more });
const check = (key: string, label: string, more: Partial<PackageField> = {}): PackageField => ({ key, label, type: 'check', ...more });
const select = (key: string, label: string, options: Options, more: Partial<PackageField> = {}): PackageField =>
  ({ key, label, type: 'select', options, init: options[0]?.[0] ?? '', ...more });
const lines = (key: string, label: string, more: Partial<PackageField> = {}): PackageField => ({ key, label, type: 'lines', ...more });
const secret = (key: string, label: string, more: Partial<PackageField> = {}): PackageField =>
  ({ key, label, type: 'password', secret: true, ...more });

const is = (key: string, ...values: (string | boolean)[]) => (v: FormValues) => values.includes(v[key] as string);
const isNot = (key: string, value: string) => (v: FormValues) => !!v[key] && v[key] !== value;

// --- Forms to and from the API ---

export function toValues(fields: PackageField[], item: Record<string, unknown> = {}): FormValues {
  return Object.fromEntries(fields.map((f) => {
    const value = f.secret ? undefined : item[f.key];
    if (f.type === 'check') return [f.key, value === undefined || value === null ? f.init === true : value === true];
    if (value === undefined || value === null) return [f.key, value === null ? '' : String(f.init ?? '')];
    return [f.key, Array.isArray(value) ? value.join('\n') : String(value)];
  }));
}

/** The request body: hidden fields are not sent, so the firewall keeps what it has. */
export function toBody(fields: PackageField[], values: FormValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.show && !f.show(values)) continue;
    const value = values[f.key];
    if (f.type === 'check') body[f.key] = value === true;
    else {
      const entered = String(value ?? '');
      if (f.secret && entered === '') continue;
      if (f.list) body[f.key] = entered.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
      else if (f.number) body[f.key] = entered.trim() === '' ? null : Number.isFinite(Number(entered)) ? Number(entered) : entered;
      else if (f.nullable && entered === '') body[f.key] = null;
      // Scripts, keys and advanced options keep their line breaks.
      else body[f.key] = f.type === 'lines' ? entered : entered.trim();
    }
  }
  return body;
}

// --- ACME ---

export const ACME_SERVERS: Options = [
  ['letsencrypt-staging-2', "Let's Encrypt Staging (testing)"],
  ['letsencrypt-production-2', "Let's Encrypt Production"],
  ['zerossl-production', 'ZeroSSL'],
  ['sslcom-rsa-production', 'SSL.com RSA'],
  ['sslcom-ecc-production', 'SSL.com ECC'],
  ['google-staging', 'Google Staging (testing)'],
  ['google-production', 'Google Production'],
  ['actalis', 'Actalis'],
];

export const ACME_SETTINGS: PackageField[] = [
  check('enable', 'Renew certificates automatically (cron entry)'),
  check('writecerts', 'Also write certificates to /conf/acme'),
];

export const ACCOUNT_KEY: PackageField[] = [
  text('name', 'Name', { required: true }),
  text('descr', 'Description'),
  select('acmeserver', 'ACME server', ACME_SERVERS),
  text('email', 'E-mail address'),
  lines('accountkey', 'Account key (PEM)', { secret: true, help: 'Empty creates a new key, or keeps the stored one.' }),
];

export const certificateFields = (accounts: string[]): PackageField[] => [
  text('name', 'Name', { required: true, help: 'Letters, digits, dot, dash and underscore.' }),
  text('descr', 'Description'),
  select('status', 'Status', opts('active', 'disabled')),
  select('acmeaccount', 'Account key', accounts.map((a) => [a, a]), { required: true }),
  select('keylength', 'Private key', opts('2048', '3072', '4096', 'ec-256', 'ec-384', 'custom')),
  lines('keypaste', 'Custom private key (PEM)', { show: is('keylength', 'custom'), help: 'Empty keeps the stored one.', secret: true }),
  text('preferredchain', 'Preferred chain', { nullable: true }),
  check('oscpstaple', 'OCSP stapling'),
  num('dnssleep', 'DNS sleep (seconds)'),
  num('renewafter', 'Renew after (days)', { init: 60 }),
];

export const METHOD_OPTIONS: Options = [
  ['webroot', 'Webroot local folder'], ['webrootftp', 'Webroot over FTP'], ['standalone', 'Standalone HTTP server'],
  ['standalonetls', 'Standalone TLS server'],
  ...Object.keys(METHOD_FIELDS).filter((m) => m.startsWith('dns')).map((m): [string, string] => [m, m]),
];

const NSUPDATE_ALGORITHMS: Options = [
  ['', 'Default'], ['157', 'HMAC-MD5'], ['161', 'HMAC-SHA1'], ['162', 'HMAC-SHA224'], ['163', 'HMAC-SHA256'],
  ['164', 'HMAC-SHA384'], ['165', 'HMAC-SHA512'],
];

const methodField = (show: (method: string) => boolean) => ([key, label, extra]: MethodField): PackageField => {
  const shown = { show: (v: FormValues) => show(String(v.method)) };
  if (key === 'nsupdate_keyalgo') return select(key, label, NSUPDATE_ALGORITHMS, shown);
  if (extra?.check) return check(key, label, shown);
  if (extra?.secret) return secret(key, label, shown);
  return extra?.options ? select(key, label, opts(...extra.options), shown) : text(key, label, shown);
};

/** A domain of a certificate, with the fields of every validation method; only the chosen method's show. */
export const DOMAIN: PackageField[] = [
  text('name', 'Domain name', { required: true }),
  select('status', 'Status', opts('enable', 'disable')),
  select('method', 'Validation method', METHOD_OPTIONS, { required: true }),
  ...Object.entries(METHOD_FIELDS).flatMap(([method, fields]) => fields.map(methodField((m) => m === method))),
  ...DNS_COMMON_FIELDS.map(methodField((m) => m.startsWith('dns'))),
];

export const CERTIFICATE_ACTION: PackageField[] = [
  text('command', 'Command', { required: true }),
  select('method', 'Method', [
    ['shellcommand', 'Shell command'], ['php_command', 'PHP command'], ['servicerestart', 'Restart local service'],
    ['xmlrpcservicerestart', 'Restart remote service'],
  ]),
  select('status', 'Status', opts('active', 'disabled')),
];

// --- HAProxy ---

const LOG_LEVELS = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'];

export const haproxySettingsFields = (carp: Options): PackageField[] => [
  check('enable', 'Enable HAProxy'),
  num('maxconn', 'Maximum connections'),
  num('nbthread', 'Threads', { init: 1 }),
  check('terminate_on_reload', 'Stop old processes at once on reload'),
  text('hard_stop_after', 'Hard stop after', { init: '15m' }),
  select('carpdev', 'Run only while this CARP address is master', [['', 'None'], ...carp], { nullable: true }),
  text('localstatsport', 'Local statistics port', { number: true }),
  num('localstats_refreshtime', 'Statistics refresh (seconds)'),
  num('localstats_sticktable_refreshtime', 'Sticktable page refresh (seconds)'),
  text('remotesyslog', 'Remote syslog host', { help: '/var/run/log logs to this firewall.', nullable: true }),
  select('logfacility', 'Log facility', opts(
    'syslog', 'kern', 'user', 'mail', 'daemon', 'auth', 'lpr', 'news', 'uucp', 'cron', 'auth2', 'ftp', 'ntp', 'audit',
    'cron2', 'local0', 'local1', 'local2', 'local3', 'local4', 'local5', 'local6', 'local7',
  )),
  select('loglevel', 'Log level', opts(...LOG_LEVELS), { init: 'warning' }),
  text('log_send_hostname', 'Hostname sent with logs'),
  num('resolver_retries', 'DNS resolver retries', { init: 3 }),
  text('resolver_timeoutretry', 'DNS retry timeout', { init: '1s' }),
  text('resolver_holdvalid', 'DNS valid answer hold', { init: '1s' }),
  select('email_level', 'E-mail level', [['', 'None'], ...opts(...LOG_LEVELS)]),
  text('email_myhostname', 'E-mail hostname'),
  text('email_from', 'E-mail from'),
  text('email_to', 'E-mail to'),
  select('sslcompatibilitymode', 'SSL compatibility', opts('auto', 'modern', 'intermediate', 'old')),
  num('ssldefaultdhparam', 'DH parameter size', { init: 1024 }),
  lines('advanced', 'Custom global options'),
  check('enablesync', 'Synchronize to the CARP peers'),
];

export const DNS_RESOLVER: PackageField[] = [
  text('name', 'Name', { required: true }), text('server', 'Server', { required: true }), text('port', 'Port', { init: '53' }),
];

export const EMAIL_MAILER: PackageField[] = [
  text('name', 'Name', { required: true }), text('mailserver', 'Mail server', { required: true }),
  text('mailserverport', 'Port', { init: '25' }),
];

const http = is('check_type', 'HTTP');
const checked = isNot('check_type', 'none');
const cookie = is('persist_cookie_enabled', true);
const sticky = isNot('persist_sticky_type', 'none');
const stickCookie = is('persist_sticky_type', 'stick_cookie_value', 'stick_rdp_cookie');
const stats = is('stats_enabled', true);
const uri = is('balance', 'uri');

export const BACKEND: PackageField[] = [
  text('name', 'Name', { required: true }),
  select('balance', 'Load balancing', [['', 'None'], ...opts('roundrobin', 'static-rr', 'leastconn', 'source', 'uri')]),
  num('balance_urilen', 'URI length', { show: uri }),
  num('balance_uridepth', 'URI depth', { show: uri }),
  check('balance_uriwhole', 'Hash the whole URI', { show: uri }),
  num('connection_timeout', 'Connection timeout (ms)', { init: 30000 }),
  num('server_timeout', 'Server timeout (ms)', { init: 30000 }),
  num('retries', 'Retries'),
  select('check_type', 'Health check', opts('none', 'Basic', 'HTTP', 'LDAP', 'MySQL', 'PostgreSQL', 'Redis', 'SMTP', 'ESMTP', 'SSL')),
  num('checkinter', 'Check interval (ms)', { show: checked }),
  check('log_health_checks', 'Log health check changes', { show: checked }),
  select('httpcheck_method', 'HTTP check method', opts('OPTIONS', 'HEAD', 'GET', 'POST', 'PUT', 'DELETE', 'TRACE'), { show: http }),
  text('monitor_uri', 'Check URI', { show: http, init: '/' }),
  text('monitor_httpversion', 'Check HTTP version', { show: http, init: 'HTTP/1.0' }),
  text('monitor_username', 'Check user name', { show: is('check_type', 'MySQL', 'PostgreSQL') }),
  text('monitor_domain', 'Check domain', { show: is('check_type', 'SMTP', 'ESMTP') }),
  check('agent_checks', 'Agent checks'),
  text('agent_port', 'Agent port', { number: true, show: is('agent_checks', true) }),
  num('agent_inter', 'Agent interval (ms)', { show: is('agent_checks', true), init: 2000 }),
  check('persist_cookie_enabled', 'Cookie persistence'),
  text('persist_cookie_name', 'Cookie name', { show: cookie }),
  select('persist_cookie_mode', 'Cookie mode', opts(
    'passive', 'passive-silent', 'reset', 'set', 'set-silent', 'insert-only', 'insert-only-silent', 'session-prefix',
    'passive-session-prefix',
  ), { show: cookie }),
  check('persist_cookie_cachable', 'Cookie cacheable', { show: cookie }),
  check('persist_cookie_postonly', 'Cookie on POST only', { show: cookie }),
  check('persist_cookie_httponly', 'HttpOnly cookie', { show: cookie }),
  check('persist_cookie_secure', 'Secure cookie', { show: cookie }),
  num('haproxy_cookie_maxidle', 'Cookie maximum idle (seconds)', { show: cookie }),
  num('haproxy_cookie_maxlife', 'Cookie maximum life (seconds)', { show: cookie }),
  lines('haproxy_cookie_domains', 'Cookie domains', { show: cookie, list: true }),
  text('haproxy_cookie_dynamic_cookie_key', 'Dynamic cookie key', { show: cookie }),
  select('persist_sticky_type', 'Sticky table', opts(
    'none', 'stick_sslsessionid', 'stick_sourceipv4', 'stick_sourceipv6', 'stick_cookie_value', 'stick_rdp_cookie',
  )),
  text('persist_stick_expire', 'Sticky entry expiry', { show: sticky }),
  text('persist_stick_tablesize', 'Sticky table size', { show: sticky }),
  text('persist_stick_cookiename', 'Sticky cookie name', { show: stickCookie }),
  num('persist_stick_length', 'Sticky value length', { show: stickCookie }),
  select('email_level', 'E-mail level', [['', 'Global setting'], ...opts('dontlog', ...LOG_LEVELS)]),
  text('email_to', 'E-mail to'),
  check('stats_enabled', 'Statistics page'),
  text('stats_uri', 'Statistics URI', { show: stats }),
  lines('stats_scope', 'Statistics scope', { show: stats, list: true }),
  text('stats_realm', 'Statistics realm', { show: stats }),
  text('stats_username', 'Statistics user name', { show: stats }),
  secret('stats_password', 'Statistics password', { show: stats, help: 'Empty keeps the stored one.' }),
  text('stats_admin', 'Statistics admin condition', { show: stats }),
  text('stats_node', 'Statistics node name', { show: stats }),
  text('stats_desc', 'Statistics description', { show: stats }),
  num('stats_refresh', 'Statistics refresh (seconds)', { show: stats, init: 10 }),
  num('strict_transport_security', 'HSTS max age (seconds)'),
  check('cookie_attribute_secure', 'Add the Secure attribute to cookies'),
  check('transparent_clientip', 'Transparent client IP'),
  text('transparent_interface', 'Transparent interface', { show: is('transparent_clientip', true), help: 'Such as lan or opt1.', nullable: true }),
  text('advanced', 'Custom options for every server'),
  lines('advanced_backend', 'Custom backend options'),
];

export const SERVER: PackageField[] = [
  text('name', 'Name', { required: true }),
  select('status', 'Mode', opts('active', 'backup', 'disabled', 'inactive')),
  text('address', 'Address', { required: true }),
  text('port', 'Port', { required: true }),
  num('weight', 'Weight', { init: 1 }),
  check('ssl', 'Encrypt to the server (SSL)'),
  check('sslserververify', 'Verify the server certificate'),
  text('advanced', 'Custom server options'),
];

const HTTP_EXPRESSIONS = [
  'host_starts_with', 'host_ends_with', 'host_matches', 'host_regex', 'host_contains', 'path_starts_with', 'path_ends_with',
  'path_matches', 'path_regex', 'path_contains', 'path_dir', 'url_parameter', 'ssl_c_verify_code', 'ssl_c_verify',
  'ssl_c_ca_commonname', 'source_ip', 'backendservercount', 'custom',
];
/** A frontend only takes the expressions of its type. */
export const EXPRESSIONS: Record<string, string[]> = {
  http: HTTP_EXPRESSIONS,
  https: ['source_ip', 'backendservercount', 'ssl_sni_matches', 'ssl_sni_contains', 'ssl_sni_starts_with', 'ssl_sni_ends_with', 'ssl_sni_regex', 'custom'],
  tcp: ['source_ip', 'backendservercount', 'traffic_is_http', 'traffic_is_ssl', 'custom'],
};
const ALL_EXPRESSIONS = [...new Set(Object.values(EXPRESSIONS).flat())];

export const aclFields = (expressions: string[] = ALL_EXPRESSIONS): PackageField[] => [
  text('name', 'Name', { required: true }),
  select('expression', 'Expression', opts(...expressions)),
  text('value', 'Value'),
  check('casesensitive', 'Case sensitive'),
  check('not', 'Not (negate)'),
];

const RULE_ACTIONS = [
  'custom', 'http-request_allow', 'http-request_deny', 'http-request_tarpit', 'http-request_auth', 'http-request_redirect',
  'http-request_lua', 'http-request_use-service', 'http-request_add-header', 'http-request_set-header',
  'http-request_del-header', 'http-request_replace-header', 'http-request_replace-path', 'http-request_replace-value',
  'http-request_set-method', 'http-request_set-path', 'http-request_set-query', 'http-request_set-uri',
  'http-response_allow', 'http-response_deny', 'http-response_lua', 'http-response_add-header', 'http-response_set-header',
  'http-response_del-header', 'http-response_replace-header', 'http-response_replace-value', 'http-response_set-status',
  'http-after-response_add-header', 'http-after-response_set-header', 'http-after-response_del-header',
  'http-after-response_replace-header', 'http-after-response_replace-value', 'http-after-response_set-status',
  'tcp-request_connection_accept', 'tcp-request_connection_reject', 'tcp-request_content_accept',
  'tcp-request_content_reject', 'tcp-request_content_lua', 'tcp-request_content_use-service',
  'tcp-response_content_accept', 'tcp-response_content_close', 'tcp-response_content_reject', 'tcp-response_content_lua',
];
const headers = ['http-request', 'http-response', 'http-after-response'];
const each = (suffix: string) => headers.map((h) => `${h}_${suffix}`);
const action = (...values: string[]) => ({ show: is('action', ...values), required: true });

/** Actions of a frontend (which picks a backend) or of a backend (which picks a server). */
export function actionFields(owner: 'frontend' | 'backend'): PackageField[] {
  const [use, target, label] = owner === 'frontend' ? ['use_backend', 'backend', 'Backend'] : ['use_server', 'server', 'Server'];
  return [
    select('action', 'Action', opts(use, ...RULE_ACTIONS)),
    text('acl', 'Condition (ACL names)', { required: true }),
    text(target, label, action(use)),
    text('customaction', 'Custom action', action('custom')),
    text('deny_status', 'Deny status', action('http-request_deny', 'http-request_tarpit')),
    text('realm', 'Realm', action('http-request_auth')),
    text('rule', 'Redirect rule', action('http-request_redirect')),
    text('lua_function', 'Lua function', action(
      'http-request_lua', 'http-request_use-service', 'http-response_lua', 'tcp-request_content_lua',
      'tcp-request_content_use-service', 'tcp-response_content_lua',
    )),
    text('name', 'Header name', action(...each('add-header'), ...each('set-header'), ...each('del-header'), ...each('replace-header'), ...each('replace-value'))),
    text('fmt', 'Format', action(
      ...each('add-header'), ...each('set-header'), 'http-request_set-method', 'http-request_set-path',
      'http-request_set-query', 'http-request_set-uri',
    )),
    text('find', 'Find (regular expression)', action(...each('replace-header'), ...each('replace-value'), 'http-request_replace-path')),
    text('replace', 'Replace with', action(...each('replace-header'), ...each('replace-value'), 'http-request_replace-path')),
    text('path', 'Path', action('http-request_replace-path')),
    text('status', 'Status code', action('http-response_set-status', 'http-after-response_set-status')),
    text('reason', 'Reason', action('http-response_set-status', 'http-after-response_set-status')),
  ];
}

export const frontendFields = (backends: string[], certificates: Options): PackageField[] => [
  text('name', 'Name', { required: true }),
  text('descr', 'Description'),
  select('status', 'Status', opts('active', 'disabled')),
  select('type', 'Type', [['http', 'HTTP / HTTPS (offloading)'], ['https', 'SSL / HTTPS (TCP mode)'], ['tcp', 'TCP']]),
  select('backend_serverpool', 'Default backend', [['', 'None'], ...backends.map((b): [string, string] => [b, b])], { nullable: true }),
  select('ssloffloadcert', 'SSL offloading certificate', [['', 'None'], ...certificates], { nullable: true }),
  num('max_connections', 'Maximum connections'),
  num('client_timeout', 'Client timeout (ms)', { init: 30000 }),
  select('httpclose', 'Connection closing', opts('http-keep-alive', 'http-tunnel', 'httpclose', 'http-server-close', 'forceclose')),
  check('forwardfor', 'Add the X-Forwarded-For header', { show: is('type', 'http') }),
  check('socket_stats', 'Statistics per socket'),
  check('dontlognull', 'Do not log empty connections'),
  check('dontlog_normal', 'Log only errors'),
  check('log_separate_errors', 'Log errors at a higher level'),
  check('log_detailed', 'Detailed log'),
  text('advanced_bind', 'Custom bind options', { nullable: true }),
  lines('advanced', 'Custom frontend options'),
];

export const addressFields = (interfaces: Options): PackageField[] => [
  select('extaddr', 'Listen address', [
    ['any_ipv4', 'Any IPv4'], ['any_ipv6', 'Any IPv6'], ['localhost_ipv4', 'Localhost IPv4'], ['localhost_ipv6', 'Localhost IPv6'],
    ...interfaces, ['custom', 'Custom'],
  ]),
  text('extaddr_custom', 'Custom address', { show: is('extaddr', 'custom'), required: true }),
  text('extaddr_port', 'Port', { number: true }),
  check('extaddr_ssl', 'SSL offloading'),
  text('extaddr_advanced', 'Custom options'),
];

export const frontendCertificateFields = (certificates: Options): PackageField[] => [
  select('ssl_certificate', 'Certificate', certificates),
];

export const errorFileFields = (files: string[]): PackageField[] => [
  num('errorcode', 'Status code', { required: true, init: 503 }),
  select('errorfile', 'File', files.map((f) => [f, f]), { required: true }),
];

export const FILE: PackageField[] = [
  text('name', 'Name', { required: true, help: 'Starts with a letter.' }),
  select('type', 'Type', [['', 'Error page or other'], ['luascript', 'Lua script'], ['writetodisk', 'Write to disk']], { nullable: true }),
  lines('content', 'Content', { required: true }),
];
