import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FirewallRule } from '@/api/modules/firewall';
import { FirewallRuleForm } from '../FirewallRuleForm';

function renderForm(initialData?: Partial<FirewallRule> | null, onSubmit = vi.fn()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <FirewallRuleForm
        initialData={initialData as FirewallRule | null | undefined}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        isSubmitting={false}
      />
    </QueryClientProvider>,
  );
}

function choose(label: string, option: string) {
  const control = screen.getByText(label, { selector: 'label' }).closest('.MuiFormControl-root') as HTMLElement;
  fireEvent.mouseDown(within(control).getByRole('combobox'));
  fireEvent.click(within(screen.getByRole('listbox')).getByText(option));
}

describe('FirewallRuleForm watched fields', () => {
  it('shows port fields for tcp and hides them when protocol changes to icmp', () => {
    renderForm();
    expect(screen.getByLabelText('Source Port')).toBeTruthy();
    choose('Protocol', 'ICMP');
    expect(screen.queryByLabelText('Source Port')).toBeNull();
    expect(screen.queryByLabelText('Destination Port')).toBeNull();
  });

  it('reveals the address field when source type changes to single host', () => {
    renderForm();
    expect(screen.queryByLabelText('Source Address')).toBeNull();
    choose('Source Type', 'Single Host');
    expect(screen.getByLabelText('Source Address')).toBeTruthy();
  });

  it('follows values loaded via initialData reset', () => {
    renderForm({
      enabled: true, action: 'pass', interfaces: ['wan'], address_family: 'inet', protocol: 'icmp',
      source_type: 'network', destination_type: 'alias', description: 'x',
    });
    expect(screen.queryByLabelText('Source Port')).toBeNull();
    expect(screen.getByLabelText('Source Address')).toBeTruthy();
    expect(screen.getByLabelText('Destination Alias')).toBeTruthy();
  });
});

describe('FirewallRuleForm submit', () => {
  const stored = {
    enabled: true, action: 'pass', interfaces: ['wan', 'lan'], floating: true, address_family: 'inet', protocol: 'tcp',
    source_type: 'any', destination_type: 'any', description: 'x',
  } as const;
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save Rule' }));

  it('refuses an alias source with nothing selected instead of saving it as any', async () => {
    const onSubmit = vi.fn();
    renderForm({ ...stored, interfaces: [...stored.interfaces] }, onSubmit);
    choose('Source Type', 'Alias');
    save();
    expect(await screen.findByText('Source address is required for this type')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not carry the old address over when the type changes', async () => {
    const onSubmit = vi.fn();
    renderForm({ ...stored, interfaces: [...stored.interfaces], source_type: 'single', source_address: '192.0.2.1' }, onSubmit);
    choose('Source Type', 'Alias');
    save();
    expect(await screen.findByText('Source address is required for this type')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps every interface of a floating rule', async () => {
    const onSubmit = vi.fn();
    renderForm({ ...stored, interfaces: [...stored.interfaces] }, onSubmit);
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ interfaces: ['wan', 'lan'], floating: true });
  });

  it.each(['esp', 'igmp', 'carp', 'pfsync'] as const)('saves a rule with protocol %s', async (protocol) => {
    const onSubmit = vi.fn();
    renderForm({ ...stored, interfaces: ['wan'], floating: false, protocol }, onSubmit);
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });

  it('takes port ranges and aliases, and says so when a port is neither', async () => {
    const onSubmit = vi.fn();
    renderForm({ ...stored, interfaces: ['wan'], floating: false, source_port: 'WebPorts' }, onSubmit);
    const port = screen.getByLabelText('Destination Port');
    fireEvent.change(port, { target: { value: '80,443' } });
    save();
    expect(await screen.findByText(/Use a port, a range/)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(port, { target: { value: '80-443' } });
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });
});
