import { scrub } from '@/api/modules/packageServices';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';
import { DOMAIN, frontendFields, toBody, toValues } from '../packages/specs';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

const seeded = () => {
  const s = createRestStore();
  for (const [path, rows] of Object.entries(REST_SEED)) s.seed(path, rows);
  return s;
};

describe('package forms', () => {
  it('sends only the chosen method and leaves an empty secret out', () => {
    const values = { ...toValues(DOMAIN), name: 'a.example.com', method: 'dns_cf' };
    const body = toBody(DOMAIN, values);
    expect(body).toHaveProperty('cf_zone_id', '');
    expect(body).not.toHaveProperty('cf_token');
    expect(body).not.toHaveProperty('webrootfolder');
    expect(toBody(DOMAIN, { ...values, cf_token: 'abc' })).toHaveProperty('cf_token', 'abc');
  });

  it('sends null for an unset backend or certificate', () => {
    const fields = frontendFields([], []);
    expect(toBody(fields, { ...toValues(fields), name: 'web' })).toMatchObject({ backend_serverpool: null, ssloffloadcert: null, max_connections: null });
  });
});

describe('ACME and HAProxy demo endpoints', () => {
  it('says which package is missing, as the API does', () => {
    const s = createRestStore();
    expect(s.handle('GET', '/services/haproxy/settings')).toMatchObject({
      status: 404, body: { message: expect.stringContaining("requires the 'pfSense-pkg-haproxy' package") },
    });
  });

  it('keeps secrets when a domain is edited, never returns them, and waits for HAProxy changes to be applied', () => {
    const s = seeded();
    s.handle('PATCH', '/services/acme/certificate/domain', { parent_id: 0, id: 0, status: 'disable' });
    const [certificate] = s.handle('GET', '/services/acme/certificates')!.body.data as { a_domainlist: Record<string, unknown>[] }[];
    expect(certificate.a_domainlist[0]).toMatchObject({ status: 'disable', method: 'dns_cf', id: 0, parent_id: 0 });
    expect(certificate.a_domainlist[0]).not.toHaveProperty('cf_token');
    expect(s.handle('DELETE', '/services/acme/certificate/domain', { parent_id: 0, id: 0 })).toMatchObject({ status: 400 });

    s.handle('POST', '/services/haproxy/backend/server', { parent_id: 0, name: 'web3', address: '10.0.0.3', port: '80' });
    expect(s.handle('GET', '/services/haproxy/apply')!.body.data).toEqual({ applied: false });
    s.handle('POST', '/services/haproxy/apply');
    expect(s.handle('GET', '/services/haproxy/apply')!.body.data).toEqual({ applied: true });
  });
});

/** The sections against the demo store, through the real API module. */
async function renderSection(which: 'acme' | 'haproxy', packages = true) {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  const { demoStore } = await import('@/mocks/mockClient');
  if (!packages) demoStore.seed('/system/packages', []);
  const Section = which === 'acme'
    ? (await import('../packages/AcmeSection')).AcmeSection
    : (await import('../packages/HaproxySection')).HaproxySection;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><Section /></MemoryRouter></QueryClientProvider>);
  return demoStore;
}

describe('package sections', { timeout: 30_000 }, () => {
  it('explains a package that is not installed', async () => {
    await renderSection('haproxy', false);
    expect(await screen.findByText('HAProxy is not installed', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Package Manager' }).getAttribute('href')).toBe('/system/packages');
  });

  it('adds a server to a backend', async () => {
    const store = await renderSection('haproxy');
    fireEvent.click(await screen.findByRole('button', { name: 'Servers and rules' }, { timeout: 5000 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add Server' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByRole('textbox', { name: /^Name/ }), { target: { value: 'web3' } });
    fireEvent.change(dialog.getByRole('textbox', { name: /^Address/ }), { target: { value: '10.0.0.3' } });
    fireEvent.change(dialog.getByRole('textbox', { name: /^Port/ }), { target: { value: '8080' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      const [backend] = store.handle('GET', '/services/haproxy/backends')!.body.data as { servers: unknown[] }[];
      expect(backend.servers).toHaveLength(3);
    }, { timeout: 5000 });
  });

  it('lists certificates and account keys, and issues one', async () => {
    await renderSection('acme');
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }, { timeout: 5000 }));
    expect(await screen.findByText('completed', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('demo-staging', { selector: 'td' })).toBeTruthy();
  });
});

describe('secret scrubbing', () => {
  it('drops secrets at any depth', () => {
    expect(scrub([{ name: 'c', keypaste: 'k', a_domainlist: [{ name: 'd', cf_token: 't', gd_key: 'g' }] }]))
      .toEqual([{ name: 'c', a_domainlist: [{ name: 'd' }] }]);
  });
});
