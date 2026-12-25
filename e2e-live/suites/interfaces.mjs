import { crud } from '../lib/crud.mjs';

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

  for (const [name, route] of [['LAGG', '/interfaces/lagg'], ['GRE tunnel', '/interfaces/gre'], ['interface group', '/interfaces/groups']]) {
    await t.step(`create ${name}`, {}, async () => {
      await ui.open(route);
      const add = ui.main().getByRole('button', { name: /^(add|create|new)\b/i });
      if ((await add.count()) > 0 && (await add.first().isEnabled())) {
        await add.first().click();
        await t.page.waitForTimeout(500);
        if ((await t.page.getByRole('dialog').getByRole('textbox').count()) > 0) {
          throw new Error('The UI can do this now; write a test for it');
        }
      }
      t.gap('the UI lists these but cannot create or edit them yet');
    });
  }
}
