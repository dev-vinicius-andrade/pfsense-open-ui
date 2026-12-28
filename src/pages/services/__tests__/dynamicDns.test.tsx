import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/api/modules/dynamicDns';
import { createDynamicDns, DYNAMIC_DNS_PATH } from '@/mocks/dynamicDnsStore';
import { createRestStore } from '@/mocks/restStore';
import { providerFields } from '../dynamicDns/providerFields';
import { DynamicDnsTab } from '../DynamicDnsTab';

const demo = () => {
  const handle = createDynamicDns((message) => new Error(message));
  return {
    get: () => (handle('GET', {}) as { state: api.DynamicDnsState }).state,
    post: (change: Record<string, unknown>) => (handle('POST', change) as { state: api.DynamicDnsState }).state,
  };
};

function renderTab() {
  const store = demo();
  vi.spyOn(api, 'fetchDynamicDns').mockImplementation(async () => store.get());
  const change = vi.spyOn(api, 'changeDynamicDns').mockImplementation(async (c) => store.post({ ...c }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><DynamicDnsTab /></QueryClientProvider>);
  return { change };
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('provider fields', () => {
  it('follows the stock edit page', () => {
    expect([...providerFields('cloudflare')]).toEqual(expect.arrayContaining(['domainname', 'proxied', 'ttl', 'host', 'username']));
    expect(providerFields('cloudflare').has('mx')).toBe(false);
    expect(providerFields('custom-v6').has('host')).toBe(false);
    expect(providerFields('custom-v6').has('updateurl')).toBe(true);
    expect(providerFields('route53').has('zoneid')).toBe(true);
    expect(providerFields('dyndns').has('wildcard')).toBe(true);
  });
});

describe('dynamic DNS mock', () => {
  it('is the same file in docker/mock-api', () => {
    const read = (path: string) => readFileSync(resolve(path), 'utf8').replace(/\r\n/g, '\n');
    expect(read('docker/mock-api/src/dynamicDnsStore.ts')).toBe(read('src/mocks/dynamicDnsStore.ts'));
  });

  it('is served by the shared store and never returns secrets', () => {
    const body = createRestStore().handle('GET', DYNAMIC_DNS_PATH)!.body.data as { state: api.DynamicDnsState };
    expect(body.state.clients[0]).not.toHaveProperty('password');
    expect(body.state.clients[0].has_password).toBe(true);
    expect(body.state.rfc2136[0]).not.toHaveProperty('keydata');
  });

  it('keeps the stored password on an edit and refuses a stale index', () => {
    const store = demo();
    const entry = { ...store.get().clients[0], password: '', descr: 'changed' };
    const state = store.post({ kind: 'client', action: 'save', index: 0, expect: 'home', entry });
    expect(state.clients[0]).toMatchObject({ descr: 'changed', has_password: true });
    expect(() => store.post({ kind: 'client', action: 'delete', index: 0, expect: 'other' })).toThrow(/changed/);
  });

  it('switches the built-in check IP service off and on', () => {
    const store = demo();
    const toggle = { kind: 'checkip', action: 'toggle', index: 0, expect: 'Default' };
    expect(store.post(toggle).checkip[0].enabled).toBe(false);
    expect(store.post(toggle).checkip[0].enabled).toBe(true);
  });
});

describe('Dynamic DNS tab', () => {
  it('lists the clients and forces an update', async () => {
    const { change } = renderTab();
    await screen.findByText('home.example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Force update home.example.com' }));
    await waitFor(() => expect(change).toHaveBeenCalled());
    expect(change.mock.calls[0][0]).toEqual({ kind: 'client', action: 'force', index: 0, expect: 'home' });
  });

  it('adds a check IP service and offers no delete for the built-in one', async () => {
    const { change } = renderTab();
    fireEvent.click(await screen.findByRole('tab', { name: 'Check IP Services' }));
    expect(screen.queryByRole('button', { name: 'Delete Default' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add Service' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'mine' } });
    fireEvent.change(within(dialog).getByLabelText(/^URL/), { target: { value: 'https://ip.example.org' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(change.mock.calls[0][0]).toMatchObject({ kind: 'checkip', action: 'save', index: -1, entry: { name: 'mine', enabled: true } });
    screen.getByRole('button', { name: 'Delete mine' });
  });

  it('says when the endpoint is missing', async () => {
    vi.spyOn(api, 'fetchDynamicDns').mockRejectedValue({ response: { status: 404 } });
    render(<QueryClientProvider client={new QueryClient()}><DynamicDnsTab /></QueryClientProvider>);
    expect(await screen.findByText(/lacks the endpoint/)).toBeTruthy();
  });
});
