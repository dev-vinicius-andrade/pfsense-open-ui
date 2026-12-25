import { crud, formOnly } from '../lib/crud.mjs';
import { freeAddress } from '../lib/net.mjs';

export const id = 'services';
export const title = 'Services';

export async function run(t) {
  const { ui } = t;
  const open = () => ui.open('/services');

  for (const [panel, entity, name] of [
    ['dns-resolver', 'hostOverride', 'DNS resolver host override'],
    ['dns-forwarder', 'forwarderOverride', 'DNS forwarder host override'],
  ]) {
    await crud(t, {
      open,
      scope: () => ui.panel(panel),
      name,
      entity,
      mark: 'uitest-host',
      add: 'Add Override',
      save: 'Save',
      apply: true,
      fill: async (dialog) => {
        // A host name cannot hold "_", so the prefix is in the description.
        await ui.fill(dialog, 'Host', 'uitest-host');
        await ui.fill(dialog, 'Domain', 'uitest.invalid');
        await ui.fill(dialog, 'IP Address', '192.0.2.60');
        await ui.fill(dialog, 'Description', 'uitest_override');
      },
      stored: { descr: 'uitest_override', host: 'uitest-host', domain: 'uitest.invalid', ip: '192.0.2.60' },
      editButton: 'Edit override',
      change: async (dialog) => {
        await ui.fill(dialog, 'IP Address', '192.0.2.61');
        await ui.fill(dialog, 'Description', 'uitest_override edited');
      },
      changed: { descr: 'uitest_override edited', ip: '192.0.2.61' },
      deleteButton: 'Delete override',
    });
  }

  const mac = '02:00:5e:00:53:01';
  let address;
  const findAddress = async () => {
    const [servers, interfaces, mappings, leases] = await Promise.all(
      ['/services/dhcp_servers', '/interfaces', '/services/dhcp_server/static_mappings', '/status/dhcp_server/leases'].map((path) => t.session.list(path).catch(() => [])),
    );
    const server = servers[0];
    const iface = interfaces.find((i) => i.id === server?.id);
    if (!server || !iface?.ipaddr || iface.ipaddr === 'dhcp') t.skip('no interface with a static address has a DHCP server');
    const taken = [...mappings, ...leases].map((entry) => entry.ipaddr ?? entry.ip);
    return freeAddress({ address: iface.ipaddr, prefix: Number(iface.subnet), from: server.range_from, to: server.range_to, taken });
  };

  await crud(t, {
    open,
    scope: () => ui.panel('dhcp-server'),
    name: 'DHCP static mapping',
    entity: 'staticMapping',
    mark: mac,
    add: 'Add Mapping',
    save: 'Save',
    apply: true,
    fill: async (dialog) => {
      address = await findAddress();
      await ui.fill(dialog, 'MAC Address', mac);
      await ui.fill(dialog, 'IP Address', address);
      await ui.fill(dialog, 'Hostname', 'uitest-host');
      await ui.fill(dialog, 'Description', 'uitest_mapping');
      return `${address}, outside the pool, for a MAC address no device has`;
    },
    stored: { descr: 'uitest_mapping', mac, ipaddr: (ip) => ip === address },
    editButton: 'Edit mapping',
    change: async (dialog) => {
      await ui.fill(dialog, 'Hostname', 'uitest-edited');
      await ui.fill(dialog, 'Description', 'uitest_mapping edited');
    },
    changed: { descr: 'uitest_mapping edited', hostname: 'uitest-edited' },
    deleteButton: 'Delete mapping',
  });

  await crud(t, {
    open: async () => {
      // The API has these endpoints in any case, but answers 424 (or 404) without the Cron package.
      await t.session.list('/services/cron/jobs').catch((error) => {
        if ([404, 424].includes(error.status)) t.skip('the Cron package is not installed on this box');
        throw error;
      });
      // Without the package the list can still answer (empty); only writing is refused.
      const packages = await t.session.list('/system/packages');
      if (!packages.some((p) => /cron/i.test(p.name ?? ''))) t.skip('the Cron package is not installed on this box');
      await open();
    },
    scope: () => ui.panel('cron-jobs'),
    name: 'cron job (never due)',
    entity: 'cronJob',
    mark: 'uitest_cron',
    add: 'Add Cron Job',
    save: 'Save',
    fill: async (dialog) => {
      await ui.fill(dialog, 'Minute', '0');
      await ui.fill(dialog, 'Hour', '0');
      await ui.fill(dialog, 'Day', '31');
      await ui.fill(dialog, 'Month', '2');
      await ui.fill(dialog, 'Weekday', '*');
      await ui.fill(dialog, 'Command', '/usr/bin/true uitest_cron');
      await ui.fill(dialog, 'User', 'nobody');
      return '31 February, and the command does nothing';
    },
    stored: { command: '/usr/bin/true uitest_cron', mday: '31', month: '2', who: 'nobody' },
    editButton: 'Edit cron job',
    change: (dialog) => ui.fill(dialog, 'Minute', '30'),
    changed: { command: '/usr/bin/true uitest_cron', minute: '30' },
    deleteButton: 'Delete cron job',
  });

  await formOnly(t, {
    name: 'DNS resolver settings',
    open,
    scope: () => ui.panel('dns-resolver'),
    save: 'Save Settings',
    change: (panel) => ui.fill(panel, 'Listen Port', '5353'),
  });
  await formOnly(t, {
    name: 'NTP settings',
    open,
    scope: () => ui.panel('ntp'),
    save: 'Save Settings',
    change: (panel) => flip(ui, panel, 'Stats Graph'),
  });
  await formOnly(t, {
    name: 'SSH settings',
    open,
    scope: () => ui.panel('ssh'),
    save: 'Save Settings',
    change: (panel) => ui.fill(panel, 'Port', '2222'),
  });
  await formOnly(t, {
    name: 'DHCP server settings',
    open,
    scope: () => ui.panel('dhcp-server'),
    save: 'Save Settings',
    change: (panel) => ui.fill(panel, 'Range To', '192.0.2.199'),
  });
}

async function flip(ui, scope, label) {
  await scope.locator('.MuiFormControlLabel-root').filter({ hasText: label }).locator('input').first().click();
}
