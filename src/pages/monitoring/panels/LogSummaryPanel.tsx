import { Box } from '@mui/material';
import { LogSummaryTab } from '../LogSummaryTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { MONITORING_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function LogSummaryPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = MONITORING_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <LogSummaryTab entries={Number(resolved.entries ?? 5000)} top={Number(resolved.top ?? 10)} />
    </Box>
  );
}
