import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { factoryReset } from '@/api/modules/recovery';
import { FactoryResetTab } from '../FactoryResetTab';

vi.mock('@/api/modules/recovery', () => ({
  FACTORY_RESET_CONFIRMATION: 'RESET TO FACTORY DEFAULTS',
  factoryReset: vi.fn().mockResolvedValue({ data: { rebooting: true } }),
}));

describe('factory defaults', () => {
  it('only resets after the checkbox and the typed phrase', async () => {
    render(<QueryClientProvider client={new QueryClient()}><FactoryResetTab /></QueryClientProvider>);
    const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

    expect(button('Factory Reset').disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(button('Factory Reset'));
    const erase = button('Erase and reboot');
    const phrase = screen.getByPlaceholderText('RESET TO FACTORY DEFAULTS');
    fireEvent.change(phrase, { target: { value: 'reset to factory defaults' } });
    expect(erase.disabled).toBe(true);
    fireEvent.change(phrase, { target: { value: 'RESET TO FACTORY DEFAULTS' } });
    expect(factoryReset).not.toHaveBeenCalled();
    fireEvent.click(erase);
    await waitFor(() => expect(factoryReset).toHaveBeenCalledWith('RESET TO FACTORY DEFAULTS'));
  }, 30_000);
});
