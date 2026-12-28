import { useState } from 'react';
import type { QueryKey } from '@tanstack/react-query';
import { Alert } from '@mui/material';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { errorMessage, useFirewallWrite } from '../useFirewallWrite';

export interface Deletion {
  name: string;
  remove: () => Promise<unknown>;
}

/** Asks, deletes, applies and reloads. */
export function useDeletion(queryKey: QueryKey) {
  const [target, setTarget] = useState<Deletion | null>(null);
  const mutation = useFirewallWrite(queryKey, (d: Deletion) => d.remove(), () => setTarget(null));
  const dialog = (
    <>
      {mutation.isError && <Alert severity="error" sx={{ mb: 1 }}>Delete failed: {errorMessage(mutation.error)}</Alert>}
      <ConfirmDialog
        open={target !== null}
        title="Delete"
        message={`Delete "${target?.name}"? Firewall rules that use it stop using it.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (target && !mutation.isPending) mutation.mutate(target); }}
        onCancel={() => setTarget(null)}
      />
    </>
  );
  return { ask: (d: Deletion) => { mutation.reset(); setTarget(d); }, dialog };
}
