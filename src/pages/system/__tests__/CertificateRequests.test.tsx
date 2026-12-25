import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';

type Body = Record<string, unknown>;
const http = vi.hoisted(() => ({
  writes: [] as { method: string; path: string; body?: Record<string, unknown> }[],
  call: (_method: string, _path: string, _body?: unknown): unknown => null,
}));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown }) => {
    const body = (arg?.params ?? arg) as Record<string, unknown> | undefined;
    if (method !== 'GET') http.writes.push({ method, path, body });
    return http.call(method, path, body);
  };
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE') };
});

import { CertificatesTab } from '../CertificatesTab';

const LOAD = { timeout: 10_000 };
const SLOW = 30_000;
const KEY = '-----BEGIN PRIVATE KEY-----\nthis must never be kept\n-----END PRIVATE KEY-----';
const PATH = '/system/certificate/signing_request';

let client: QueryClient;
beforeEach(() => {
  const rest = createRestStore();
  for (const [path, seed] of Object.entries(REST_SEED)) rest.seed(path, seed);
  http.writes = [];
  http.call = (method, path, body) => {
    const result = rest.handle(method, path, body)!;
    if (result.status >= 400) throw Object.assign(new Error('Request failed'), { response: { status: result.status, data: result.body } });
    // An appliance set to "expose sensitive fields" answers with the keys.
    const data = result.body.data;
    const exposed = Array.isArray(data) ? data.map((r) => ({ ...r, prv: KEY })) : { ...(data as Body), prv: KEY };
    return { ...result.body, data: exposed };
  };
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CertificatesTab />
    </QueryClientProvider>,
  );
});
afterEach(() => vi.unstubAllGlobals());

const dialog = () => within(screen.getByRole('dialog'));
const type = (label: string | RegExp, value: string) => fireEvent.change(dialog().getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(dialog().getByRole('button', { name }));
const open = async () => fireEvent.click(await screen.findByRole('button', { name: 'Create CSR' }, LOAD));
const pemField = () => dialog().findByLabelText<HTMLTextAreaElement>('Certificate Signing Request (PEM)', {}, LOAD);

describe('certificate signing requests', () => {
  it('makes a request, lets it be copied, and lists it; the key is not kept anywhere', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    await open();
    press('Create');
    expect(dialog().getByText('Name is required')).toBeTruthy();
    expect(dialog().getByText('Common name is required')).toBeTruthy();
    expect(http.writes).toEqual([]);

    type('Name', 'web');
    type('Common Name', 'fw.example.com');
    type('DNS Names', 'fw.example.com, fw');
    type('IP Addresses', '192.0.2.1');
    type('Country Code', 'br');
    press('Create');
    const pem = (await pemField()).value;
    expect(pem).toMatch(/^-----BEGIN CERTIFICATE REQUEST-----/);
    // Undefined values are not sent; an empty text would be refused.
    expect(JSON.parse(JSON.stringify(http.writes))).toEqual([{ method: 'POST', path: PATH, body: {
      descr: 'web', type: 'server', keytype: 'RSA', keylen: 2048, digest_alg: 'sha256', dn_commonname: 'fw.example.com',
      dn_dns_sans: ['fw.example.com', 'fw'], dn_ip_sans: ['192.0.2.1'], dn_country: 'BR',
    } }]);

    press('Copy Request');
    expect(await dialog().findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(pem);
    press('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), LOAD);

    const row = within((await screen.findByText('web', {}, LOAD)).closest('tr')!);
    expect(row.getByText('Not Signed')).toBeTruthy();
    fireEvent.click(row.getByRole('button', { name: 'View Request' }));
    expect((await pemField()).value).toBe(pem);

    const kept = [
      ...client.getQueryCache().getAll().map((q) => q.state.data),
      ...client.getMutationCache().getAll().map((m) => [m.state.data, m.state.variables]),
      ...logs.flatMap((l) => l.mock.calls),
      document.body.innerHTML,
    ];
    expect(JSON.stringify(kept)).not.toContain('PRIVATE KEY');
    logs.forEach((l) => l.mockRestore());
  }, SLOW);

  it('sends a curve instead of a length for an ECDSA key', async () => {
    await open();
    type('Name', 'ec');
    type('Common Name', 'fw');
    fireEvent.mouseDown(dialog().getByRole('combobox', { name: 'Key Type' }));
    fireEvent.click(await screen.findByRole('option', { name: 'ECDSA' }, LOAD));
    press('Create');
    await pemField();
    expect(http.writes[0].body).toMatchObject({ keytype: 'ECDSA', ecname: 'prime256v1' });
    expect(http.writes[0].body).not.toHaveProperty('keylen');
  }, SLOW);

  it('says why the firewall refused, and stays open', async () => {
    await open();
    type('Name', 'web');
    type('Common Name', 'fw');
    type('IP Addresses', '300.1.1.1');
    press('Create');
    expect(await dialog().findByText(/`dn_ip_sans` must be a valid/, {}, LOAD)).toBeTruthy();
    expect(dialog().getByRole<HTMLButtonElement>('button', { name: 'Create' }).disabled).toBe(false);
  }, SLOW);

  it('selects the text when the browser has no clipboard', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    await open();
    type('Name', 'web');
    type('Common Name', 'fw');
    press('Create');
    const field = await pemField();
    press('Copy Request');
    expect(await dialog().findByText(/copy it with the keyboard/)).toBeTruthy();
    expect(field.selectionEnd).toBe(field.value.length);
  }, SLOW);

  it('still opens the import form from its own button', async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Import Certificate' }, LOAD));
    expect(dialog().getByLabelText(/Certificate \(PEM\)/)).toBeTruthy();
  }, SLOW);
});
