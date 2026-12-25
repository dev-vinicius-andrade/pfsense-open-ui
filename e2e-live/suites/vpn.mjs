import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { crud } from '../lib/crud.mjs';

export const id = 'vpn';
export const title = 'VPN';

const isDisabled = (value) => value !== undefined;
const wireguardKey = () => generateKeyPairSync('x25519').publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64');

export async function run(t) {
  const { ui } = t;

  /** The forms start with the usual port; another one is only typed in when that is taken. */
  const choosePort = async (dialog, label, usual, listPath, field) => {
    const taken = (await t.session.list(listPath)).map((entry) => Number(entry[field]));
    if (!taken.includes(usual)) return `port ${usual} as offered`;
    const port = [51999, 51998, 51997].find((n) => !taken.includes(n));
    await ui.fill(dialog, label, port);
    return `port ${port}, because ${usual} is in use`;
  };

  const wireguard = { open: () => ui.open('/vpn/wireguard'), scope: () => ui.panel('wireguard') };
  const isOff = (value) => value !== 'yes';
  await crud(t, {
    ...wireguard,
    name: 'WireGuard tunnel (disabled)',
    entity: 'wireguardTunnel',
    mark: 'uitest_wg',
    add: 'Add Tunnel',
    save: 'Save Tunnel',
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Enabled', false);
      await ui.fill(dialog, 'Tunnel Name', 'uitest_wg');
      await ui.fill(dialog, 'Description', 'uitest_wg');
      await ui.button(dialog, /generate/i).first().click();
      t.secrets.add(await ui.control(dialog, 'Private Key').locator('input, textarea').first().inputValue());
      await ui.fill(dialog, 'Addresses', '192.0.2.129/28');
      return choosePort(dialog, 'Listen Port', 51820, '/vpn/wireguard/tunnels', 'listenport');
    },
    stored: { descr: 'uitest_wg', enabled: isOff },
    editButton: 'Edit',
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_wg edited'),
    changed: { descr: 'uitest_wg edited', enabled: isOff },
    numbers: [['Listen Port', '51996', 'listenport'], ['MTU', '1400', 'mtu']],
    before: () => peers(t, wireguard),
    deleteButton: 'Delete',
  });

  await crud(t, {
    open: () => ui.open('/vpn/openvpn'),
    scope: () => ui.panel('openvpn'),
    name: 'OpenVPN server (disabled)',
    entity: 'openvpnServer',
    mark: 'uitest_openvpn',
    add: 'Add Server',
    save: 'Save Server',
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Enabled', false);
      await ui.fill(dialog, 'Description', 'uitest_openvpn');
      await ui.fill(dialog, 'Interface', 'wan');
      const note = await choosePort(dialog, 'Local Port', 1194, '/vpn/openvpn/servers', 'local_port');
      for (const [label, kind] of [['Peer Certificate Authority', 'certificate authority'], ['Server Certificate', 'certificate']]) {
        const choices = (await ui.options(dialog, label)).filter((name) => !/none|select/i.test(name));
        if (choices.length === 0) t.skip(`the box has no ${kind} to choose, and the UI cannot make one`);
        await ui.choose(dialog, label, choices[0]);
      }
      return note;
    },
    stored: { description: 'uitest_openvpn', disable: isDisabled },
    editButton: 'Edit',
    change: (dialog) => ui.fill(dialog, 'Description', 'uitest_openvpn edited'),
    changed: { description: 'uitest_openvpn edited', disable: isDisabled },
    numbers: [['Local Port', '51995', 'local_port'], ['Max Clients', '5', 'maxclients']],
    deleteButton: 'Delete',
  });

  await crud(t, {
    open: () => ui.open('/vpn/ipsec'),
    scope: () => ui.panel('ipsec'),
    name: 'IPsec phase 1 (disabled)',
    entity: 'ipsecPhase1',
    mark: 'uitest_ipsec',
    add: 'Add Phase 1',
    save: 'Save Phase 1',
    apply: true,
    fill: async (dialog) => {
      const key = randomBytes(24).toString('base64url');
      t.secrets.add(key);
      await ui.toggle(dialog, 'Enabled', false);
      await ui.fill(dialog, 'Description', 'uitest_ipsec');
      await ui.fill(dialog, 'Interface', 'wan');
      await ui.fill(dialog, 'Remote Gateway', '192.0.2.70');
      await ui.fill(dialog, 'Pre-Shared Key', key);
    },
    stored: { descr: 'uitest_ipsec', disabled: isDisabled, 'remote-gateway': '192.0.2.70' },
    editButton: 'Edit',
    change: (dialog) => ui.fill(dialog, 'Remote Gateway', '192.0.2.71'),
    changed: { descr: 'uitest_ipsec', disabled: isDisabled, 'remote-gateway': '192.0.2.71' },
    // The form sends no rekey_time, so the API keeps the one it gave the phase 1 when it was
    // created (with the form's 28800 s lifetime); a lifetime must stay above it, so go up, not down.
    numbers: [['Lifetime (seconds)', '86400', 'lifetime']],
    before: () => phase2(t),
    deleteButton: 'Delete',
  });

  for (const [name, route, panel, button] of [
    ['OpenVPN client', '/vpn/openvpn', 'openvpn', /add client/i],
  ]) {
    await t.step(`create ${name}`, {}, async () => {
      await ui.open(route);
      if ((await ui.panel(panel).getByRole('button', { name: button }).count()) > 0) throw new Error('The UI can do this now; write a test for it');
      t.gap('the UI lists these and can delete them, but cannot create or edit them');
    });
  }
}

