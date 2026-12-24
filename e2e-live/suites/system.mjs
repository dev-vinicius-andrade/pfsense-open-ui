import { randomBytes } from 'node:crypto';
import { crud } from '../lib/crud.mjs';
import { selfSignedCertificate } from '../lib/pem.mjs';

export const id = 'system';
export const title = 'System';

export async function run(t) {
  const { ui } = t;
  const open = () => ui.open('/system');
  const users = () => ui.panel('users');

  await crud(t, {
    open,
    scope: users,
    name: 'user (no privileges)',
    entity: 'user',
    mark: 'uitest_user',
    add: 'Add User',
    save: 'Save User',
    fill: async (dialog) => {
      const password = `Ui-${randomBytes(18).toString('base64url')}`;
      t.secrets.add(password);
      await ui.fill(dialog, 'Username', 'uitest_user');
      await ui.fill(dialog, 'Full Name', 'uitest_ user');
      await ui.fill(dialog, 'Password', password);
    },
    stored: { name: 'uitest_user', descr: 'uitest_ user', priv: undefined },
    editButton: 'Edit',
    change: (dialog) => ui.fill(dialog, 'Full Name', 'uitest_ user edited'),
    changed: { name: 'uitest_user', descr: 'uitest_ user edited', priv: undefined },
    deleteButton: 'Delete',
  });

  await crud(t, {
    open: async () => {
      await open();
      await users().getByRole('tab', { name: 'Groups' }).click();
      await ui.settle();
    },
    scope: users,
    name: 'group (no members)',
    entity: 'group',
    mark: 'uitest_group',
    add: 'Add Group',
    save: ['Create Group', 'Update Group'],
    fill: async (dialog) => {
      await ui.fill(dialog, 'Group Name', 'uitest_group');
      await ui.fill(dialog, 'Description', 'uitest_ group');
    },
    stored: { name: 'uitest_group', description: 'uitest_ group', priv: undefined },
    editButton: 'Edit',
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_ group edited'),
    changed: { name: 'uitest_group', description: 'uitest_ group edited' },
    deleteButton: 'Delete',
  });

  await crud(t, {
    open,
    scope: () => ui.panel('tunables'),
    name: 'system tunable',
    entity: 'tunable',
    mark: 'uitest_tunable',
    add: 'Add Tunable',
    save: 'Save Tunable',
    fill: async (dialog) => {
      await ui.fill(dialog, 'Tunable Name', 'uitest_tunable');
      await ui.fill(dialog, 'Value', '1');
      await ui.fill(dialog, 'Description', 'uitest_ no such setting exists');
    },
    stored: { tunable: 'uitest_tunable', value: '1' },
    editButton: 'Edit',
    change: (dialog) => ui.fill(dialog, 'Value', '2'),
    changed: { tunable: 'uitest_tunable', value: '2' },
    deleteButton: 'Delete',
  });

  const certificates = () => ui.panel('certificates');
  await t.write('import certificate', { id: 'certificate' }, async () => {
    const { certificate, privateKey } = selfSignedCertificate('uitest_cert');
    t.secrets.add(privateKey);
    for (const line of privateKey.split('\n')) if (line.length > 40 && !line.startsWith('-')) t.secrets.add(line);
    await open();
    await ui.button(certificates(), 'Import Certificate').click();
    const dialog = ui.dialog();
    await ui.fill(dialog, 'Certificate Name', 'uitest_cert');
    await ui.fill(dialog, 'Certificate (PEM)', certificate);
    await ui.fill(dialog, 'Private Key (PEM, optional for import)', privateKey);
    await ui.submit(dialog, 'Import Certificate');
    const stored = await t.inConfig('certificate', { descr: 'uitest_cert', crt: (crt) => Boolean(crt) });
    await t.visible(ui.row(certificates(), 'uitest_cert'), 'the new certificate');
    return `self-signed throwaway certificate, valid two days; ${stored}`;
  });
  await t.write('delete certificate', { needs: ['certificate'] }, async () => {
    await open();
    await ui.button(ui.row(certificates(), 'uitest_cert'), 'Delete').click();
    await ui.confirmDelete();
    return t.notInConfig('certificate');
  });
  await t.step('create a certificate signing request', {}, async () => {
    await open();
    await ui.button(certificates(), 'Create CSR').click();
    const dialog = ui.dialog();
    const fields = await dialog.locator('.MuiInputLabel-root').allInnerTexts();
    if (fields.some((label) => /common name|key (length|type)|country/i.test(label))) throw new Error('The UI can do this now; write a test for it');
    t.gap('"Create CSR" opens the import form; a request cannot be made in the UI');
  });

  await t.step('install and remove a package', {}, async () => {
    await open();
    const panel = ui.panel('packages');
    await t.visible(panel, 'the package list');
    const buttons = panel.getByRole('button', { name: /install|remove|delete|uninstall|add package/i });
    if ((await buttons.count()) > 0) throw new Error('The UI offers this now; write a test for it');
    const installed = await panel.locator('tbody tr').count();
    t.gap(`the UI only lists the installed packages (${installed} here); it cannot install or remove one`);
  });

  await t.write('ping 127.0.0.1', {}, async () => {
    await open();
    const panel = ui.panel('diagnostics');
    await ui.fill(panel, 'Host', '127.0.0.1');
    await ui.button(panel, 'Ping').click();
    await ui.settle();
    const text = await panel.innerText();
    if (!/packets? (transmitted|received)|received|0(\.0)?% packet loss/i.test(text)) throw new Error('No ping result is shown');
    return 'result shown';
  });

  await t.step('shutdown asks before it does anything (cancelled)', {}, async () => {
    await open();
    await ui.panel('diagnostics').getByRole('button', { name: /shutdown/i }).first().click();
    const dialog = ui.dialog();
    await t.visible(dialog, 'a question before shutting down');
    await ui.button(dialog, 'Cancel').click();
    await dialog.waitFor({ state: 'hidden' });
    return 'cancelled; the suite refuses to send a shutdown in any case';
  });

  await t.step('general setup: form reacts to a change (not saved)', {}, async () => {
    await open();
    const panel = ui.panel('general-setup');
    const input = ui.control(panel, 'Domain').locator('input').first();
    const before = await input.inputValue();
    await input.fill('uitest.invalid');
    const discard = panel.getByRole('button', { name: /discard/i });
    await t.visible(discard, '"Discard changes" after a change');
    await discard.click();
    if ((await input.inputValue()) !== before) throw new Error('"Discard changes" does not bring back the old value');
    return 'discarded, on purpose: these are live settings';
  });
}
