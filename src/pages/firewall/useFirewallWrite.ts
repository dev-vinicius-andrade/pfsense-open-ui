import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { applyFirewallChanges } from '@/api/modules/firewall';

/**
 * Runs a write against the firewall config, then applies it (pfSense keeps alias/schedule edits
 * pending until the filter reloads) and refreshes the list. A failed apply is not fatal: the
 * change is already saved, so the list still refreshes.
 */
export function useFirewallWrite<TVars>(queryKey: QueryKey, write: (vars: TVars) => Promise<unknown>, onDone?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (vars: TVars) => {
      await write(vars);
      try {
        await applyFirewallChanges();
      } catch {
        // Saved but not applied; the user can apply from the Rules page.
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      onDone?.();
    },
  });
}

export function errorMessage(error: unknown): string | undefined {
  if (!error) return undefined;
  const e = error as { response?: { data?: { message?: string } }; message?: string };
  return e.response?.data?.message || e.message || 'Request failed';
}
