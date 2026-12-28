import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Box, Button, Checkbox, FormControlLabel, Paper, Typography } from '@mui/material';
import { DangerousActionConfirm } from '@/components/shared/DangerousActionConfirm';
import { FACTORY_RESET_CONFIRMATION, factoryReset } from '@/api/modules/recovery';
import { RecoveryFailure } from './recoveryCommon';

const EFFECTS = [
  'All configuration and all additional packages are removed, this UI\'s REST API included.',
  'The LAN address becomes 192.168.1.1, with a DHCP server on it.',
  'The WAN interface gets its address by DHCP.',
  'The administrator becomes "admin" with the factory password.',
  'The firewall reboots.',
];

export function FactoryResetTab() {
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const reset = useMutation({ mutationFn: () => factoryReset(FACTORY_RESET_CONFIRMATION) });

  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">Factory Defaults Reset</Typography>
      <RecoveryFailure error={reset.error} />
      {reset.isSuccess && (
        <Alert severity="warning">The firewall is resetting to factory defaults and will reboot. This UI will not come back until it is installed again.</Alert>
      )}
      <Alert severity="error">
        This cannot be undone:
        <Box component="ul" sx={{ m: 0, pl: 2 }}>{EFFECTS.map((e) => <li key={e}>{e}</li>)}</Box>
      </Alert>
      <FormControlLabel label="I have downloaded a configuration backup, or do not need one" control={<Checkbox checked={saved} onChange={(e) => setSaved(e.target.checked)} />} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" color="error" onClick={() => setConfirming(true)} disabled={!saved || reset.isPending || reset.isSuccess}>
          Factory Reset
        </Button>
      </Box>
      <DangerousActionConfirm
        open={confirming}
        title="Reset to factory defaults"
        message="Everything on this firewall is erased and you will lose this connection."
        confirmationWord={FACTORY_RESET_CONFIRMATION}
        confirmLabel="Erase and reboot"
        onConfirm={() => { setConfirming(false); reset.mutate(); }}
        onCancel={() => setConfirming(false)}
      />
    </Paper>
  );
}
