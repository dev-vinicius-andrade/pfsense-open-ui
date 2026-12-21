import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FirewallRule } from '@/api/modules/firewall';
import { FirewallRuleForm } from '../FirewallRuleForm';

function renderForm(initialData?: Partial<FirewallRule> | null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <FirewallRuleForm
        initialData={initialData as FirewallRule | null | undefined}
        onSubmit={vi.fn()}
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
      enabled: true, action: 'pass', interface: 'wan', address_family: 'inet', protocol: 'icmp',
      source_type: 'network', destination_type: 'alias', description: 'x',
    });
    expect(screen.queryByLabelText('Source Port')).toBeNull();
    expect(screen.getByLabelText('Source Address')).toBeTruthy();
    expect(screen.getByLabelText('Destination Alias')).toBeTruthy();
  });
});
