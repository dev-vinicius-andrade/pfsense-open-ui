import { Box } from '@mui/material';
import { TunablesTab } from '../TunablesTab';

interface TunablesPanelProps {
  panelId: string;
}

export function TunablesPanel({ panelId }: TunablesPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <TunablesTab />
    </Box>
  );
}