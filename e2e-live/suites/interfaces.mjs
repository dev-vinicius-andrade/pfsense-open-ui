import { crud } from '../lib/crud.mjs';
import { sparePorts } from '../lib/entities.mjs';
import { escape } from '../lib/ui.mjs';

export const id = 'interfaces';
export const title = 'Interfaces';

export async function run(t) {
  const { ui } = t;
  const assigned = await t.session.list('/interfaces').catch(() => []);
  const lan = assigned.find((i) => i.id === 'lan') ?? assigned[0];

  await crud(t, {
    open: () => ui.open('/interfaces/vlans'),
    scope: () => ui.main(),
    name: 'VLAN',
    entity: 'vlan',
    mark: 'uitest_vlan',
    add: 'Add VLAN',
    save: ['Create', 'Save'],
    fill: async (dialog) => {
      const tags = new Set((await t.session.list('/interface/vlans')).map((v) => Number(v.tag)));
      const tag = [4090, 4080, 4070, 4060].find((n) => !tags.has(n));
      await ui.fill(dialog, 'Parent Interface', lan?.if ?? '');
      await t.page.keyboard.press('Tab');
      await ui.fill(dialog, 'VLAN Tag', tag);
      await ui.fill(dialog, 'Description', 'uitest_vlan');
      return `tag ${tag} on ${lan?.if}, not assigned to an interface`;
    },
    stored: { descr: 'uitest_vlan', if: lan?.if, tag: (tag) => Number(tag) >= 4000 },
    editButton: /edit/i,
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_vlan edited'),
    changed: { descr: 'uitest_vlan edited' },
    deleteButton: /delete/i,
  });

  const spare = assigned.map((i) => i.id).filter((name) => !t.protectedInterfaces.has(name));
  if (spare.length === 0) {
    await t.step('create, edit and delete a bridge', {}, () =>
      t.skip('the box has only WAN, LAN or the interface this test uses, and none of those may go into a bridge'),
    );
  } else {
    await crud(t, {
      open: () => ui.open('/interfaces/bridges'),
      scope: () => ui.main(),
      name: 'bridge',
      entity: 'bridge',
      mark: 'uitest_bridge',
      add: 'Add Bridge',
      save: ['Create', 'Save'],
      fill: async (dialog) => {
        for (const member of spare.slice(0, 2)) {
          await ui.control(dialog, 'Member Interfaces').locator('input').first().click();
          await t.page.getByRole('option', { name: new RegExp(`\\b${member}\\b`, 'i') }).first().click();
        }
        await t.page.keyboard.press('Tab');
        await ui.fill(dialog, 'Description', 'uitest_bridge');
      },
      stored: { descr: 'uitest_bridge', members: (members) => members?.split(',').includes(spare[0]) },
      editButton: /edit/i,
      change: (dialog) => ui.fill(dialog, 'Description', 'uitest_bridge edited'),
      changed: { descr: 'uitest_bridge edited' },
      deleteButton: /delete/i,
    });
  }

  await crud(t, {
    open: () => ui.open('/interfaces/vips'),
    scope: () => ui.main(),
    name: 'virtual IP (type Other)',
    entity: 'virtualIp',
    mark: 'uitest_vip',
    add: 'Add Virtual IP',
    save: ['Create', 'Save'],
    apply: true,
    // pfSense takes a virtual IP down as it deletes it; nothing is left to apply.
    applyOnDelete: false,
    fill: async (dialog) => {
      await ui.choose(dialog, 'Type', /other/i);
      await ui.fill(dialog, 'Address', '192.0.2.50');
      await ui.fill(dialog, 'Prefix length', '32');
      await ui.fill(dialog, 'Description', 'uitest_vip');
    },
    stored: { descr: 'uitest_vip', mode: 'other', subnet: '192.0.2.50', subnet_bits: '32' },
    editButton: /edit/i,
    change: async (dialog) => {
      await ui.fill(dialog, 'Address', '192.0.2.51');
      await ui.fill(dialog, 'Description', 'uitest_vip edited');
    },
    changed: { descr: 'uitest_vip edited', subnet: '192.0.2.51' },
    deleteButton: /delete/i,
  });

  await t.step('interface form opens with the current settings (not saved)', {}, async () => {
    await ui.open(`/interfaces/${lan?.id ?? 'lan'}/edit`);
    const shown = await ui.control(ui.main(), 'Description').locator('input').first().inputValue();
    if (!shown) throw new Error('The form is empty');
    if (lan?.descr && shown !== lan.descr) throw new Error(`The form shows "${shown}" but the firewall has "${lan.descr}"`);
    return 'never saved: a wrong address would cut the box off';
  });

  await assignment(t, assigned);
  await lagg(t);
  await greTunnel(t, assigned.filter((i) => spare.includes(i.id)));
  await interfaceGroup(t, spare[0]);
}

