import { Box } from '@mui/material';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { DynamicDnsTab } from '../DynamicDnsTab';
import { SERVICES_PANELS } from '../panels';

export function DynamicDnsPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  const config = {
    showInterface: (resolved.showInterface as boolean) ?? true,
    showCachedIp: (resolved.showCachedIp as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <DynamicDnsTab config={config} />
    </Box>
  );
}
