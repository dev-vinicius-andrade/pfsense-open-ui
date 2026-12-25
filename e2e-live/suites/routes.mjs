export const id = 'routes';
export const title = 'Pages';

const TABS = ['appearance', 'layout', 'branding', 'scenes', 'dashboard', 'navigation', 'component-defaults', 'custom-widgets', 'packs', 'gallery', 'keyboard', 'toml'];

/** Every route of src/router (a unit test compares the two). `pattern` is set where they differ. */
export const ROUTES = [
  { path: '/', lands: '/dashboard' },
  { path: '/dashboard', panels: ['hero-stats', 'interfaces', 'services'], shows: ['/status/interfaces', '/status/gateways', '/status/services'] },
  { path: '/firewall', panels: ['rule-table'] },
  { path: '/firewall/rules', lands: '/firewall' },
  { path: '/firewall/aliases', shows: ['/firewall/aliases'] },
  { path: '/firewall/schedules', shows: ['/firewall/schedules'] },
  { path: '/firewall/advanced' },
  { path: '/nat', pattern: '/nat/*', panels: ['port-forwards', 'outbound-nat', 'one-to-one-nat'] },
  { path: '/interfaces', panels: ['interface-list'], shows: ['/interfaces'] },
  { path: '/interfaces/new', says: 'Interface not found', gap: 'the page only says "Interface not found"; a new interface cannot be assigned in the UI' },
  { path: '/interfaces/wan/edit', pattern: '/interfaces/:id/edit' },
  { path: '/interfaces/vlans', shows: ['/interface/vlans'] },
  { path: '/interfaces/bridges', shows: ['/interface/bridges'] },
  { path: '/interfaces/gre', shows: ['/interface/gres'] },
  { path: '/interfaces/lagg', shows: ['/interface/laggs'] },
  { path: '/interfaces/groups', shows: ['/interface/groups'] },
  { path: '/interfaces/vips', shows: ['/firewall/virtual_ips'] },
  { path: '/vpn', lands: '/vpn/' },
  { path: '/vpn/wireguard', panels: ['wireguard'], shows: ['/vpn/wireguard/tunnels'] },
  { path: '/vpn/openvpn', panels: ['openvpn'] },
  { path: '/vpn/ipsec', panels: ['ipsec'] },
  { path: '/services', pattern: '/services/*', panels: ['dhcp-server', 'dns-resolver', 'dns-forwarder', 'ntp', 'ssh', 'cron-jobs'] },
  { path: '/services/dhcp-leases', shows: ['/status/dhcp_server/leases'] },
  { path: '/services/dhcp-static-mappings', shows: ['/services/dhcp_server/static_mappings'] },
  { path: '/system', pattern: '/system/*', panels: ['general-setup', 'users', 'certificates', 'firmware', 'packages', 'tunables', 'diagnostics'], shows: ['/users', '/system/certificates', '/system/packages', '/system/tunables'] },
  { path: '/system/routing', panels: ['routing-gateways', 'static-routes'], shows: ['/routing/gateways', '/routing/static_routes'] },
  { path: '/system/arp-table', shows: ['/diagnostics/arp_table'] },
  { path: '/monitoring', pattern: '/monitoring/*', panels: ['gateways', 'traffic-graphs', 'live-logs', 'state-table'], shows: ['/status/gateways'] },
  ...TABS.map((tab) => ({ path: `/ui-preferences?tab=${tab}`, pattern: '/ui-preferences' })),
  { path: '/firewall/uitest-missing', pattern: '/firewall/:slug', missing: true },
  { path: '/vpn/uitest-missing', pattern: '/vpn/:slug', redirects: true },
  { path: '/p/uitest-missing', pattern: '/p/:slug', missing: true },
  { path: '/uitest-missing', pattern: '*', missing: true },
];

/** The text by which an entry of an API list is recognised on the page. */
const NAMES = {
  '/status/interfaces': (i) => i.descr,
  '/status/gateways': (g) => g.name,
  '/status/services': (s) => s.description,
  '/firewall/aliases': (a) => a.name,
  '/firewall/schedules': (s) => s.name,
  '/firewall/virtual_ips': (v) => v.subnet,
  '/interfaces': (i) => i.descr,
  '/interface/vlans': (v) => v.descr || String(v.tag),
  '/interface/bridges': (b) => b.descr || b.members?.join(', '),
  '/interface/laggs': (l) => l.laggif,
  '/interface/gres': (g) => g.greif,
  '/interface/groups': (g) => g.ifname,
  '/users': (u) => u.name,
  '/system/certificates': (c) => c.descr,
  '/system/packages': (p) => p.name,
  '/system/tunables': (x) => x.tunable,
  '/routing/gateways': (g) => g.name,
  '/routing/static_routes': (r) => r.network,
  '/diagnostics/arp_table': (a) => a.ip_address,
  '/status/dhcp_server/leases': (l) => l.ip,
  '/services/dhcp_server/static_mappings': (m) => m.ipaddr,
  '/vpn/wireguard/tunnels': (w) => w.descr || w.name,
};

export async function run(t) {
  for (const route of ROUTES) {
    await t.step(`open ${route.path}`, {}, async () => {
      const from = t.recorded.calls.length;
      await t.ui.open(route.path);
      const text = await t.page.locator('body').innerText();
      if (await t.page.locator('input[type="password"]').first().isVisible().catch(() => false)) {
        if (/sign in/i.test(text)) throw new Error('The app went back to the sign-in page');
      }
      if (route.missing) {
        if (!/not found|does not exist|doesn't exist|404/i.test(text)) throw new Error('An unknown address does not say that the page is missing');
        return 'says that the page does not exist';
      }
      if (route.redirects) {
        if (t.page.url().includes('uitest-missing')) throw new Error('An unknown address is not sent back to the section');
        return 'sent back to the section';
      }
      if (route.gap && text.includes(route.says)) t.gap(route.gap);
      if (/page not found/i.test(text)) throw new Error('The page says it does not exist');
      if (route.lands && !t.page.url().includes(route.lands)) throw new Error(`Expected to land on ${route.lands}`);
      for (const panel of route.panels ?? []) await t.visible(t.ui.panel(panel), `the panel "${panel}"`);
      const errors = await t.page.locator('.MuiAlert-colorError:visible, .MuiAlert-standardError:visible').allInnerTexts();
      if (errors.length > 0) throw new Error(`The page shows an error: ${errors[0].replace(/\s+/g, ' ').slice(0, 200)}`);
      return checkData(route, t.recorded.calls.slice(from), text);
    });
  }
}

/** What the API sent for this page must be on it. */
function checkData(route, calls, text) {
  const page = text.toLowerCase();
  return (route.shows ?? [])
    .map((path) => {
      const call = calls.findLast((one) => one.method === 'GET' && one.path === path && one.status === 200);
      if (!call) throw new Error(`The page did not get ${path} from the API`);
      if (!Array.isArray(call.data)) return `${path}: sample data, not checked`;
      const names = call.data.map(NAMES[path]).filter((name) => typeof name === 'string' && name !== '');
      if (names.length === 0) return `${path}: ${call.data.length === 0 ? 'empty on this box' : 'entries without a name'}`;
      const shown = names.filter((name) => page.includes(name.toLowerCase())).length;
      if (shown === 0) throw new Error(`The API sent ${names.length} entries for ${path}, but the page shows none of them`);
      return `${path}: ${shown} of ${names.length} shown`;
    })
    .join('; ');
}
