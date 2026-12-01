import { Box } from '@mui/material';
import { SystemStatsSection } from '../SystemStatsSection';
import type { SystemStatsConfig } from '../SystemStatsSection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface SystemStatsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function SystemStatsPanel({ panelId, layout }: SystemStatsPanelProps) {
  const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const chartTypeValue = resolved.chartType;
  const config: SystemStatsConfig = {
    chartType: chartTypeValue === 'linear' ? 'linear' : 'gauge',
    showCpu: (resolved.showCpu as boolean) ?? true,
    showMemory: (resolved.showMemory as boolean) ?? true,
    showDisk: (resolved.showDisk as boolean) ?? true,
    showUptime: (resolved.showUptime as boolean) ?? true,
    showLoadAverage: (resolved.showLoadAverage as boolean) ?? true,
  };

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <SystemStatsSection config={config} />
    </Box>
  );
}