/**
 * A spare port, assigned switched off and without an address. Not on a box with WAN only: a second interface, even a
 * switched off one, takes pfSense's anti-lockout rule away from WAN and can lock this computer out.
 */
async function assignment(t, assigned) {
  const { ui } = t;
  const [port] = await sparePorts((path) => t.session.list(path)).catch(() => []);
  const reason =
    assigned.length < 2
      ? 'the box has WAN only, and a second interface removes the anti-lockout rule this test relies on'
      : !port && 'the box has no port that is certainly free';
  if (reason) {
    await t.step('assign and remove an interface', {}, () => t.skip(reason));
    return;
  }

  await t.write('assign interface (switched off)', { id: 'interface' }, async () => {
    await ui.open('/interfaces/new');
    await ui.choose(ui.main(), 'Network Port', new RegExp(`^${escape(port)}\\b`));
    await ui.fill(ui.main(), 'Description', 'uitest_if');
    await ui.button(ui.main(), 'Assign').click();
    await t.visible(ui.main().getByText('Edit Interface: uitest_if'), 'the form of the new interface');
    const stored = await t.inConfig('interface', { descr: 'uitest_if', if: port, enable: undefined });
    await ui.apply(ui.main());
    return `${port} with no address; ${stored}`;
  });

  await t.write('delete interface', { needs: ['interface'] }, async () => {
    await ui.open('/interfaces');
    await ui.button(ui.main(), 'Delete uitest_if').click();
    await ui.confirmDelete();
    const gone = await t.notInConfig('interface');
    await t.hidden(ui.button(ui.main(), 'Delete uitest_if'), 'the deleted interface');
    return gone;
  });
}

/** WAN's port in a LAGG cuts the box off, so this needs a port that carries nothing at all. */
async function lagg(t) {
  const { ui } = t;
  const [port] = await sparePorts((path) => t.session.list(path)).catch(() => []);
  if (!port) {
    await t.step('create, edit and delete a LAGG', {}, () =>
      t.skip('the box has no port that is certainly free, and a port with an interface or a VLAN on it may not go into a LAGG'),
    );
    return;
  }
  await crud(t, {
    open: () => ui.open('/interfaces/lagg'),
    scope: () => ui.main(),
    name: 'LAGG',
    entity: 'lagg',
    mark: 'uitest_lagg',
    add: 'Add LAGG',
    save: ['Create', 'Save'],
    fill: async (dialog) => {
      await pickMember(t, dialog, 'Member Ports', new RegExp(`^${escape(port)}\\b`));
      await ui.choose(dialog, 'Protocol', /^none/i);
      await ui.fill(dialog, 'Description', 'uitest_lagg');
      return `with the free port ${port} and no traffic, not assigned to an interface`;
    },
    stored: { descr: 'uitest_lagg', members: port, proto: 'none', laggif: (name) => /^lagg\d+$/.test(name) },
    editButton: /edit/i,
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_lagg edited'),
    changed: { descr: 'uitest_lagg edited', members: port, proto: 'none' },
    deleteButton: /delete/i,
  });
}

