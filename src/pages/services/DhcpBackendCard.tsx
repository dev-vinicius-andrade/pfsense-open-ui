import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { fetchDhcpBackend, gapQueryKeys, saveDhcpBackend, type DhcpBackend } from '@/api/modules/gaps';
import { retryUnlessClientError } from '@/api/modules/services';

const NAMES: Record<DhcpBackend, string> = { isc: 'ISC DHCP', kea: 'Kea DHCP' };

/** System > Advanced > Networking > Server Backend. It applies to every interface at once. */
export function DhcpBackendCard() {
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState<DhcpBackend | null>(null);
  const { data: current, isSuccess } = useQuery({
    queryKey: gapQueryKeys.dhcpBackend,
    queryFn: fetchDhcpBackend,
    retry: retryUnlessClientError,
  });
  const saving = useMutation({
    mutationFn: saveDhcpBackend,
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['services'] });
      setChosen(null);
    },
  });

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Typography variant="h6" sx={{ mb: 2 }}>Server Backend</Typography>
      {isSuccess && current === null && (
        <Alert severity="info" sx={{ mb: 2 }}>
          The backend in use cannot be read: that needs the endpoints of this UI (run install.sh on the firewall again).
          Choosing one still works.
        </Alert>
      )}
      <Box sx={{ display: 'flex' }}>
        <TextField
          select
          label="DHCP Backend"
          value={current ?? ''}
          disabled={saving.isPending}
          onChange={(e) => setChosen(e.target.value as DhcpBackend)}
          helperText={saving.isPending ? 'Switching...' : 'ISC DHCP is deprecated by pfSense.'}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="kea">{NAMES.kea}</MenuItem>
          <MenuItem value="isc">{NAMES.isc}</MenuItem>
        </TextField>
      </Box>
      <ConfirmDialog
        open={chosen !== null}
        title="Change DHCP backend"
        message={`Use ${chosen ? NAMES[chosen] : ''} on every interface? The DHCP server restarts, and some settings exist in one backend only.`}
        confirmLabel="Change"
        destructive
        onConfirm={() => {
          if (chosen && !saving.isPending) saving.mutate(chosen);
        }}
        onCancel={() => setChosen(null)}
      />
    </Paper>
  );
}
