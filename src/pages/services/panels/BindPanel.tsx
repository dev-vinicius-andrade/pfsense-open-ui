import { Box } from '@mui/material';
import { BindTab } from '../bind/BindTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function BindPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const config = {
    showViews: (resolved.showViews as boolean) ?? true,
    showAccessLists: (resolved.showAccessLists as boolean) ?? true,
    showSync: (resolved.showSync as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <BindTab config={config} />
    </Box>
  );
}
