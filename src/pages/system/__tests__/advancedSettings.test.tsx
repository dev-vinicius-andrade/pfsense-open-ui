import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ADMIN_FIELDS, MISC_FIELDS, NETWORK_FIELDS, firewallFields } from '../advanced/advancedFields';
import { AUTH_SERVER_DEFAULTS, authServerBody, authServerFields } from '../advanced/authServerFields';
import { changesOf, num, risksOf, secret, sw, whenOn } from '../advanced/fields';
import { haSyncFields } from '../advanced/haSyncFields';
import { SettingsForm } from '../advanced/SettingsForm';
import { addressAfter } from '../advanced/addressAfter';
import model from '../../../../companion/Models/PfOpenUIAdvanced.inc?raw';

/** The API module against the demo store. */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return import('@/api/modules/systemSettings');
}

beforeEach(() => vi.unstubAllEnvs());

describe('settings changes', () => {
  const fields = [sw('flag', 'Flag', { risk: whenOn('careful') }), num('count', 'Count', { numeric: true }), secret('password', 'Password')];

  it('sends only what differs, typed, and keeps blank secrets', () => {
    const stored = { flag: false, count: 5 };
    expect(changesOf(fields, stored, { flag: false, count: '7', password: '' })).toEqual({ count: 7 });
    expect(changesOf(fields, stored, { password: 'x' })).toEqual({ password: 'x' });
  });

  it('warns about risky new values only', () => {
    expect(risksOf(fields, {}, { flag: true })).toEqual(['careful']);
    expect(risksOf(fields, { flag: true }, { flag: false })).toEqual([]);
  });

  it('only offers settings the companion endpoint knows', () => {
    const names = [...ADMIN_FIELDS, ...firewallFields([]), ...NETWORK_FIELDS, ...MISC_FIELDS].map((f) => f.name);
    expect(names.filter((name) => !model.includes(`'${name}'`))).toEqual([]);
  });

  it('warns that synchronizing overwrites the other firewall', () => {
    expect(risksOf(haSyncFields([]), {}, { synchronizeusers: true })).toHaveLength(1);
  });

  it('builds an authentication server without the fields of the other type', () => {
    const fieldList = authServerFields([], [], false);
    const body = authServerBody(fieldList, { ...AUTH_SERVER_DEFAULTS, name: 'dc', host: 'dc.lan' });
    expect(body).toMatchObject({ type: 'ldap', ldap_protver: 3, ldap_binddn: null });
    expect(Object.keys(body).filter((k) => k.startsWith('radius_'))).toEqual([]);
    expect(body).not.toHaveProperty('ldap_bindpw');
    expect(body).not.toHaveProperty('ldap_caref');
  });

  it('knows where the web GUI moves to', () => {
    const here = { hostname: 'fw.lan', pathname: '/ui/', hash: '#/system/advanced' };
    expect(addressAfter({ protocol: 'https', port: '443' }, here)).toBe('https://fw.lan/ui/#/system/advanced');
    expect(addressAfter({ protocol: 'http', port: '8080' }, here)).toBe('http://fw.lan:8080/ui/#/system/advanced');
  });
});

describe('system settings calls', () => {
  it('reads and saves an advanced page without returning secrets', async () => {
    const api = await load();
    const saved = await api.advanced('misc', { proxypass: 'hunter2', proxyuser: 'me' });
    expect(saved.values).toMatchObject({ proxyuser: 'me', proxypass_set: true });
    expect(saved.values).not.toHaveProperty('proxypass');
  });

  it('drops the SMTP password the API answers with', async () => {
    const api = await load();
    const email = await api.saveEmail({ password: 'hunter2' });
    expect(email).toMatchObject({ password_set: true });
    expect(email).not.toHaveProperty('password');
  });

  it('adds, edits and deletes an authentication server, and hides its secret', async () => {
    const api = await load();
    await api.createAuthServer({ type: 'radius', name: 'r1', host: '10.0.0.1', radius_secret: 's' });
    const [server] = await api.fetchAuthServers();
    expect(server).not.toHaveProperty('radius_secret');
    await api.updateAuthServer(String(server.refid), { host: '10.0.0.2' });
    expect((await api.fetchAuthServers())[0].host).toBe('10.0.0.2');
    await api.deleteAuthServer(String(server.refid));
    expect(await api.fetchAuthServers()).toEqual([]);
  });

  it('creates and revokes an API key', async () => {
    const api = await load();
    const before = await api.fetchApiKeys();
    const key = await api.createApiKey({ descr: 'ci', hash_algo: 'sha256', length_bytes: 24, username: 'admin', password: 'x' });
    expect(key).toBeTruthy();
    const after = await api.fetchApiKeys();
    expect(after).toHaveLength(before.length + 1);
    await api.deleteApiKey(after[after.length - 1].id);
    expect(await api.fetchApiKeys()).toHaveLength(before.length);
  });
});

describe('SettingsForm', () => {
  function renderForm(save: (changes: Record<string, unknown>) => Promise<void>) {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SettingsForm
          id="test"
          showHelp
          fields={[sw('noantilockout', 'Disable anti-lockout', { risk: whenOn('You may be locked out.') })]}
          load={async () => ({ noantilockout: false })}
          save={save}
        />
      </QueryClientProvider>,
    );
  }

  it('asks before saving a change that can lock the user out', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    renderForm(save);
    fireEvent.click(await screen.findByRole('switch', { name: 'Disable anti-lockout' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('You may be locked out.')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ noantilockout: true }, { noantilockout: false }));
  });

  it('says when the firewall lacks the endpoint', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SettingsForm
          id="missing"
          companion
          showHelp
          fields={[]}
          load={() => Promise.reject(Object.assign(new Error('404'), { response: { status: 404 } }))}
          save={async () => {}}
        />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/does not have the endpoint/)).toBeTruthy();
  });
});
