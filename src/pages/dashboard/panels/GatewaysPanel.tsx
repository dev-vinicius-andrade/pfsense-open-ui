import { Box } from '@mui/material';
import { GatewaysSection } from '../GatewaysSection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface GatewaysPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function GatewaysPanel({ panelId, layout }: GatewaysPanelProps) {
  const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showAddress: (resolved.showAddress as boolean) ?? true,
    showLatency: (resolved.showLatency as boolean) ?? true,
    showLoss: (resolved.showLoss as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <GatewaysSection config={config} />
    </Box>
  );
}