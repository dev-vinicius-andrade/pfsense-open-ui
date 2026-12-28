import { Box } from '@mui/material';
import { RrdGraphsTab } from '../RrdGraphsTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { MONITORING_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function RrdGraphsPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = MONITORING_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <RrdGraphsTab
        showSummary={(resolved.showSummary as boolean) ?? true}
        invert={(resolved.invert as boolean) ?? true}
        refreshSeconds={Number(resolved.refreshInterval ?? 0)}
      />
    </Box>
  );
}
