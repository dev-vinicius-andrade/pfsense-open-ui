/** The steps of System > Setup Wizard, as fields of `system/wizard`. */
import type { FormValues } from '@/api/modules/openui';
import type { Field } from '@/components/shared/SpecForm';

export type WizardState = FormValues & {
  timezones: string[];
  has_wan: boolean;
  has_lan: boolean;
  has_ppp_password: boolean;
};

const BITS = (from: number, to: number): [string, string][] =>
  Array.from({ length: from - to + 1 }, (_, i) => [String(from - i), `/${from - i}`]);

const type = (...types: string[]) => (values: FormValues) => types.includes(String(values.wan_type));

export function wizardSteps(state: WizardState): { title: string; intro?: string; fields: Field[] }[] {
  const wan: Field[] = [
    {
      key: 'wan_type', label: 'Configuration type', type: 'select',
      options: [['keep', 'Leave WAN as it is'], ['static', 'Static'], ['dhcp', 'DHCP'], ['pppoe', 'PPPoE'], ['pptp', 'PPTP']],
    },
    { key: 'spoofmac', label: 'MAC address', show: type('static', 'dhcp', 'pppoe', 'pptp') },
    { key: 'mtu', label: 'MTU', show: type('static', 'dhcp', 'pppoe', 'pptp') },
    { key: 'mss', label: 'MSS', show: type('static', 'dhcp', 'pppoe', 'pptp') },
    { key: 'wan_ipaddr', label: 'IP address', show: type('static') },
    { key: 'wan_subnet', label: 'Subnet mask', type: 'select', options: BITS(32, 1), show: type('static') },
    { key: 'wan_gateway', label: 'Upstream gateway', show: type('static') },
    { key: 'dhcphostname', label: 'DHCP hostname', show: type('dhcp') },
    { key: 'ppp_username', label: 'Username', show: type('pppoe', 'pptp') },
    {
      key: 'ppp_password', label: 'Password', type: 'password', show: type('pppoe', 'pptp'),
      help: state.has_ppp_password ? 'Leave empty to keep the stored password.' : undefined,
    },
    { key: 'pppoe_provider', label: 'PPPoE service name', show: type('pppoe') },
    { key: 'pptp_localip', label: 'PPTP local IP address', show: type('pptp') },
    { key: 'pptp_subnet', label: 'PPTP local subnet', type: 'select', options: BITS(32, 1), show: type('pptp') },
    { key: 'pptp_remote', label: 'PPTP remote IP address', show: type('pptp') },
    { key: 'ppp_ondemand', label: 'Dial on demand', type: 'check', show: type('pppoe', 'pptp') },
    { key: 'ppp_idletimeout', label: 'Idle timeout (seconds)', show: type('pppoe', 'pptp') },
    { key: 'blockpriv', label: 'Block private networks from entering via WAN', type: 'check', show: type('static', 'dhcp', 'pppoe', 'pptp') },
    { key: 'blockbogons', label: 'Block bogon networks from entering via WAN', type: 'check', show: type('static', 'dhcp', 'pppoe', 'pptp') },
  ];
  return [
    {
      title: 'General information',
      fields: [
        { key: 'hostname', label: 'Hostname', required: true },
        { key: 'domain', label: 'Domain', required: true },
        { key: 'dns1', label: 'Primary DNS server' },
        { key: 'dns2', label: 'Secondary DNS server' },
        { key: 'dnsallowoverride', label: 'Allow DHCP or PPP on WAN to override the DNS servers', type: 'check' },
      ],
    },
    {
      title: 'Time server',
      fields: [
        { key: 'timeserver', label: 'Time server hostname', help: 'Separate several with spaces.' },
        { key: 'timezone', label: 'Timezone', type: 'select', options: state.timezones.map((z) => [z, z]) },
      ],
    },
    ...(state.has_wan ? [{ title: 'WAN interface', fields: wan }] : []),
    ...(state.has_lan ? [{
      title: 'LAN interface',
      intro: 'If you change the LAN address, this page stops responding: open the new address afterwards. The DHCP range is moved into the new subnet when it no longer fits.',
      fields: [
        { key: 'lan_ipaddr', label: 'LAN IP address' },
        { key: 'lan_subnet', label: 'Subnet mask', type: 'select' as const, options: BITS(31, 1) },
      ],
    }] : []),
    {
      title: 'Admin password',
      intro: 'Leave both empty to keep the current password. You will have to sign in again after changing it.',
      fields: [
        { key: 'admin_password', label: 'New admin password', type: 'password' },
        { key: 'confirm_password', label: 'Confirm admin password', type: 'password' },
      ],
    },
  ];
}

/** What is sent: everything but what only the form needs. */
export function wizardInput(values: FormValues): Record<string, unknown> {
  const { timezones: _t, has_wan: _w, has_lan: _l, has_ppp_password: _p, confirm_password: _c, ...input } = values;
  return input;
}
