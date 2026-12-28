import { Box } from '@mui/material';
import { Dhcp6ServerTab } from '../dhcp6/Dhcp6ServerTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function Dhcp6ServerPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const config = {
    showPools: (resolved.showPools as boolean) ?? true,
    showStaticMappings: (resolved.showStaticMappings as boolean) ?? true,
  };
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <Dhcp6ServerTab config={config} />
    </Box>
  );
}
