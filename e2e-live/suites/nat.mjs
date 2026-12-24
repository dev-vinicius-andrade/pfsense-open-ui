import { crud } from '../lib/crud.mjs';

export const id = 'nat';
export const title = 'NAT';

const isDisabled = (value) => value !== undefined;

export async function run(t) {
  const { ui } = t;
  const open = () => ui.open('/nat');

  await crud(t, {
    open,
    scope: () => ui.panel('port-forwards'),
    name: 'port forward (disabled)',
    entity: 'portForward',
    mark: 'uitest_forward',
    add: 'Add Rule',
    save: ['Create', 'Save'],
    apply: true,
    fill: async (dialog) => {
      await ui.choose(dialog, 'Disabled', 'Yes');
      await ui.choose(dialog, 'Protocol', /^tcp$/i);
      await ui.fill(dialog, 'Destination Address', '192.0.2.1');
      await ui.fill(dialog, 'Destination Port', '8443');
      await ui.fill(dialog, 'Redirect Target IP', '192.0.2.10');
      await ui.fill(dialog, 'Redirect Target Port', '443');
      await ui.fill(dialog, 'Description', 'uitest_forward');
      return 'source left empty, which the form says means "any"';
    },
    stored: { descr: 'uitest_forward', disabled: isDisabled, target: '192.0.2.10', 'local-port': '443' },
    editButton: 'Edit rule',
    change: async (dialog) => {
      await ui.fill(dialog, 'Redirect Target IP', '192.0.2.11');
      await ui.fill(dialog, 'Description', 'uitest_forward edited');
    },
    changed: { descr: 'uitest_forward edited', disabled: isDisabled, target: '192.0.2.11' },
    deleteButton: 'Delete rule',
  });

  await crud(t, {
    open,
    scope: () => ui.panel('outbound-nat'),
    name: 'outbound NAT mapping (disabled)',
    entity: 'outboundNat',
    mark: 'uitest_outbound',
    add: 'Add Mapping',
    save: ['Create', 'Save'],
    apply: true,
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Disabled', true);
      await ui.fill(dialog, 'Source Network', '192.0.2.0/24');
      await ui.fill(dialog, 'Destination Network', '198.51.100.0/24');
      await ui.fill(dialog, 'Description', 'uitest_outbound');
    },
    stored: { descr: 'uitest_outbound', disabled: isDisabled, 'source/network': '192.0.2.0/24' },
    editButton: 'Edit mapping',
    change: async (dialog) => {
      await ui.fill(dialog, 'Source Network', '192.0.2.128/25');
      await ui.fill(dialog, 'Description', 'uitest_outbound edited');
    },
    changed: { descr: 'uitest_outbound edited', disabled: isDisabled, 'source/network': '192.0.2.128/25' },
    deleteButton: 'Delete mapping',
  });

  await crud(t, {
    open,
    scope: () => ui.panel('one-to-one-nat'),
    name: '1:1 NAT mapping (disabled)',
    entity: 'oneToOneNat',
    mark: 'uitest_onetoone',
    add: 'Add Mapping',
    save: ['Create', 'Save'],
    apply: true,
    fill: async (dialog) => {
      await ui.choose(dialog, 'Disabled', 'Yes');
      await ui.choose(dialog, 'External IP', 'Custom...');
      await ui.fill(dialog, 'Custom External IP', '198.51.100.20');
      await ui.fill(dialog, 'Internal IP', '192.0.2.20');
      await ui.fill(dialog, 'Description', 'uitest_onetoone');
    },
    stored: { descr: 'uitest_onetoone', disabled: isDisabled, external: '198.51.100.20', 'source/address': '192.0.2.20' },
    editButton: 'Edit mapping',
    change: async (dialog) => {
      await ui.fill(dialog, 'Internal IP', '192.0.2.21');
      await ui.fill(dialog, 'Description', 'uitest_onetoone edited');
    },
    changed: { descr: 'uitest_onetoone edited', disabled: isDisabled, 'source/address': '192.0.2.21' },
    deleteButton: 'Delete mapping',
  });

  await t.step('outbound NAT mode offers its choices (not changed)', {}, async () => {
    await open();
    const options = await ui.options(ui.panel('outbound-nat'), 'NAT Mode');
    if (options.length < 3) throw new Error(`Only ${options.length} modes offered`);
    return `${options.join(', ')}; left as it is, because it affects all traffic`;
  });
}