/** pfSense switches the parent on and sends from its address when it makes the tunnel, so WAN is not used for this. */
async function greTunnel(t, spare) {
  const { ui } = t;
  const status = await t.session.list('/status/interfaces').catch(() => []);
  const parent = spare.find((i) => status.some((s) => s.name === i.id && s.ipaddr));
  if (!parent) {
    await t.step('create, edit and delete a GRE tunnel', {}, () =>
      t.skip('a tunnel starts at an interface with an address, and the box has none besides WAN, LAN or the interface this test uses'),
    );
    return;
  }
  await crud(t, {
    open: () => ui.open('/interfaces/gre'),
    scope: () => ui.main(),
    name: 'GRE tunnel',
    entity: 'greTunnel',
    mark: 'uitest_gre',
    add: 'Add GRE Tunnel',
    save: ['Create', 'Save'],
    fill: async (dialog) => {
      await ui.choose(dialog, 'Parent Interface', new RegExp(`\\(${escape(parent.if)}\\)`));
      await ui.fill(dialog, 'Remote Address', '192.0.2.90');
      await ui.fill(dialog, 'Description', 'uitest_gre');
      await ui.fill(dialog, 'Local IPv4 Tunnel Address', '198.51.100.1');
      await ui.fill(dialog, 'Remote IPv4 Tunnel Address', '198.51.100.2');
      await ui.fill(dialog, 'IPv4 Prefix Length', '30');
      return `on ${parent.id}, to an address that does not exist`;
    },
    stored: {
      descr: 'uitest_gre', if: parent.id, greif: (name) => /^gre\d+$/.test(name), 'remote-addr': '192.0.2.90',
      'tunnel-local-addr': '198.51.100.1', 'tunnel-remote-addr': '198.51.100.2', 'tunnel-remote-net': '30', link1: undefined,
    },
    editButton: /edit/i,
    change: async (dialog) => {
      await ui.fill(dialog, 'Remote IPv4 Tunnel Address', '198.51.100.3');
      await ui.fill(dialog, 'Description', 'uitest_gre edited');
    },
    changed: { descr: 'uitest_gre edited', 'tunnel-remote-addr': '198.51.100.3', 'remote-addr': '192.0.2.90' },
    deleteButton: /delete/i,
  });
}

/** A group without members is only a name, so this also runs on a box that has nothing but WAN. */
function interfaceGroup(t, spare) {
  const { ui } = t;
  return crud(t, {
    open: () => ui.open('/interfaces/groups'),
    scope: () => ui.main(),
    name: 'interface group',
    entity: 'interfaceGroup',
    mark: 'uitest_ifgroup',
    add: 'Add Group',
    save: ['Create', 'Save'],
    fill: async (dialog) => {
      await ui.fill(dialog, 'Name', 'uitest_ifgroup');
      await ui.fill(dialog, 'Description', 'made by the live test');
      return 'without members, so no interface is touched';
    },
    stored: { ifname: 'uitest_ifgroup', descr: 'made by the live test', members: (members) => !members },
    editButton: /edit/i,
    change: async (dialog) => {
      if (spare) await pickMember(t, dialog, 'Member Interfaces', new RegExp(`\\(${escape(spare)}\\)$`));
      await ui.fill(dialog, 'Description', 'edited by the live test');
    },
    changed: { ifname: 'uitest_ifgroup', descr: 'edited by the live test', members: (members) => (members ?? '') === (spare ?? '') },
    deleteButton: /delete/i,
  });
}

async function pickMember(t, dialog, label, option) {
  await t.ui.control(dialog, label).locator('input').first().click();
  await t.page.getByRole('option', { name: option }).first().click();
  await t.page.keyboard.press('Tab');
}
