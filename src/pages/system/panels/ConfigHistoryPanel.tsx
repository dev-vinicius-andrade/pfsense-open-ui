import { Box } from '@mui/material';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { ConfigHistoryTab } from '../ConfigHistoryTab';
import { SYSTEM_PANELS } from '../panels';

export function ConfigHistoryPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  const config = {
    showVersion: (resolved.showVersion as boolean) ?? true,
    showSize: (resolved.showSize as boolean) ?? true,
    showCount: (resolved.showCount as boolean) ?? true,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <ConfigHistoryTab config={config} />
    </Box>
  );
}
