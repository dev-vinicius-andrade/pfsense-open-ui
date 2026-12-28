/** Which fields each Dynamic DNS provider takes, as the script of pfSense's edit page shows and hides them. */

export type ProviderField =
  | 'domainname' | 'resultmatch' | 'updateurl' | 'requestif' | 'curl_ipresolve_v4' | 'curl_ssl_verifypeer'
  | 'username' | 'host' | 'mx' | 'wildcard' | 'proxied' | 'zoneid' | 'ttl' | 'maxcacheage';

const SHOWN_BY_DEFAULT: ProviderField[] = ['username', 'host', 'mx', 'wildcard'];

interface Rule {
  types: string[];
  show?: ProviderField[];
  hide?: ProviderField[];
}

const v6 = (...names: string[]) => names.flatMap((name) => [name, `${name}-v6`]);

const RULES: Rule[] = [
  {
    types: v6('custom'),
    show: ['resultmatch', 'updateurl', 'requestif', 'curl_ipresolve_v4', 'curl_ssl_verifypeer', 'maxcacheage'],
    hide: ['host', 'mx', 'wildcard'],
  },
  { types: ['azure', 'azurev6'], show: ['zoneid', 'ttl'], hide: ['mx', 'wildcard'] },
  { types: v6('cloudflare'), show: ['domainname', 'proxied', 'ttl'], hide: ['mx', 'wildcard'] },
  { types: ['cloudns'], show: ['domainname', 'ttl'] },
  { types: v6('desec'), hide: ['username', 'mx'] },
  {
    types: v6('digitalocean', 'gandi-livedns', 'yandex'),
    show: ['domainname', 'ttl'],
    hide: ['username', 'mx', 'wildcard'],
  },
  { types: v6('dnsimple'), show: ['curl_ssl_verifypeer', 'zoneid', 'ttl'] },
  { types: [...v6('domeneshop', 'dreamhost', 'nicru'), 'dyfi'], hide: ['mx', 'wildcard'] },
  {
    types: v6('godaddy', 'linode', 'luadns', 'name.com', 'onecom', 'porkbun'),
    show: ['domainname', 'ttl'],
    hide: ['mx', 'wildcard'],
  },
  { types: ['gratisdns', 'hover', 'namecheap'], show: ['domainname'] },
  { types: v6('mythicbeasts'), show: ['domainname'], hide: ['mx', 'wildcard'] },
  { types: v6('route53'), show: ['curl_ssl_verifypeer', 'zoneid', 'ttl'], hide: ['mx', 'wildcard'] },
  { types: ['strato', 'dnsmadeeasy'], hide: ['mx', 'wildcard'] },
];

export function providerFields(type: string): Set<ProviderField> {
  const fields = new Set(SHOWN_BY_DEFAULT);
  const rule = RULES.find((r) => r.types.includes(type));
  rule?.show?.forEach((f) => fields.add(f));
  rule?.hide?.forEach((f) => fields.delete(f));
  return fields;
}

/** Providers that need no username. */
const NO_USERNAME = new Set([
  ...v6('cloudflare', 'desec', 'digitalocean', 'freedns', 'freedns2', 'gandi-livedns', 'linode', 'yandex'),
  'dnsmadeeasy', 'namecheap', 'dnsexit', 'custom', 'custom-v6',
]);

export const needsUsername = (type: string) => !NO_USERNAME.has(type);

/** What the provider expects in a field, from the help texts of pfSense's page. */
const HINTS: Record<string, { host?: string; username?: string; password?: string; zoneid?: string }> = {
  azure: { username: 'Azure AD application ID', password: 'Client secret of the AD application', zoneid: 'Resource ID of the DNS zone' },
  cloudflare: { host: '@ for the domain itself', username: 'Email for a Global API key, or Zone ID for an API token (optional)', password: 'Global API key or API token with DNS edit permission' },
  desec: { host: 'The full name', password: 'API token' },
  digitalocean: { password: 'API token' },
  dnsexit: { password: 'API key' },
  dnsimple: { host: 'Only the domain name', username: 'User account ID (after /a/ in the URL)', password: 'API token', zoneid: 'Record ID to update' },
  dnsmadeeasy: { host: 'Dynamic DNS ID, not the hostname', password: 'Dynamic DNS password' },
  domeneshop: { username: 'API token', password: 'API secret' },
  dreamhost: { username: 'A value for the DNS record comment', password: 'API key' },
  freedns: { password: 'The token FreeDNS gives (after update.php?)' },
  freedns2: { password: 'The token FreeDNS gives (after u/)' },
  'gandi-livedns': { password: 'Personal access token' },
  glesys: { host: 'Record ID', username: 'API user', password: 'API key' },
  godaddy: { username: 'API key', password: 'API secret' },
  'he-net-tunnelbroker': { host: 'Tunnel ID' },
  linode: { password: 'Personal access token' },
  luadns: { username: 'Account email', password: 'API key' },
  'name.com': { host: '@ for the domain itself', password: 'API token' },
  noip: { username: 'For group authentication, write # instead of :' },
  porkbun: { host: '@ for the domain itself', username: 'API key', password: 'API secret' },
  route53: { username: 'Access key ID', password: 'Secret access key', zoneid: 'AWS zone ID' },
  yandex: { password: 'Yandex PDD token' },
  custom: { username: 'For HTTP authentication (optional)', password: 'For HTTP authentication (optional)' },
};

export const providerHints = (type: string) => HINTS[type.replace(/-?v6$/, '')] ?? {};
