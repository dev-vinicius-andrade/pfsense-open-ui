import { crud } from '../lib/crud.mjs';

export const id = 'firewall';
export const title = 'Firewall';

// The interfaces a floating rule is put on depend on the box: pick from the options it really offers.
const sameInterfaces = (chosen) => (interfaces) =>
  chosen.length > 0 && interfaces?.split(',').sort().join(',') === [...chosen].sort().join(',');

/** Picks wan (or the first option) plus one more real option, never the catch-all "any". */
function pickInterfaces(values) {
  const real = values.filter((value) => value && value !== 'any');
  const first = real.includes('wan') ? 'wan' : real[0];
  if (!first) return [];
  const second = real.find((value) => value !== first);
  return second ? [first, second] : [first];
}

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

  // Not every box has a LAN: use the first interface it really has, preferring lan.
  const assigned = await t.session.list('/interfaces').catch(() => []);
  const ruleIface = (assigned.find((i) => i.id === 'lan') ?? assigned[0])?.id ?? 'lan';
  const rules = { open: () => ui.open(`/firewall?iface=${encodeURIComponent(ruleIface)}`), scope: () => ui.main() };
  const floating = [];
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
      const options = list.locator('[data-value]');
      await options.first().waitFor();
      const offered = await options.evaluateAll((nodes) =>
        nodes.map((node) => ({ value: node.getAttribute('data-value'), selected: node.getAttribute('aria-selected') === 'true' })),
      );
      floating.splice(0, floating.length, ...pickInterfaces(offered.map((o) => o.value)));
      if (floating.length === 0) throw new Error('The Interface list offers no interface to put the floating rule on');
      // Leave exactly the chosen interfaces selected, whatever the form selected by default.
      for (const { value, selected } of offered) {
        if (selected !== floating.includes(value)) await list.locator(`[data-value="${value}"]`).click();
      }
      await t.page.keyboard.press('Escape');
      await list.waitFor({ state: 'hidden' });
      await ui.choose(dialog, 'Source Type', /host/i);
      await ui.fill(dialog, 'Source Address', '192.0.2.40');
      await ui.choose(dialog, 'Destination Type', /host/i);
      await ui.fill(dialog, 'Destination Address', '192.0.2.41');
      await ui.fill(dialog, 'Description', 'uitest_floating');
      return `on ${floating.join(', ')}`;
    },
    stored: { descr: 'uitest_floating', disabled: (value) => value !== undefined, floating: 'yes', interface: (value) => sameInterfaces(floating)(value) },
    editButton: 'Edit rule',
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_floating edited'),
    changed: { descr: 'uitest_floating edited', disabled: (value) => value !== undefined, floating: 'yes', interface: (value) => sameInterfaces(floating)(value) },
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