/** Networks behind the disabled test phase 1, from the documentation ranges; the guard refuses any other phase 1. */
async function phase2(t) {
  const { ui } = t;
  await crud(t, {
    open: () => ui.open('/vpn/ipsec'),
    scope: () => ui.panel('ipsec'),
    needs: ['ipsecPhase1'],
    name: 'IPsec phase 2 (disabled)',
    entity: 'ipsecPhase2',
    mark: 'uitest_phase2',
    add: 'Add Phase 2',
    save: 'Save Phase 2',
    apply: true,
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Enabled', false);
      await ui.fill(dialog, 'Description', 'uitest_phase2');
      await ui.choose(dialog, 'Phase 1', 'uitest_ipsec');
      await ui.fill(dialog, 'Local Network', '192.0.2.144/28');
      await ui.fill(dialog, 'Remote Network', '198.51.100.0/24');
      await ui.choose(dialog, 'Encryption Algorithm', 'AES-256-GCM');
    },
    stored: {
      descr: 'uitest_phase2', disabled: isDisabled, mode: 'tunnel', 'encryption-algorithm-option/name': 'aes256gcm',
      'localid/type': 'network', 'localid/address': '192.0.2.144', 'localid/netbits': '28',
      'remoteid/type': 'network', 'remoteid/address': '198.51.100.0', 'remoteid/netbits': '24',
    },
    editButton: 'Edit',
    change: async (dialog) => {
      await ui.choose(dialog, 'Remote Type', 'Address');
      await ui.fill(dialog, 'Remote Address', '203.0.113.70');
    },
    changed: {
      descr: 'uitest_phase2', disabled: isDisabled, 'localid/address': '192.0.2.144',
      'remoteid/type': 'address', 'remoteid/address': '203.0.113.70', 'encryption-algorithm-option/name': 'aes256gcm',
    },
    // Below the rekey time the API gave it (3240 s), which has to be lowered in the same request.
    numbers: [['Lifetime (seconds)', '1800', 'lifetime']],
    deleteButton: 'Delete',
  });
}

/** Tests that need the test tunnel; a peer of any other tunnel is refused by the guard. */
async function peers(t, wireguard) {
  const { ui } = t;
  await crud(t, {
    ...wireguard,
    needs: ['wireguardTunnel'],
    name: 'WireGuard peer (disabled)',
    entity: 'wireguardPeer',
    mark: 'uitest_peer',
    add: 'Add Peer',
    save: 'Save Peer',
    fill: async (dialog) => {
      await ui.toggle(dialog, 'Enabled', false);
      await ui.choose(dialog, 'Tunnel', /uitest_wg/);
      await ui.fill(dialog, 'Name', 'uitest_peer');
      await ui.fill(dialog, 'Public Key', wireguardKey());
      await ui.fill(dialog, 'Allowed IPs', '192.0.2.130/32');
    },
    stored: { descr: 'uitest_peer', publickey: (key) => Boolean(key), enabled: (value) => value !== 'yes' },
    editButton: 'Edit',
    change: (dialog) => ui.fill(dialog, 'Name', 'uitest_peer edited'),
    changed: { descr: 'uitest_peer edited' },
    deleteButton: 'Delete',
  });

  await t.write('add WireGuard client with QR code', { id: 'wireguardClient', needs: ['wireguardTunnel'] }, async () => {
    await wireguard.open();
    await ui.button(ui.row(wireguard.scope(), 'uitest_wg'), /add client/i).click();
    const dialog = ui.dialog();
    await ui.fill(dialog, 'Client name', 'uitest_phone');
    await ui.fill(dialog, 'Client address', '192.0.2.131/32');
    await ui.fill(dialog, 'Server endpoint', 'uitest.invalid:51998');
    // The next view shows the client's private key, so it is covered before it can be recorded.
    await t.page.addStyleTag({ content: '[role=dialog] img, [role=dialog] textarea { filter: brightness(0) !important; }' });
    await dialog.getByRole('button', { name: /create|generate|add/i }).last().click();
    const done = ui.button(dialog, 'Done');
    await done.waitFor({ timeout: 30_000 });
    const config = `${await dialog.innerText()}\n${(await dialog.locator('textarea').evaluateAll((all) => all.map((one) => one.value))).join('\n')}`;
    for (const key of config.match(/[A-Za-z0-9+/]{43}=/g) ?? []) t.secrets.add(key);
    // The picture is the same key once more; as a data URL it would end up in the trace.
    const picture = dialog.getByRole('img', { name: /qr code/i });
    const shown = await picture.isVisible();
    if (shown) t.secrets.add((await picture.getAttribute('src')) ?? '');
    await done.click();
    await ui.settle();
    if (!shown) throw new Error('No QR code is shown');
    return `QR code shown (blacked out in the recording); ${await t.inConfig('wireguardPeer', { descr: 'uitest_phone' })}`;
  });
  await t.write('delete the WireGuard client', { needs: ['wireguardClient'] }, async () => {
    await wireguard.open();
    await ui.button(ui.row(wireguard.scope(), 'uitest_phone'), 'Delete').click();
    await ui.confirmDelete();
    return t.notInConfig('wireguardPeer');
  });
}
