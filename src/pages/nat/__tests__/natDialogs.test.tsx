import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const patch = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get: vi.fn(async () => ({ data: [] })), patch, post: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { normalizeOutboundNatMapping, normalizePortForward } from '@/api/modules/nat';
import { OutboundNatFormDialog } from '../OutboundNatFormDialog';
import { PortForwardFormDialog } from '../PortForwardFormDialog';

const forward = (over: Record<string, unknown>) => normalizePortForward({
  id: 3, interface: 'wan', ipprotocol: 'inet', protocol: 'tcp', source: 'any', source_port: null, destination: 'wan:ip', destination_port: '80:90',
  target: '192.168.1.10', local_port: 'WebPort', disabled: false, descr: 'old', natreflection: null, ...over,
});
const show = (Dialog: typeof PortForwardFormDialog | typeof OutboundNatFormDialog, initialValues: unknown) => {
  const AnyDialog = Dialog as unknown as React.ComponentType<Record<string, unknown>>;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AnyDialog open onClose={vi.fn()} onSaved={vi.fn()} queryKeyToInvalidate={['x']} initialValues={initialValues} />
    </QueryClientProvider>,
  );
};
const rename = async () => {
  fireEvent.change(await screen.findByLabelText('Description'), { target: { value: 'new' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
};

beforeEach(() => patch.mockReset().mockResolvedValue({ data: {} }));

describe('NAT dialogs', () => {
  it('edits a port forward that uses a range and an alias', async () => {
    show(PortForwardFormDialog, forward({}));
    await rename();
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/firewall/nat/port_forward', { id: 3, descr: 'new' }));
  });

  it.each(['icmp', 'esp', 'gre', 'any'])('edits a port forward with protocol %s', async (protocol) => {
    show(PortForwardFormDialog, forward({ protocol, destination_port: null, local_port: null }));
    await rename();
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/firewall/nat/port_forward', { id: 3, descr: 'new' }));
    expect(screen.queryByLabelText('Destination Port')).toBeNull();
  });

  it('takes no range as redirect target port, and requires one', async () => {
    show(PortForwardFormDialog, forward({}));
    const port = await screen.findByLabelText('Redirect Target Port');
    fireEvent.change(port, { target: { value: '80:90' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Enter one port/)).toBeTruthy();
    fireEvent.change(port, { target: { value: '' } });
    expect(await screen.findByText('Redirect target port is required')).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
  });

  it('edits an outbound mapping with protocol gre', async () => {
    show(OutboundNatFormDialog, normalizeOutboundNatMapping({
      id: 1, interface: 'wan', protocol: 'gre', source: '10.0.0.0/8', destination: 'any', target: 'wan:ip', static_nat_port: false, nat_port: '', descr: 'old',
    }));
    await rename();
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/firewall/nat/outbound/mapping', { id: 1, descr: 'new' }));
  });
});
