import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const post = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ data: {} })));
vi.mock('@/api/client', () => ({ get: vi.fn(async () => ({ data: [] })), post, patch: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { PortForwardFormDialog } from '../PortForwardFormDialog';

describe('new port forward', () => {
  it('asks for an associated filter rule by default', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PortForwardFormDialog open onClose={vi.fn()} onSaved={vi.fn()} queryKeyToInvalidate={['x']} initialValues={null} />
      </QueryClientProvider>,
    );
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    type('Destination Address', 'wan:ip');
    type('Redirect Target IP', '192.168.1.10');
    type('Redirect Target Port', '80');
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/firewall/nat/port_forward', expect.objectContaining({
      associated_rule_id: 'new', destination: 'wan:ip', target: '192.168.1.10', source: 'any',
    })));
  });
});
