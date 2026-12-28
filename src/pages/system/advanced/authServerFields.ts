import type { Values } from '@/api/modules/systemSettings';
import { inSection, num, pick, secret, sw, text, type Field, type Option } from './fields';

const ldap = (v: Values) => v.type === 'ldap';
const radius = (v: Values) => v.type === 'radius';

export const AUTH_SERVER_DEFAULTS: Values = {
  type: 'ldap', name: '', host: '', ldap_port: '389', ldap_urltype: 'Standard TCP', ldap_protver: '3', ldap_timeout: '25',
  ldap_caref: 'global', ldap_scope: 'subtree', ldap_basedn: '', ldap_authcn: '', ldap_extended_enabled: false,
  ldap_extended_query: '', ldap_binddn: '', ldap_bindpw: '', ldap_attr_user: 'cn', ldap_attr_group: 'cn',
  ldap_attr_member: 'member', ldap_rfc2307: false, ldap_rfc2307_userdn: false, ldap_attr_groupobj: 'posixGroup',
  ldap_pam_groupdn: '', ldap_utf8: false, ldap_nostrip_at: false, ldap_allow_unauthenticated: true,
  radius_secret: '', radius_protocol: 'MSCHAPv2', radius_auth_port: '1812', radius_acct_port: '1813', radius_timeout: '5',
  radius_nasip_attribute: 'wan',
};

export function authServerFields(authorities: Option[], interfaces: Option[], editing: boolean): Field[] {
  return [
    ...(editing ? [] : [
      pick('type', 'Type', [['ldap', 'LDAP'], ['radius', 'RADIUS']]),
      text('name', 'Name', { help: 'Cannot be changed later.' }),
    ]),
    text('host', 'Host name or IP address'),
    ...inSection('LDAP', [
      text('ldap_port', 'Port'),
      pick('ldap_urltype', 'Transport', [['Standard TCP', 'Standard TCP'], ['STARTTLS Encrypt', 'STARTTLS'], ['SSL/TLS Encrypted', 'SSL/TLS']]),
      pick('ldap_caref', 'Certificate authority', [['global', 'Global root CA list'], ...authorities], { when: (v) => ldap(v) && v.ldap_urltype !== 'Standard TCP' }),
      pick('ldap_protver', 'Protocol version', [['3', '3'], ['2', '2']], { numeric: true }),
      num('ldap_timeout', 'Timeout (seconds)', { numeric: true }),
      pick('ldap_scope', 'Search scope', [['one', 'One level'], ['subtree', 'Entire subtree']]),
      text('ldap_basedn', 'Base DN'),
      text('ldap_authcn', 'Authentication containers'),
      sw('ldap_extended_enabled', 'Extended query'),
      text('ldap_extended_query', 'Extended query filter', { when: (v) => ldap(v) && v.ldap_extended_enabled === true }),
      text('ldap_binddn', 'Bind DN', { help: 'Blank to bind anonymously.' }),
      secret('ldap_bindpw', 'Bind password', { when: (v) => ldap(v) && Boolean(v.ldap_binddn) }),
      text('ldap_attr_user', 'User attribute'),
      text('ldap_attr_group', 'Group attribute'),
      text('ldap_attr_member', 'Member attribute'),
      sw('ldap_rfc2307', 'RFC 2307 groups'),
      sw('ldap_rfc2307_userdn', 'RFC 2307 user DN', { when: (v) => ldap(v) && v.ldap_rfc2307 === true }),
      text('ldap_attr_groupobj', 'Group object class', { when: (v) => ldap(v) && v.ldap_rfc2307 === true }),
      text('ldap_pam_groupdn', 'Shell authentication group DN'),
      sw('ldap_utf8', 'UTF-8 encode parameters'),
      sw('ldap_nostrip_at', 'Keep the part after @ in user names'),
      sw('ldap_allow_unauthenticated', 'Allow unauthenticated bind'),
    ]).map((f) => ({ ...f, when: f.when ?? ldap })),
    ...inSection('RADIUS', [
      secret('radius_secret', 'Shared secret'),
      pick('radius_protocol', 'Protocol', ['MSCHAPv2', 'MSCHAPv1', 'CHAP_MD5', 'PAP'].map((v): Option => [v, v])),
      text('radius_auth_port', 'Authentication port'),
      text('radius_acct_port', 'Accounting port'),
      num('radius_timeout', 'Timeout (seconds)', { numeric: true }),
      pick('radius_nasip_attribute', 'NAS IP address', interfaces),
    ]).map((f) => ({ ...f, when: radius })),
  ];
}

/** The body of a POST or PATCH: the shown fields only, typed for the API; blank secrets are left out. */
export function authServerBody(fields: Field[], values: Values): Values {
  return Object.fromEntries(
    fields
      .filter((f) => (!f.when || f.when(values)) && !(f.type === 'password' && !values[f.name]))
      .map((f) => {
        const value = values[f.name];
        if (f.name === 'ldap_binddn' && !value) return [f.name, null];
        if ((f.name === 'radius_auth_port' || f.name === 'radius_acct_port') && !value) return [f.name, null];
        return [f.name, f.numeric ? Number(value) : value];
      }),
  );
}
