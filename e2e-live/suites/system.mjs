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

  await t.write('create certificate signing request', { id: 'csr' }, async () => {
    await open();
    await ui.button(certificates(), 'Create CSR').click();
    const dialog = ui.dialog();
    await ui.fill(dialog, 'Name', 'uitest_csr');
    await ui.fill(dialog, 'Common Name', 'uitest.invalid');
    await ui.fill(dialog, 'DNS Names', 'uitest.invalid');
    await ui.button(dialog, 'Create').click();
    // The dialog stays open on purpose: it now shows the request.
    const request = ui.control(dialog, 'Certificate Signing Request (PEM)');
    await request.or(dialog.locator('.MuiAlert-colorError')).first().waitFor({ timeout: 60_000 });
    if (!(await request.isVisible())) throw new Error(`No request was made: ${(await dialog.locator('.MuiAlert-message').allInnerTexts()).join('; ')}`);
    const pem = await request.locator('textarea:not([aria-hidden])').inputValue();
    if (!/^-----BEGIN CERTIFICATE REQUEST-----/.test(pem)) throw new Error('What is shown is not a certificate signing request');
    if (/PRIVATE KEY/.test(`${pem}${await dialog.innerText()}`)) throw new Error('The dialog shows a private key');
    await ui.button(dialog, 'Close').click();
    await dialog.waitFor({ state: 'hidden' });
    const stored = await t.inConfig('certificate', { descr: 'uitest_csr', csr: (csr) => Boolean(csr), crt: (crt) => !crt });
    await t.visible(ui.row(certificates(), 'uitest_csr'), 'the new request');
    return stored;
  });
  await t.write('delete certificate signing request', { needs: ['csr'] }, async () => {
    await open();
    await ui.button(ui.row(certificates(), 'uitest_csr'), 'Delete').click();
    await ui.confirmDelete();
    return t.notInConfig('certificate');
  });

  await t.step('installing a package asks first (cancelled)', {}, async () => {
    await open();
    const panel = ui.panel('packages');
    await panel.getByRole('tab', { name: 'Available' }).click();
    await ui.settle();
    const row = panel.locator('tbody tr').first();
    // The box asks the package repository, which takes a while and needs Internet access.
    await row.or(panel.getByText('No packages available to install.')).first().waitFor({ timeout: 60_000 });
    if (!(await row.isVisible())) t.skip('the box lists no package that could be installed');
    const name = (await row.locator('td').first().innerText()).trim();
    await ui.button(row, 'Install').click();
    const dialog = ui.dialog();
    await t.visible(dialog.getByText(name), 'the name of the package in the question');
    await ui.button(dialog, 'Cancel').click();
    await dialog.waitFor({ state: 'hidden' });
    return `cancelled for ${name}; the suite refuses to install or remove a package in any case`;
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
