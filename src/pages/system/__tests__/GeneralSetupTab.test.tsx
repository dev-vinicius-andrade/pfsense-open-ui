import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom';

vi.mock('@/api/modules/system', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/system')>()),
  fetchHostname: vi.fn(),
  fetchTimezone: vi.fn(),
  fetchDns: vi.fn(),
  updateHostname: vi.fn(),
  updateTimezone: vi.fn(),
  updateDns: vi.fn(),
}));

import {
  fetchHostname,
  fetchTimezone,
  fetchDns,
  updateHostname,
  updateTimezone,
  updateDns,
} from '@/api/modules/system';
import { GeneralSetupTab } from '../GeneralSetupTab';
import { diffGeneralSetup, EMPTY_GENERAL_SETUP } from '../generalSetupForm';

const ok = <T,>(data: T) => ({ code: 200, status: 'ok', response_id: 'SUCCESS', message: '', data });

function renderTab() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <GeneralSetupTab />
    </QueryClientProvider>,
  );
}

const saveButton = () => screen.getByRole('button', { name: 'Save' });
const discardButton = () => screen.getByRole('button', { name: 'Discard changes' });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchHostname).mockResolvedValue(ok({ hostname: 'fw1', domain: 'lan' }) as never);
  vi.mocked(fetchTimezone).mockResolvedValue(ok({ timezone: 'Etc/UTC' }) as never);
  vi.mocked(fetchDns).mockResolvedValue(
    ok({ dns_servers: ['1.1.1.1'], dns_gateway_override: false, dns_allow_override: true }) as never,
  );
  vi.mocked(updateHostname).mockResolvedValue(ok({ hostname: 'fw2', domain: 'lan' }) as never);
  vi.mocked(updateTimezone).mockResolvedValue(ok({ timezone: 'Etc/UTC' }) as never);
  vi.mocked(updateDns).mockResolvedValue(ok({}) as never);
});

describe('GeneralSetupTab one-save form', () => {
  it('has a single Save for the card, disabled while nothing changed', async () => {
    renderTab();
    const hostname = await screen.findByLabelText('Hostname');
    await waitFor(() => expect((hostname as HTMLInputElement).value).toBe('fw1'));
    expect(screen.getAllByRole('button', { name: /^save/i })).toHaveLength(1);
    expect(saveButton()).toHaveProperty('disabled', true);
    expect(discardButton()).toHaveProperty('disabled', true);
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('enables Save and shows the indicator once a field changes', async () => {
    renderTab();
    const hostname = await screen.findByLabelText('Hostname');
    await waitFor(() => expect((hostname as HTMLInputElement).value).toBe('fw1'));
    fireEvent.change(hostname, { target: { value: 'fw2' } });
    await waitFor(() => expect(saveButton()).toHaveProperty('disabled', false));
    expect(discardButton()).toHaveProperty('disabled', false);
    expect(screen.getByText('Unsaved changes')).toBeTruthy();
  });

  it('sends only the changed fields, once, and returns to pristine', async () => {
    renderTab();
    const hostname = await screen.findByLabelText('Hostname');
    await waitFor(() => expect((hostname as HTMLInputElement).value).toBe('fw1'));
    fireEvent.change(hostname, { target: { value: 'fw2' } });
    await waitFor(() => expect(saveButton()).toHaveProperty('disabled', false));
    fireEvent.click(saveButton());

    await waitFor(() => expect(updateHostname).toHaveBeenCalledTimes(1));
    expect(vi.mocked(updateHostname).mock.calls[0][0]).toEqual({ hostname: 'fw2' });
    expect(updateTimezone).not.toHaveBeenCalled();
    expect(updateDns).not.toHaveBeenCalled();
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(saveButton()).toHaveProperty('disabled', true);
  });

  it('saves DNS changes through the DNS endpoint only', async () => {
    renderTab();
    await waitFor(() => expect((screen.getByLabelText('DNS Server 1') as HTMLInputElement).value).toBe('1.1.1.1'));
    fireEvent.click(screen.getByRole('button', { name: 'Google' }));
    await waitFor(() => expect(saveButton()).toHaveProperty('disabled', false));
    fireEvent.click(saveButton());

    await waitFor(() => expect(updateDns).toHaveBeenCalledTimes(1));
    expect(vi.mocked(updateDns).mock.calls[0][0]).toEqual({ dns_servers: ['8.8.8.8', '8.8.4.4'] });
    expect(updateHostname).not.toHaveBeenCalled();
  });

  it('Discard restores the saved values', async () => {
    renderTab();
    const hostname = await screen.findByLabelText('Hostname');
    await waitFor(() => expect((hostname as HTMLInputElement).value).toBe('fw1'));
    fireEvent.change(hostname, { target: { value: 'changed' } });
    await waitFor(() => expect(discardButton()).toHaveProperty('disabled', false));
    fireEvent.click(discardButton());

    await waitFor(() => expect((hostname as HTMLInputElement).value).toBe('fw1'));
    expect(saveButton()).toHaveProperty('disabled', true);
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('keeps failed changes dirty and says what was not saved', async () => {
    vi.mocked(updateHostname).mockRejectedValue(new Error('boom'));
    renderTab();
    const hostname = await screen.findByLabelText('Hostname');
    await waitFor(() => expect((hostname as HTMLInputElement).value).toBe('fw1'));
    fireEvent.change(hostname, { target: { value: 'fw2' } });
    await waitFor(() => expect(saveButton()).toHaveProperty('disabled', false));
    fireEvent.click(saveButton());

    expect(await screen.findByText(/Not saved: Hostname/)).toBeTruthy();
    expect((hostname as HTMLInputElement).value).toBe('fw2');
    expect(saveButton()).toHaveProperty('disabled', false);
  });
});

describe('GeneralSetupTab unsaved-changes guard', () => {
  it('asks before in-app navigation drops unsaved changes', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter(
      [
        {
          path: '/system',
          element: (
            <>
              <Link to="/elsewhere">Leave</Link>
              <GeneralSetupTab />
            </>
          ),
        },
        { path: '/elsewhere', element: <div>Elsewhere page</div> },
      ],
      { initialEntries: ['/system'] },
    );
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const hostname = await screen.findByLabelText('Hostname');
    await waitFor(() => expect((hostname as HTMLInputElement).value).toBe('fw1'));
    fireEvent.change(hostname, { target: { value: 'fw2' } });
    await waitFor(() => expect(saveButton()).toHaveProperty('disabled', false));

    fireEvent.click(screen.getByText('Leave'));
    expect(await screen.findByText('Discard unsaved changes?')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/system');

    fireEvent.click(screen.getByRole('button', { name: 'Discard and leave' }));
    expect(await screen.findByText('Elsewhere page')).toBeTruthy();
  });
});

describe('diffGeneralSetup', () => {
  const saved = { ...EMPTY_GENERAL_SETUP, hostname: 'fw1', domain: 'lan', timezone: 'Etc/UTC', dns_servers: ['1.1.1.1'] };

  it('returns nothing when nothing changed', () => {
    expect(diffGeneralSetup(saved, { ...saved, dns_servers: ['1.1.1.1'] })).toEqual({});
  });

  it('groups changed fields by endpoint', () => {
    expect(
      diffGeneralSetup(saved, { ...saved, domain: 'home', timezone: 'Europe/Lisbon', dns_allow_override: false }),
    ).toEqual({
      hostname: { domain: 'home' },
      timezone: { timezone: 'Europe/Lisbon' },
      dns: { dns_allow_override: false },
    });
  });
});
