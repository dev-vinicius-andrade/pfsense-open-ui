import { Box } from '@mui/material';
import { ServiceWatchdogSection } from '../ServiceWatchdogSection';
import type { PanelLayout } from '@/layout/types';

export function ServiceWatchdogPanel({ panelId }: { panelId: string; layout?: PanelLayout }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <ServiceWatchdogSection />
    </Box>
  );
}
