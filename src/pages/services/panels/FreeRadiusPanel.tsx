import { Box } from '@mui/material';
import { FreeRadiusTab } from '../freeradius/FreeRadiusTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function FreeRadiusPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const config = {
    showInterfaces: (resolved.showInterfaces as boolean) ?? true,
    showEap: (resolved.showEap as boolean) ?? true,
    showLdap: (resolved.showLdap as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <FreeRadiusTab config={config} />
    </Box>
  );
}
