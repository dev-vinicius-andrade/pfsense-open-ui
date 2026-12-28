import { Box } from '@mui/material';
import { NetworkToolsTab } from '../NetworkToolsTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { MONITORING_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function NetworkToolsPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = MONITORING_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <NetworkToolsTab config={{ defaultTool: (resolved.defaultTool as string) ?? 'traceroute' }} />
    </Box>
  );
}
