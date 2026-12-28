import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Alert, Button, Paper, Skeleton, Typography } from '@mui/material';
import { isMissingEndpoint } from '@/api/modules/backup';
import { dhcp6QueryKeys, fetchDhcp6, type Dhcp6State } from '@/api/modules/dhcp6';
import { retryUnlessClientError } from '@/api/modules/services';

export function MissingDhcp6Endpoint() {
  return (
    <Alert severity="warning">
      This firewall does not have the DHCPv6 endpoints. Run the pfsense-open-ui installer again (a pfSense upgrade that
      reinstalls the REST API package removes them).
    </Alert>
  );
}

/** Loads the DHCPv6 state and renders the children with it, or says why it cannot. */
export function Dhcp6Gate({ what, children }: { what: string; children: (state: Dhcp6State) => ReactNode }) {
  const state = useQuery({ queryKey: dhcp6QueryKeys.state, queryFn: fetchDhcp6, retry: retryUnlessClientError });
  if (state.isLoading) return <Paper sx={{ p: 3 }}><Skeleton height={200} /></Paper>;
  if (isMissingEndpoint(state.error)) return <Paper sx={{ p: 3 }}><MissingDhcp6Endpoint /></Paper>;
  if (!state.data?.interfaces) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error" sx={{ mb: 2 }}>Failed to load {what}.</Typography>
        <Button variant="outlined" onClick={() => void state.refetch()}>Retry</Button>
      </Paper>
    );
  }
  return <>{children(state.data)}</>;
}
