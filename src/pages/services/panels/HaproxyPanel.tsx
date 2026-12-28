import { Box } from '@mui/material';
import { HaproxySection } from '../packages/HaproxySection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function HaproxyPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <HaproxySection
        showSettings={(resolved.showSettings as boolean) ?? true}
        showFiles={(resolved.showFiles as boolean) ?? true}
      />
    </Box>
  );
}
