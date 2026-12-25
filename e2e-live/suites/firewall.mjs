import { crud } from '../lib/crud.mjs';

export const id = 'firewall';
export const title = 'Firewall';

const onLanAndWan = (interfaces) => interfaces?.split(',').sort().join(',') === 'lan,wan';

export async function run(t) {
  const { ui } = t;

  const aliases = { open: () => ui.open('/firewall/aliases'), scope: () => ui.main() };
  await crud(t, {
    ...aliases,
    name: 'alias',
    entity: 'alias',
    mark: 'uitest_alias',
    add: 'Add alias',
    save: 'Save',
    fill: async (dialog) => {
      await ui.fill(dialog, 'Name', 'uitest_alias');
      await ui.choose(dialog, 'Type', 'Host(s)');
      await ui.fill(dialog, 'Description', 'uitest_ created by the UI test');
      await ui.fill(dialog, 'Value', '192.0.2.10');
      await ui.fill(dialog, 'Detail', 'first');
    },
    stored: { name: 'uitest_alias', type: 'host', address: '192.0.2.10' },
    editButton: 'Edit alias uitest_alias',
    change: async (dialog) => {
      await ui.button(dialog, 'Add entry').click();
      await ui.fill(dialog, 'Value', '192.0.2.11');
    },
    changed: { name: 'uitest_alias', address: '192.0.2.10 192.0.2.11' },
    deleteButton: 'Delete alias uitest_alias',
  });

  await crud(t, {
    open: () => ui.open('/firewall/schedules'),
    scope: () => ui.main(),
    name: 'schedule',
    entity: 'schedule',
    mark: 'uitest_sched',
    add: 'Add schedule',
    save: 'Save',
    fill: async (dialog) => {
      await ui.fill(dialog, 'Name', 'uitest_sched');
      await ui.fill(dialog, 'Description', 'uitest_ created by the UI test');
      const monday = dialog.getByRole('button', { name: 'Mon', exact: true });
      if ((await monday.getAttribute('aria-pressed')) !== 'true') await monday.click();
      await ui.fill(dialog, 'Start', '08:00');
      await ui.fill(dialog, 'End', '17:00');
    },
    stored: { name: 'uitest_sched', 'timerange/hour': (hour) => hour === '8:00-17:00' || hour === '08:00-17:00' },
    editButton: 'Edit schedule uitest_sched',
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_ edited'),
    changed: { name: 'uitest_sched', descr: 'uitest_ edited' },
    deleteButton: 'Delete schedule uitest_sched',
  });

  const rules = { open: () => ui.open('/firewall?iface=wan'), scope: () => ui.main() };
  await crud(t, {
    ...rules,
    name: 'firewall rule (disabled)',
    entity: 'rule',
    mark: 'uitest_rule',
    add: 'Add Rule',
    save: 'Save Rule',
    apply: true,
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Enabled', false);
      await ui.choose(dialog, 'Action', /^pass/i);
      await ui.choose(dialog, 'Protocol', /^tcp$/i);
      await ui.choose(dialog, 'Source Type', /host/i);
      await ui.fill(dialog, 'Source Address', '192.0.2.10');
      await ui.choose(dialog, 'Destination Type', /host/i);
      await ui.fill(dialog, 'Destination Address', '192.0.2.20');
      await ui.fill(dialog, 'Destination Port', '8443');
      await ui.fill(dialog, 'Description', 'uitest_rule');
    },
    stored: {
      descr: 'uitest_rule',
      type: 'pass',
      protocol: 'tcp',
      disabled: (value) => value !== undefined,
      'source/address': '192.0.2.10',
      'destination/address': '192.0.2.20',
      'destination/port': '8443',
    },
    editButton: 'Edit rule',
    change: async (dialog) => {
      await ui.fill(dialog, 'Destination Port', '9443');
      await ui.fill(dialog, 'Description', 'uitest_rule edited');
    },
    changed: { descr: 'uitest_rule edited', disabled: (value) => value !== undefined, 'destination/port': '9443' },
    deleteButton: 'Delete rule',
  });

  await crud(t, {
    ...rules,
    open: () => ui.open('/firewall?iface=__floating__'),
    id: 'floatingRule',
    name: 'floating rule (disabled)',
    entity: 'rule',
    mark: 'uitest_floating',
    add: 'Add Rule',
    save: 'Save Rule',
    apply: true,
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Enabled', false);
      await ui.control(dialog, 'Interface').getByRole('combobox').first().click();
      const list = t.page.getByRole('listbox').last();
      // A box may have only WAN.
      for (const name of ['lan', 'wan']) {
        const option = list.locator(`[data-value="${name}"]`);
        if ((await option.count()) > 0) await option.click();
      }
      await t.page.keyboard.press('Escape');
      await list.waitFor({ state: 'hidden' });
      await ui.choose(dialog, 'Source Type', /host/i);
      await ui.fill(dialog, 'Source Address', '192.0.2.40');
      await ui.choose(dialog, 'Destination Type', /host/i);
      await ui.fill(dialog, 'Destination Address', '192.0.2.41');
      await ui.fill(dialog, 'Description', 'uitest_floating');
    },
    stored: { descr: 'uitest_floating', disabled: (value) => value !== undefined, floating: 'yes', interface: onLanAndWan },
    editButton: 'Edit rule',
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_floating edited'),
    changed: { descr: 'uitest_floating edited', disabled: (value) => value !== undefined, floating: 'yes', interface: onLanAndWan },
    deleteButton: 'Delete rule',
  });

  // The switch in the table is another way to write; its rule only covers documentation addresses.
  await t.write('switch a rule on and off in the table', { needs: ['rule'] }, async () => {
    await rules.open();
    await ui.button(rules.scope(), 'Add Rule').first().click();
    const dialog = ui.dialog();
    await ui.toggle(dialog, 'Enabled', false);
    await ui.choose(dialog, 'Action', /^pass/i);
    await ui.choose(dialog, 'Source Type', /host/i);
    await ui.fill(dialog, 'Source Address', '192.0.2.30');
    await ui.choose(dialog, 'Destination Type', /host/i);
    await ui.fill(dialog, 'Destination Address', '192.0.2.31');
    await ui.fill(dialog, 'Description', 'uitest_switch');
    await ui.submit(dialog, 'Save Rule');
    const toggle = ui.row(rules.scope(), 'uitest_switch').locator('.MuiSwitch-root input');
    await toggle.click();
    await ui.settle();
    await t.inConfig('rule', { descr: 'uitest_switch', disabled: undefined });
    await toggle.click();
    await ui.settle();
    await t.inConfig('rule', { descr: 'uitest_switch', disabled: (value) => value !== undefined });
    await ui.button(ui.row(rules.scope(), 'uitest_switch'), 'Delete rule').click();
    await ui.confirmDelete();
    await ui.apply(rules.scope());
    return `on and off both reached config.xml; ${await t.notInConfig('rule')}`;
  });
}
