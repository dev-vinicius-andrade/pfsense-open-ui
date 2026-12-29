import { Box } from '@mui/material';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { CaptivePortalSection } from '../captivePortal/CaptivePortalSection';
import { SERVICES_PANELS } from '../panels';

export function CaptivePortalPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved: Record<string, unknown> = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <CaptivePortalSection dense={(resolved.compactMode as boolean) ?? false} />
    </Box>
  );
}
