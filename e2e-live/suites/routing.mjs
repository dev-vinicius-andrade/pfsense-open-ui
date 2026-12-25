import { crud } from '../lib/crud.mjs';
import { escape } from '../lib/ui.mjs';

export const id = 'routing';
export const title = 'Gateways and routes';

export async function run(t) {
  const { ui } = t;
  await t.step('gateways show their state', {}, async () => {
    const gateways = await t.session.list('/status/gateways');
    await ui.open('/monitoring');
    const panel = ui.panel('gateways');
    await t.visible(panel, 'the gateway panel');
    const text = await panel.innerText();
    for (const gateway of gateways) if (!text.includes(gateway.name)) throw new Error(`Gateway ${gateway.name} is not shown`);
    return `${gateways.length} gateway(s) reported by the firewall, all shown`;
  });

  const isDisabled = (value) => value !== undefined;
  const assigned = await t.session.list('/interfaces').catch(() => []);
  const status = await t.session.list('/status/interfaces').catch(() => []);
  // The API wants an interface with an IPv4 address. The gateway is disabled, so nothing changes on it.
  const hasIpv4 = (i) => status.some((s) => s.name === i.id && s.ipaddr);
  const iface = assigned.find((i) => i.id === 'wan' && hasIpv4(i)) ?? assigned.find(hasIpv4);

  if (!iface) {
    await t.step('create, edit and delete a gateway and a static route', {}, () => t.skip('no interface has an IPv4 address'));
    await t.step('create, edit and delete a gateway group', {}, () => t.skip('it needs the test gateway'));
  } else {
    await crud(t, {
      open: () => ui.open('/system/routing'),
      scope: () => ui.main(),
      name: 'gateway (disabled)',
      entity: 'gateway',
      mark: 'uitest_gw',
      add: 'Add Gateway',
      save: ['Create', 'Save'],
      apply: true,
      applyWaits: true,
      fill: async (dialog) => {
        await ui.toggle(dialog, 'Disabled', true);
        await ui.fill(dialog, 'Name', 'uitest_gw');
        await ui.choose(dialog, 'Interface', new RegExp(`\\(${escape(iface.if)}\\)`));
        await ui.fill(dialog, 'Gateway', '192.0.2.1');
        await ui.fill(dialog, 'Description', 'made by the live test');
        return `disabled, 192.0.2.1 on ${iface.id}; the default gateway is not touched`;
      },
      stored: { name: 'uitest_gw', interface: iface.id, gateway: '192.0.2.1', ipprotocol: 'inet', disabled: isDisabled },
      editButton: /edit/i,
      change: async (dialog) => {
        await ui.fill(dialog, 'Description', 'edited by the live test');
        await ui.fill(dialog, 'Weight', '2');
      },
      changed: { name: 'uitest_gw', descr: 'edited by the live test', weight: '2', gateway: '192.0.2.1', disabled: isDisabled },
      deleteButton: /delete/i,
      before: async () => {
        await staticRoute(t, isDisabled);
        await gatewayGroup(t);
      },
    });
  }
}

/** Runs while the test gateway exists: a route needs one, and only a disabled route may use a disabled gateway. */
function staticRoute(t, isDisabled) {
  const { ui } = t;
  return crud(t, {
    open: () => ui.open('/system/routing'),
    scope: () => ui.main(),
    name: 'static route (disabled)',
    entity: 'staticRoute',
    mark: 'uitest_route',
    needs: ['gateway'],
    add: 'Add Static Route',
    save: ['Create', 'Save'],
    apply: true,
    applyWaits: true,
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Disabled', true);
      await ui.fill(dialog, 'Destination Network', '198.51.100.0/24');
      await t.page.keyboard.press('Tab');
      await ui.choose(dialog, 'Gateway', /^uitest_gw/);
      await ui.fill(dialog, 'Description', 'uitest_route');
    },
    stored: { descr: 'uitest_route', network: '198.51.100.0/24', gateway: 'uitest_gw', disabled: isDisabled },
    editButton: /edit/i,
    change: async (dialog) => {
      await ui.fill(dialog, 'Destination Network', '198.51.100.128/25');
      await t.page.keyboard.press('Tab');
      await ui.fill(dialog, 'Description', 'uitest_route edited');
    },
    changed: { descr: 'uitest_route edited', network: '198.51.100.128/25', gateway: 'uitest_gw', disabled: isDisabled },
    deleteButton: /delete/i,
  });
}

/** Runs while the test gateway exists, and holds nothing else: a group cannot be disabled, its only member is. */
function gatewayGroup(t) {
  const { ui } = t;
  return crud(t, {
    open: () => ui.open('/system/routing'),
    scope: () => ui.main(),
    name: 'gateway group (its only gateway is disabled)',
    entity: 'gatewayGroup',
    mark: 'uitest_group',
    needs: ['gateway'],
    add: 'Add Gateway Group',
    save: ['Create', 'Save'],
    apply: true,
    applyWaits: true,
    fill: async (dialog) => {
      await ui.fill(dialog, 'Name', 'uitest_group');
      await ui.choose(dialog, 'uitest_gw', 'Tier 1');
      await ui.fill(dialog, 'Description', 'made by the live test');
      return 'uitest_gw is its only member';
    },
    stored: { name: 'uitest_group', item: 'uitest_gw|1|address', trigger: 'down', descr: 'made by the live test' },
    editButton: /edit/i,
    change: async (dialog) => {
      await ui.choose(dialog, 'uitest_gw', 'Tier 2');
      await ui.choose(dialog, 'Trigger Level', 'Packet Loss');
      await ui.fill(dialog, 'Description', 'edited by the live test');
    },
    changed: { name: 'uitest_group', item: 'uitest_gw|2|address', trigger: 'downloss', descr: 'edited by the live test' },
    deleteButton: /delete/i,
  });
}
