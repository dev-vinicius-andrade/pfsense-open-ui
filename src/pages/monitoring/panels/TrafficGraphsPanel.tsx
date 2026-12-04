import { Box } from '@mui/material';
import { TrafficGraphsPage } from '../TrafficGraphsPage';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { MONITORING_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface TrafficGraphsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function TrafficGraphsPanel({ panelId, layout }: TrafficGraphsPanelProps) {
  const definition = MONITORING_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showInbound: (resolved.showInbound as boolean) ?? true,
    showOutbound: (resolved.showOutbound as boolean) ?? true,
    timeRange: (resolved.timeRange as string) ?? '5m',
    autoRefresh: (resolved.autoRefresh as boolean) ?? true,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <TrafficGraphsPage config={config} />
    </Box>
  );
}