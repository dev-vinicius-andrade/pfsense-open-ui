import { Box } from '@mui/material';
import { WakeOnLanTab } from '../WakeOnLanTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function WakeOnLanPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <WakeOnLanTab config={{ showDevices: (resolved.showDevices as boolean) ?? true }} />
    </Box>
  );
}
