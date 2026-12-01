import { Box } from '@mui/material';
import { GatewaysSection } from '../GatewaysSection';
import type { PanelLayout } from '@/layout/types';

interface GatewaysPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

const DEFAULT_CONFIG = {
  showAddress: true,
  showLatency: true,
  showLoss: true,
  compactMode: false,
};

export function GatewaysPanel({ panelId, layout }: GatewaysPanelProps) {
  const config = { ...DEFAULT_CONFIG, ...(layout?.componentConfig ?? {}) };

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <GatewaysSection config={config} />
    </Box>
  );
}